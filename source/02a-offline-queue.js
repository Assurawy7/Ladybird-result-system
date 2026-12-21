/* ==========================================================================
   02a - PERSISTENT OFFLINE QUEUE (Slice 5)
   Durable, user-scoped queue integrated with the state-save patch path.
   Server operation IDs provide safe replay after a lost response. Failed
   items remain recoverable; dedicated feature endpoints are not queued here.
   No credentials, session cookies or password material are stored here.
   ========================================================================== */
"use strict";

var LADYBIRD_SYNC_DB = "ladybird-sync";
var LADYBIRD_SYNC_DB_VERSION = 1;
var _ladybirdSyncDbPromise = null;

function ladybirdSyncIdentity(){
  var user = state && state.currentUser;
  if (!user || !user.id) return null;
  var school = state && state.school || {};
  var tenantId = String(school.id || school.schoolId || school.slug || "default");
  return { userId:String(user.id), tenantId:tenantId };
}

function ladybirdOpenSyncDb(){
  if (_ladybirdSyncDbPromise) return _ladybirdSyncDbPromise;
  _ladybirdSyncDbPromise = new Promise(function(resolve){
    if (typeof indexedDB === "undefined") return resolve(null);
    var req;
    try { req = indexedDB.open(LADYBIRD_SYNC_DB, LADYBIRD_SYNC_DB_VERSION); }
    catch (e) { return resolve(null); }
    req.onupgradeneeded = function(){
      var db = req.result;
      if (!db.objectStoreNames.contains("ops")){
        var ops = db.createObjectStore("ops", { keyPath:"opId" });
        ops.createIndex("by_status_created", ["status","createdAt"], { unique:false });
        ops.createIndex("by_user_tenant", ["userId","tenantId"], { unique:false });
      }
      if (!db.objectStoreNames.contains("snapshots")){
        db.createObjectStore("snapshots", { keyPath:"scopeKey" });
      }
      if (!db.objectStoreNames.contains("drafts")){
        var drafts = db.createObjectStore("drafts", { keyPath:"draftId" });
        drafts.createIndex("by_user_tenant", ["userId","tenantId"], { unique:false });
      }
      if (!db.objectStoreNames.contains("meta")){
        db.createObjectStore("meta", { keyPath:"key" });
      }
    };
    req.onsuccess = function(){ resolve(req.result); };
    req.onerror = req.onblocked = function(){ resolve(null); };
  });
  return _ladybirdSyncDbPromise;
}

function ladybirdSyncTransaction(storeNames, mode, work){
  return ladybirdOpenSyncDb().then(function(db){
    if (!db) return Promise.reject(new Error("Persistent offline storage is unavailable on this device."));
    return new Promise(function(resolve,reject){
      var tx, result;
      try {
        tx = db.transaction(storeNames, mode);
        result = work(tx);
      } catch (e) { reject(e); return; }
      tx.oncomplete = function(){ resolve(result); };
      tx.onerror = tx.onabort = function(){ reject(tx.error || new Error("Offline storage transaction failed.")); };
    });
  });
}

function ladybirdQueueOperation(operation){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.reject(new Error("Sign in before saving offline work."));
  if (!operation || !operation.type || !operation.recordId){
    return Promise.reject(new Error("Offline operation is missing its type or record identifier."));
  }
  var op = {
    opId:operation.opId || (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : "op-" + Date.now() + "-" + Math.random().toString(36).slice(2)),
    userId:identity.userId,
    tenantId:identity.tenantId,
    type:String(operation.type),
    recordId:String(operation.recordId),
    payload:operation.payload,
    snapshot:operation.snapshot || null,
    baseRevision:Number.isFinite(Number(operation.baseRevision)) ? Number(operation.baseRevision) : null,
    createdAt:Date.now(),
    status:"queued",
    attempts:0,
    lastError:null
  };
  return ladybirdSyncTransaction(["ops"], "readwrite", function(tx){
    tx.objectStore("ops").add(op);
    return op;
  }).then(function(saved){
    if (typeof ladybirdRefreshSyncStatus === "function") ladybirdRefreshSyncStatus();
    return saved;
  });
}

function ladybirdListQueuedOperations(){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.resolve([]);
  return ladybirdSyncTransaction(["ops"], "readonly", function(tx){
    return new Promise(function(resolve,reject){
      var req = tx.objectStore("ops").index("by_user_tenant").getAll([identity.userId,identity.tenantId]);
      req.onsuccess = function(){
        resolve((req.result || []).filter(function(op){ return op.status === "queued" || op.status === "retry" || op.status === "sending"; })
          .sort(function(a,b){ return a.createdAt-b.createdAt; }));
      };
      req.onerror = function(){ reject(req.error || new Error("Could not read offline queue.")); };
    });
  });
}

function ladybirdUpdateQueuedOperation(opId, changes){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.resolve(false);
  return ladybirdSyncTransaction(["ops"], "readwrite", function(tx){
    var store = tx.objectStore("ops");
    return new Promise(function(resolve,reject){
      var req = store.get(opId);
      req.onsuccess = function(){
        var current = req.result;
        // A late callback from a previous login must never mutate another
        // user's or school's durable queue entry.
        if (!current || current.userId !== identity.userId || current.tenantId !== identity.tenantId){
          resolve(false);
          return;
        }
        // Only lifecycle metadata may change. The operation itself is
        // immutable: its ID, scope, patch, snapshot, target and base revision
        // must remain byte-for-byte equivalent across every retry.
        var allowed = changes || {};
        var next = Object.assign({}, current);
        if (Object.prototype.hasOwnProperty.call(allowed, "status")){
          if (["queued","retry","sending","failed","synced"].indexOf(allowed.status) < 0){
            resolve(false);
            return;
          }
          next.status = allowed.status;
        }
        if (Object.prototype.hasOwnProperty.call(allowed, "attempts")){
          var attempts = Number(allowed.attempts);
          if (!Number.isInteger(attempts) || attempts < 0){ resolve(false); return; }
          next.attempts = attempts;
        }
        if (Object.prototype.hasOwnProperty.call(allowed, "lastError")){
          next.lastError = allowed.lastError == null ? null : String(allowed.lastError);
        }
        if (Object.prototype.hasOwnProperty.call(allowed, "syncedAt")){
          var syncedAt = Number(allowed.syncedAt);
          if (!Number.isFinite(syncedAt) || syncedAt < 0){ resolve(false); return; }
          next.syncedAt = syncedAt;
        }
        // Once the server confirms an operation, retain only its small audit
        // metadata locally; large patches/snapshots are no longer needed.
        if (next.status === "synced"){
          delete next.payload;
          delete next.snapshot;
        }
        store.put(next);
        resolve(true);
      };
      req.onerror = function(){ reject(req.error || new Error("Could not update offline queue operation.")); };
    });
  }).then(function(updated){
    if (updated && typeof ladybirdRefreshSyncStatus === "function") ladybirdRefreshSyncStatus();
    return updated;
  });
}

function ladybirdSaveOfflineSnapshot(revision, snapshot){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.resolve(false);
  var scopeKey = identity.tenantId + ":" + identity.userId;
  var authGeneration = typeof _authGeneration === "number" ? _authGeneration : null;
  return ladybirdSyncTransaction(["snapshots","meta"], "readwrite", function(tx){
    // A snapshot save can outlive the request that started it. Re-check both
    // the authenticated scope and auth generation immediately before writing,
    // so a delayed callback cannot recreate private data after logout/account switch.
    var current = ladybirdSyncIdentity();
    if (!current || current.userId !== identity.userId || current.tenantId !== identity.tenantId ||
        (authGeneration !== null && authGeneration !== _authGeneration)) return false;
    var savedAt = Date.now(), safeRevision = Number(revision);
    if (!Number.isFinite(safeRevision) || safeRevision < 0) safeRevision = 0;
    tx.objectStore("snapshots").put({
      scopeKey:scopeKey, userId:identity.userId, tenantId:identity.tenantId,
      revision:safeRevision, savedAt:savedAt, state:snapshot
    });
    tx.objectStore("meta").put({ key:"last-snapshot:" + scopeKey, at:savedAt, revision:safeRevision });
    return true;
  });
}

function ladybirdLoadOfflineSnapshot(){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.resolve(null);
  var scopeKey = identity.tenantId + ":" + identity.userId;
  return ladybirdSyncTransaction(["snapshots"], "readonly", function(tx){
    return new Promise(function(resolve,reject){
      var req = tx.objectStore("snapshots").get(scopeKey);
      req.onsuccess = function(){
        var item = req.result;
        var current = ladybirdSyncIdentity();
        // Never surface expired, malformed, or cross-scope snapshots.
        var age = item && Number.isFinite(Number(item.savedAt)) ? Date.now() - Number(item.savedAt) : Infinity;
        if (!item || !current || item.userId !== identity.userId || item.tenantId !== identity.tenantId ||
            current.userId !== identity.userId || current.tenantId !== identity.tenantId ||
            age < 0 || age > 7*24*60*60*1000 ||
            !item.state || typeof item.state !== "object" || Array.isArray(item.state)) {
          resolve(null); return;
        }
        resolve(item);
      };
      req.onerror = function(){ reject(req.error || new Error("Could not load offline snapshot.")); };
    });
  });
}

/* Explicit sign-out removes the private read snapshot but deliberately leaves
   queued operations intact. Session expiry does not call this: the same user
   may authenticate again and recover their pending work. */
function ladybirdClearOfflineSnapshot(){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.resolve(false);
  var scopeKey = identity.tenantId + ":" + identity.userId;
  return ladybirdSyncTransaction(["snapshots","meta"], "readwrite", function(tx){
    tx.objectStore("snapshots").delete(scopeKey);
    tx.objectStore("meta").delete("last-snapshot:" + scopeKey);
    return true;
  });
}


/* Return the oldest recoverable operation for this signed-in user/school.
   A queued operation is immutable: retries must send its original patch,
   revision and operation ID, never a newly calculated replacement. */
function ladybirdNextQueuedOperation(){
  return ladybirdListQueuedOperations().then(function(items){ return items.length ? items[0] : null; });
}


/* Read queue metadata for the currently authenticated user/school. Failed
   entries are included here for visibility but are never auto-replayed. */
function ladybirdGetSyncStatus(){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.resolve({ pending:0, failed:0, sending:0, items:[] });
  return ladybirdSyncTransaction(["ops"], "readonly", function(tx){
    return new Promise(function(resolve,reject){
      var req = tx.objectStore("ops").index("by_user_tenant").getAll([identity.userId,identity.tenantId]);
      req.onsuccess = function(){
        var items = req.result || [];
        var active = items.filter(function(op){ return op.status==="queued" || op.status==="retry" || op.status==="sending"; });
        resolve({
          pending:active.length,
          failed:items.filter(function(op){ return op.status==="failed"; }).length,
          sending:items.filter(function(op){ return op.status==="sending"; }).length,
          items:items.filter(function(op){ return op.status!=="synced"; }).sort(function(a,b){ return a.createdAt-b.createdAt; })
        });
      };
      req.onerror = function(){ reject(req.error || new Error("Could not read offline sync status.")); };
    });
  });
}

/* Manual recovery is explicit: failed operations remain untouched until the
   signed-in user chooses retry. The immutable payload and operation ID stay
   intact, preserving server-side idempotency. */
function ladybirdRetryFailedOperations(){
  return ladybirdSyncTransaction(["ops"], "readwrite", function(tx){
    var identity = ladybirdSyncIdentity();
    if (!identity) throw new Error("Sign in before retrying saved work.");
    var store = tx.objectStore("ops");
    var req = store.index("by_user_tenant").getAll([identity.userId,identity.tenantId]);
    req.onsuccess = function(){
      var oldest = (req.result || []).filter(function(op){ return op.status==="failed"; }).sort(function(a,b){ return a.createdAt-b.createdAt; })[0];
      if (oldest){ oldest.status="retry"; oldest.lastError=null; store.put(oldest); }
    };
    return true;
  }).then(function(){
    _pendingSave = true;
    return persistNow();
  });
}

function ladybirdRefreshSyncStatus(){
  var chip = document.getElementById("sync-status-chip");
  var identity = ladybirdSyncIdentity();
  if (!chip || !identity || typeof ladybirdGetSyncStatus !== "function") return;
  // Async reads belong to the identity that started them. A response from a
  // previous login must not overwrite the new account's sync indicator.
  function identityIsCurrent(){
    var currentIdentity = ladybirdSyncIdentity();
    return !!currentIdentity && currentIdentity.userId === identity.userId &&
      currentIdentity.tenantId === identity.tenantId;
  }
  chip.style.display = "";
  chip.textContent = "Checking sync…";
  ladybirdGetSyncStatus().then(function(status){
    var current = document.getElementById("sync-status-chip");
    if (!current || !identityIsCurrent()) return;
    var label = status.pending ? (status.pending + " pending") : "Synced";
    if (status.failed) label += " · " + status.failed + " failed";
    current.textContent = label;
    current.classList.toggle("has-sync-issues", !!(status.pending || status.failed));
    current.title = status.failed ? "Tap to review and retry failed offline saves." : (status.pending ? "Tap to retry pending synchronization." : "All saved changes are synchronized.");
    current.setAttribute("aria-label", current.title);
  }).catch(function(){
    var current = document.getElementById("sync-status-chip");
    if (current && identityIsCurrent()) current.textContent = "Sync status unavailable";
  });
}
