/* Real Chromium tests for the durable IndexedDB queue. No production API or DB. */
const fs = require("fs");
const path = require("path");
const http = require("http");
const assert = require("assert");
const { chromium } = require("playwright");

(async () => {
  const server = http.createServer((req, res) => { res.writeHead(200, { "Content-Type": "text/html" }); res.end("<!doctype html><title>Ladybird offline queue test</title>"); });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const context = await browser.newContext();
  const makePage = async (userId, tenantId) => {
    const page = await context.newPage();
    await page.goto(base);
    await page.evaluate(({ userId, tenantId }) => {
      window.state = { currentUser: { id: userId }, school: { id: tenantId } };
      window._pendingSave = false;
      window.__persistCalls = 0;
      window.persistNow = function(){ window.__persistCalls++; return Promise.resolve(true); };
      window.ladybirdRefreshSyncStatus = function(){};
    }, { userId, tenantId });
    await page.addScriptTag({ path: path.join(__dirname, "../source/02a-offline-queue.js") });
    return page;
  };
  let pass = 0;
  const check = (name, condition, detail) => {
    assert.ok(condition, name + (detail ? ": " + detail : ""));
    pass++;
    console.log("PASS " + name);
  };
  try {
    const a = await makePage("teacher-1", "school-a");
    const first = await a.evaluate(() => ladybirdQueueOperation({
      opId: "offline-op-1", type: "score-patch", recordId: "student-1",
      payload: { score: 15 }, snapshot: { marker: "snapshot-a" }, baseRevision: 8
    }));
    await a.evaluate(() => ladybirdQueueOperation({
      opId: "offline-op-2", type: "comment-patch", recordId: "student-2",
      payload: { comment: "Good progress" }, snapshot: { marker: "snapshot-b" }, baseRevision: 8
    }));
    await a.evaluate(() => ladybirdSaveOfflineSnapshot(8, { marker: "private snapshot" }));
    check("queue persists operation identity, immutable payload and revision",
      first.opId === "offline-op-1" && first.baseRevision === 8 && first.payload.score === 15);
    await a.evaluate(() => ladybirdUpdateQueuedOperation("offline-op-1", {
      opId:"tampered-op-id", userId:"attacker", tenantId:"other-school",
      type:"different-type", recordId:"different-record", payload:{score:999},
      snapshot:{marker:"tampered"}, baseRevision:999, createdAt:1, status:"retry"
    }));
    const protectedItem = await a.evaluate(() => ladybirdListQueuedOperations().then(items => items[0]));
    check("queue updates cannot alter operation ID, ownership, patch, snapshot or revision",
      protectedItem.opId === "offline-op-1" && protectedItem.userId === "teacher-1" &&
      protectedItem.tenantId === "school-a" && protectedItem.type === "score-patch" &&
      protectedItem.recordId === "student-1" && protectedItem.payload.score === 15 &&
      protectedItem.snapshot.marker === "snapshot-a" && protectedItem.baseRevision === 8 &&
      protectedItem.createdAt > 1);

    // A new document in the same browser profile simulates a reload.
    const reloaded = await makePage("teacher-1", "school-a");
    const afterReload = await reloaded.evaluate(() => ladybirdListQueuedOperations());
    const snap = await reloaded.evaluate(() => ladybirdLoadOfflineSnapshot());
    check("queued operations survive page reload", afterReload.length === 2 &&
      afterReload[0].opId === "offline-op-1" && afterReload[1].opId === "offline-op-2");
    check("offline snapshot survives reload and remains scoped", !!snap &&
      snap.state.marker === "private snapshot" && snap.revision === 8);

    const staleSnapshot = await reloaded.evaluate(async () => {
      _authGeneration = 4;
      const pending = ladybirdSaveOfflineSnapshot(9, { marker: "stale callback" });
      _authGeneration = 5;
      await pending;
      return ladybirdLoadOfflineSnapshot();
    });
    check("a delayed snapshot write cannot overwrite data after auth generation changes",
      !!staleSnapshot && staleSnapshot.state.marker === "private snapshot" && staleSnapshot.revision === 8);

    await reloaded.evaluate(() => ladybirdSyncTransaction(["snapshots"], "readwrite", tx => {
      tx.objectStore("snapshots").put({
        scopeKey: "school-a:teacher-1", userId: "teacher-1", tenantId: "school-a",
        revision: 9, savedAt: Date.now() + 60000, state: { marker: "future" }
      });
    }));
    const futureSnapshot = await reloaded.evaluate(() => ladybirdLoadOfflineSnapshot());
    check("future-dated private snapshots are rejected", futureSnapshot === null);

    // Same origin, different authenticated identity and school.
    await reloaded.evaluate(() => { state.currentUser.id = "teacher-2"; });
    const otherUserItems = await reloaded.evaluate(() => ladybirdListQueuedOperations());
    const otherUserSnapshot = await reloaded.evaluate(() => ladybirdLoadOfflineSnapshot());
    check("another user cannot see the first user's queue or snapshot",
      otherUserItems.length === 0 && otherUserSnapshot === null);
    const foreignUpdate = await reloaded.evaluate(() =>
      ladybirdUpdateQueuedOperation("offline-op-1", { status: "synced" }));
    check("another user cannot mutate a prior user's queued operation", foreignUpdate === false);
    await reloaded.evaluate(() => { state.currentUser.id = "teacher-1"; state.school.id = "school-b"; });
    check("same user in another school cannot see the first school's queue",
      (await reloaded.evaluate(() => ladybirdListQueuedOperations())).length === 0);
    await reloaded.evaluate(() => { state.school.id = "school-a"; });
    check("original user and school can still recover their queue",
      (await reloaded.evaluate(() => ladybirdListQueuedOperations())).length === 2);

    await reloaded.evaluate(async () => {
      await ladybirdUpdateQueuedOperation("offline-op-1", { status: "failed", lastError: "Network unavailable" });
    });
    const failedStatus = await reloaded.evaluate(() => ladybirdGetSyncStatus());
    const active = await reloaded.evaluate(() => ladybirdListQueuedOperations());
    check("failed operations remain visible in status but are excluded from automatic replay",
      failedStatus.failed === 1 && failedStatus.pending === 1 &&
      active.length === 1 && active[0].opId === "offline-op-2");

    await reloaded.evaluate(() => ladybirdRetryFailedOperations());
    const retried = await reloaded.evaluate(() => ladybirdListQueuedOperations());
    const retryItem = retried.find(x => x.opId === "offline-op-1");
    const retryCount = await reloaded.evaluate(() => window.__persistCalls);
    check("manual recovery requeues a failed operation and resumes persistence",
      !!retryItem && retryItem.status === "retry" && retryCount === 1);
    check("manual retry preserves the original operation ID and payload",
      retryItem.opId === "offline-op-1" && retryItem.payload.score === 15 &&
      retryItem.baseRevision === 8);

    await reloaded.evaluate(async () => {
      await ladybirdQueueOperation({ opId:"offline-op-3", type:"score-patch", recordId:"student-3", payload:{score:3} });
      await ladybirdQueueOperation({ opId:"offline-op-4", type:"score-patch", recordId:"student-4", payload:{score:4} });
      await ladybirdUpdateQueuedOperation("offline-op-3", { status:"failed", createdAt: 100 });
      await ladybirdUpdateQueuedOperation("offline-op-4", { status:"failed", createdAt: 200 });
      await ladybirdRetryFailedOperations();
      await ladybirdRetryFailedOperations();
    });
    const order = await reloaded.evaluate(async () => {
      const items = await ladybirdListQueuedOperations();
      return ["offline-op-3","offline-op-4"].map(id => items.find(x => x.opId === id).status);
    });
    check("manual recovery processes failed operations oldest-first", order[0] === "retry" && order[1] === "retry");

    await reloaded.evaluate(async () => {
      state.currentUser = { id: "teacher-1" };
      await ladybirdSaveOfflineSnapshot(8, { marker: "clear-on-logout" });
      await ladybirdClearOfflineSnapshot();
    });
    const afterLogoutSnapshot = await reloaded.evaluate(() => ladybirdLoadOfflineSnapshot());
    const queueAfterLogout = await reloaded.evaluate(() => ladybirdListQueuedOperations());
    check("explicit logout clears the private snapshot but preserves queued operations",
      afterLogoutSnapshot === null && queueAfterLogout.length === 4);

    await reloaded.evaluate(() => { state.currentUser = null; });
    const signedOutUpdate = await reloaded.evaluate(() =>
      ladybirdUpdateQueuedOperation("offline-op-2", { status:"synced" }));
    check("signed-out callbacks cannot mutate durable queued work", signedOutUpdate === false);

    console.log("\n" + pass + " offline IndexedDB browser checks passed.");
  } finally {
    await context.close();
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exit(1); });
