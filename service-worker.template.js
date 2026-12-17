/* ==========================================================================
   service-worker.template.js
   This is the file to EDIT. `npm run build` generates the real
   `service-worker.js` from this template, substituting __CACHE_VERSION__
   with a hash computed automatically from app.js/styles.css/index.html/
   manifest.json - so the cache name always changes whenever any of those
   files change, and installed clients always pick up the update. You no
   longer need to remember to bump a version number by hand.

   MIGRATION NOTE: firebase-config.js is gone (backend is now Netlify
   Functions + Neon - see source/02-state.js).

   Basic app-shell cache so the system keeps working offline once opened
   once.
   ========================================================================== */
var CACHE_NAME = "ladybird-school-__CACHE_VERSION__";
var ASSETS = [
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

function ladybirdWorkerHasPendingSync(){
  return new Promise(function(resolve,reject){
    if (!self.indexedDB) return resolve(false);
    function inspect(db){
      if (!db.objectStoreNames.contains("ops")){ db.close(); return resolve(false); }
      var tx;
      try { tx = db.transaction(["ops"], "readonly"); }
      catch(e){ db.close(); return reject(e); }
      var req = tx.objectStore("ops").getAll();
      req.onsuccess = function(){
        var pending = (req.result || []).some(function(op){
          return op && (op.status === "queued" || op.status === "retry" || op.status === "sending" || op.status === "failed");
        });
        db.close();
        resolve(pending);
      };
      req.onerror = function(){ db.close(); reject(req.error || new Error("Could not inspect offline sync queue.")); };
    }
    // Avoid creating a new empty database when the app has never used the queue.
    if (typeof indexedDB.databases === "function"){
      indexedDB.databases().then(function(list){
        if (!list.some(function(info){ return info.name === "ladybird-sync"; })) return resolve(false);
        var req = indexedDB.open("ladybird-sync", 1);
        req.onsuccess = function(){ inspect(req.result); };
        req.onerror = function(){ reject(req.error || new Error("Could not open offline sync queue.")); };
        req.onblocked = function(){ reject(new Error("Offline sync database is busy.")); };
      }).catch(reject);
      return;
    }
    // Older browsers lack databases(): open the known schema, creating the
    // same stores as the app if this is the first access.
    var req = indexedDB.open("ladybird-sync", 1);
    req.onupgradeneeded = function(){
      var db = req.result;
      var ops = db.createObjectStore("ops", { keyPath:"opId" });
      ops.createIndex("by_status_created", ["status","createdAt"], { unique:false });
      ops.createIndex("by_user_tenant", ["userId","tenantId"], { unique:false });
      db.createObjectStore("snapshots", { keyPath:"scopeKey" });
      var drafts = db.createObjectStore("drafts", { keyPath:"draftId" });
      drafts.createIndex("by_user_tenant", ["userId","tenantId"], { unique:false });
      db.createObjectStore("meta", { keyPath:"key" });
    };
    req.onsuccess = function(){ inspect(req.result); };
    req.onerror = function(){ reject(req.error || new Error("Could not open offline sync queue.")); };
    req.onblocked = function(){ reject(new Error("Offline sync database is busy.")); };
  });
}

self.addEventListener("install", function(e){
  // Check before downloading and again after caching. The second check closes
  // the common race where an offline save is queued while assets are downloading.
  e.waitUntil(ladybirdWorkerHasPendingSync().then(function(pending){
    if (pending) throw new Error("Service-worker update deferred until offline school changes sync.");
    // cache:"reload" makes every file come fresh from the server, never from the
    // browser's own HTTP cache. Any failed download aborts the install.
    return caches.open(CACHE_NAME).then(function(cache){
      return Promise.all(ASSETS.map(function(url){
        return fetch(new Request(url, { cache: "reload" })).then(function(resp){
          if (!resp.ok) throw new Error("Could not cache " + url + " (" + resp.status + ")");
          return cache.put(url, resp);
        });
      }));
    });
  }).then(function(){
    return ladybirdWorkerHasPendingSync();
  }).then(function(pending){
    if (pending) return caches.delete(CACHE_NAME).then(function(){
      throw new Error("Service-worker update deferred until offline school changes sync.");
    });
    return self.skipWaiting();
  }));
});

self.addEventListener("activate", function(e){
  // Re-check at activation: a save can be queued after install's final check
  // but before this worker takes control. If so, fail activation and preserve
  // the previous active worker and its cache.
  e.waitUntil(ladybirdWorkerHasPendingSync().then(function(pending){
    if (pending) return caches.delete(CACHE_NAME).then(function(){
      throw new Error("Service-worker activation deferred until offline school changes sync.");
    });
    return caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k!==CACHE_NAME; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); });
  }));
});

self.addEventListener("fetch", function(e){
  if (e.request.method !== "GET") return;
  // Never cache API calls (auth/session cookies, school data, media) - a
  // stale or shared cache entry here would risk showing one user's data
  // to another, or a signed-out state as signed-in. Always hit the network
  // for these (see master prompt section 53).
  if (e.request.url.indexOf("/.netlify/functions/") !== -1) return;
  // The parents' portal is a separate page with its own sign-in: never cache it here, and never answer it with the staff app.
  if (/\/portal(\.html|\.js|-fit\.js)(\?|$)/.test(e.request.url)) return;
  e.respondWith(
    caches.match(e.request).then(function(cached){
      if (cached) return cached;
      return fetch(e.request).then(function(resp){
        // Only keep good same-origin responses - never store errors.
        if (resp && resp.ok && resp.type === "basic"){
          var copy = resp.clone();
          caches.open(CACHE_NAME).then(function(cache){ cache.put(e.request, copy); });
        }
        return resp;
      }).catch(function(){
        // Offline and not cached: open the app shell for page loads instead of
        // a browser error page; fail cleanly for anything else.
        if (e.request.mode === "navigate") return caches.match("./index.html");
        return Response.error();
      });
    })
  );
});
