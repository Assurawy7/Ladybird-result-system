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

/* App-shell updates are independent of the durable IndexedDB queue.
   The queue lives in the origin's database, not in Cache Storage. Replacing
   cached HTML/CSS/JS must never wait for, clear, or rewrite pending school
   operations; the new app reads the same version-1 queue and preserves IDs.
   Keep this worker limited to static asset caching and never open IndexedDB. */

self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE_NAME).then(function(cache){
    // cache:"reload" avoids reusing an older HTTP-cache response. A failed
    // download aborts installation, leaving the currently active worker intact.
    return Promise.all(ASSETS.map(function(url){
      return fetch(new Request(url, { cache: "reload" })).then(function(resp){
        if (!resp.ok) throw new Error("Could not cache " + url + " (" + resp.status + ")");
        return cache.put(url, resp);
      });
    }));
  }).then(function(){ return self.skipWaiting(); }));
});

self.addEventListener("activate", function(e){
  // Cache replacement never touches IndexedDB. Pending, failed and in-flight
  // operations remain intact while the new app shell takes control.
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k!==CACHE_NAME; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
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
