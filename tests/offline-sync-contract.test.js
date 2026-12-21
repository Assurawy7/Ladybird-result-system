"use strict";
/* Static integration contract for Slice 5. Behavioral IndexedDB and PostgreSQL
   tests are separate follow-up work; this test prevents accidental disconnection
   of the browser queue, server idempotency ledger or service-worker guard. */
const assert = require("assert");
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const root = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

const client = read("source/02-state.js");
const queue = read("source/02a-offline-queue.js");
const shell = read("source/05-shell.js");
const styles = read("styles.css");
const server = read("netlify/functions/state-save.js");
const migration = read("db/migrations/0008_sync_operation_idempotency.sql");
const worker = read("service-worker.template.js");
const app = read("app.js");
const authSource = read("source/03-auth.js");
const sw = read("service-worker.js");

assert.match(client, /ladybirdQueueOperation\s*\(/, "client save path must enqueue an operation");
assert.match(client, /snapshot:\s*currentPayload/, "queued operations must retain their exact local snapshot");
assert.match(client, /apiSaveState\(sendPayload,\s*sendRevision,\s*sendPatch,\s*opId\)/, "client must send the persisted operation ID");
assert.match(client, /status:\s*"synced"/, "client must acknowledge only confirmed operations");
assert.match(client, /ladybirdNextQueuedOperation/, "client must resume pending operations");
const cacheBlock = client.match(/function cacheStateLocally\(\)\{([\s\S]*?)\n\}/);
assert(cacheBlock, "local cache writer must exist");
assert.match(cacheBlock[1], /publicState/, "local cache must store only public sign-in data");
const cacheCode = cacheBlock[1].replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
assert.match(cacheCode, /var publicState = \{/);
assert.doesNotMatch(cacheCode, /Object\.assign\(\{\}, state|students\s*:|scores\s*:|users\s*:|attendance\s*:|fees\s*:/, "localStorage cache must not persist school records");
assert.match(client, /School records stay locked until the server verifies your session/, "offline fallback must explicitly remain unauthenticated");
assert.match(client, /students:\[\], scores:\[\], users:\[\]/, "offline fallback must initialize empty private collections");

assert.match(client, /result\.replayed/, "client must handle server replay responses");
assert.match(queue, /keyPath:\s*"opId"/, "IndexedDB queue must key records by operation ID");
assert.match(queue, /userId:\s*identity\.userId/, "queue records must be user scoped");
assert.match(queue, /tenantId:\s*identity\.tenantId/, "queue records must be school scoped");
assert.match(queue, /function ladybirdGetSyncStatus\(/, "queue status must be available to the interface");
assert.match(queue, /function ladybirdRetryFailedOperations\(/, "manual recovery must be available");
assert.match(shell, /Review the reasons before retrying/, "failed sync recovery must show server reasons before retry");
assert.match(shell, /Retry the oldest failed save only/, "manual recovery must retry one immutable operation at a time");
assert.match(queue, /status==="failed"/, "failed operations must be explicitly identified");
assert.match(queue, /function ladybirdClearOfflineSnapshot\(/, "explicit sign-out must clear the private offline snapshot");
assert.match(client, /ladybirdSaveOfflineSnapshot\(_lastKnownRev, deltaClone\(incoming\)\)/, "authenticated state loads must refresh the private offline snapshot");
assert.match(client, /ladybirdSaveOfflineSnapshot\(_lastKnownRev, deltaClone\(savedSnapshot\)\)/, "confirmed saves must refresh the private offline snapshot");
assert.match(authSource, /ladybirdClearOfflineSnapshot\(\)/, "explicit logout must remove the private snapshot");
assert.match(queue, /var authGeneration = typeof _authGeneration === "number"/, "snapshot saves must capture the auth generation");
assert.match(queue, /authGeneration !== _authGeneration/, "late snapshot writes must be rejected after logout or account switch");
assert.match(queue, /7\*24\*60\*60\*1000/, "private snapshots must expire after seven days");
assert.match(queue, /age < 0/, "future-dated snapshots must be rejected");
assert.match(queue, /!item\.state \|\| typeof item\.state !== "object" \|\| Array\.isArray\(item\.state\)/, "malformed snapshot payloads must be rejected");

assert.match(shell, /id="sync-status-chip"/, "app shell must expose a sync status control");
assert.match(shell, /"sync-retry"/, "sync status control must have a retry action");
assert.match(styles, /\.sync-status-chip/, "sync status control must be styled");
assert.match(server, /SELECT user_id, request_hash, response FROM sync_ops_applied/, "server must check prior operation IDs");
assert.match(server, /INSERT INTO sync_ops_applied/, "server must persist idempotency response transactionally");
assert.match(server, /replayed:\s*true/, "server must identify replayed responses");
assert.match(migration, /CREATE TABLE IF NOT EXISTS sync_ops_applied/, "migration must create the operation ledger");
assert.match(worker, /ladybirdWorkerHasPendingSync/, "service worker must inspect the persistent queue");
assert.match(worker, /Service-worker update deferred/, "service worker must defer updates while work is pending");
assert.match(worker, /Service-worker activation deferred/, "activation must re-check for offline work after installation");
assert.match(worker, /return ladybirdWorkerHasPendingSync\(\);/, "install must check the queue again after caching assets");
assert.match(worker, /return self\.clients\.claim\(\);/, "clients are claimed only after the activation queue check succeeds");
assert.match(worker, /op\.status === "failed"/, "service worker must preserve failed operations until recovery");
assert.doesNotThrow(() => new vm.Script(app), "generated application bundle must parse");
assert.doesNotThrow(() => new vm.Script(sw), "generated service worker must parse");
const lock = JSON.parse(read("package-lock.json"));
assert(!Object.values(lock.packages || {}).some((p) => p && p.extraneous), "lockfile must not contain stale extraneous install entries");

// Logout and expiry clear private in-memory records without deleting the durable sync queue.
assert.match(client, /function clearPrivateStateAfterAuthLoss\(\)/);
assert.match(client, /saveAuthGeneration !== _authGeneration/);
const successGuardStart = client.indexOf("if (saveAuthGeneration !== _authGeneration){");
const successGuardEnd = client.indexOf("\n    if (!result) return;", successGuardStart);
assert(successGuardStart > -1 && successGuardEnd > successGuardStart, "success callback auth-generation guard must exist");
assert.match(client.slice(successGuardStart, successGuardEnd), /if \(state && state\.currentUser && _pendingSave\)/, "new user's pending save must resume after an old request completes");
assert.match(client, /auditLog:\[\]/);
assert.match(authSource, /function logout\(\)[\s\S]*?clearPrivateStateAfterAuthLoss\(\)/);
assert.doesNotMatch(client.match(/function clearPrivateStateAfterAuthLoss\(\)([\s\S]*?)\n\}/)[1], /ladybirdOpenSyncDb|ladybirdSyncTransaction|\.clear\(/, "auth cleanup must not erase durable IndexedDB queue records");
console.log("Slice 5 offline-sync integration contract passed.");
