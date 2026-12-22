/* ==========================================================================
   02 - LIVE STATE SYNC (Netlify Functions -> Neon PostgreSQL) + GENERIC HELPERS
   ==========================================================================
   MIGRATION NOTE: this file used to talk to Firebase Firestore directly.
   It now talks to a small set of Netlify Functions (see netlify/functions/)
   which talk to Neon. Every OTHER source file (03-auth.js through
   23-boot.js) is UNCHANGED and still just reads/writes the module-level
   `state` object and calls scheduleSave()/persistNow() exactly as before -
   see master prompt section 62/63 ("keep the state object"). All Firebase
   references were confined to this one file plus firebase-config.js and
   the <script> tags in index.html (now removed).

   All shared school data still lives in ONE JSON document (school_state.state
   in Neon), mirroring the old records/core Firestore document. Photos/
   logo/signatures are still stored separately (Neon `media` table), one row
   per image, for the same reason as before (keep the main document small).

   Sync strategy: Firestore pushed changes to the browser (onSnapshot).
   Neon/Netlify Functions have no equivalent for a static frontend, so this
   file instead POLLS state-get.js every ~2s while the tab is visible and
   the user is logged in (see startLiveSync()). Revisions still work the
   same way: a poll that comes back with the same revision we already have
   is ignored; a newer revision is merged in and re-rendered - same "live"
   feel as before, just pull instead of push.
   ========================================================================== */

var state = null;
var saveTimer = null;
var _ladybirdNavStack = [];
var _ladybirdBackReady = false;
var _ladybirdBackListenerReady = false;

function initLadybirdBackNavigation(){
  if(_ladybirdBackReady || !state || !state.currentUser || !window.history || !window.history.pushState) return;
  var initial={view:state.view||"dashboard",params:JSON.parse(JSON.stringify(state.viewParams||{}))};
  _ladybirdNavStack=[initial];
  try{
    window.history.replaceState({ladybird:true,view:initial.view,params:initial.params},"");
    window.history.pushState({ladybirdBackGuard:true},"");
    _ladybirdBackReady=true;
  }catch(e){ return; }
  if(!_ladybirdBackListenerReady && window.addEventListener){
    _ladybirdBackListenerReady=true;
    window.addEventListener("popstate",function(){
      if(!state || !state.currentUser){
        try{window.history.pushState({ladybirdBackGuard:true},"");}catch(e){}
        return;
      }
      if(_ladybirdNavStack.length>1){
        _ladybirdNavStack.pop();
        var previous=_ladybirdNavStack[_ladybirdNavStack.length-1];
        state.view=previous.view;
        state.viewParams=JSON.parse(JSON.stringify(previous.params||{}));
        renderApp();
        if(window.scrollTo) window.scrollTo(0,0);
      }else{
        // Keep one in-app history entry at the root so Android Back cannot
        // immediately close the installed app or leave the school website.
        try{window.history.pushState({ladybirdBackGuard:true},"");}catch(e){}
      }
    });
  }
}
var _mediaCache = {};
var _mediaUnloaded = {};   // photos the school HAS but this device has not managed to load yet
var _mediaLoading = false;
var _mediaLastTry = 0;
var _lastKnownRev = -1;
var _firstSnapshotReceived = false;
var MEDIA_MARKER = "@media";
var _liveSyncTimer = null;
var _pendingSave = false;
var _saveInFlight = false;
var LOCAL_STATE_CACHE_KEY = "ladybird_state_cache_v1";

function uid(prefix){
  return (prefix||"id") + "_" + Math.random().toString(36).slice(2,9) + Date.now().toString(36).slice(-4);
}

var API_BASE = "/.netlify/functions";

function apiCall(path, options){
  return fetch(API_BASE + path, Object.assign({ credentials: "same-origin" }, options))
    .then(function(resp){
      return resp.json().catch(function(){ return {}; }).then(function(json){
        if (!resp.ok && json.ok === undefined) json.ok = false;
        if (!resp.ok && !json.error) json.error = "Request failed (" + resp.status + ")";
        json._httpStatus = resp.status;
        return json;
      });
    })
    .catch(function(err){
      return { ok:false, error:"Network error - check your internet connection.", _networkError:true };
    });
}

function apiLogin(identifier, password, portalType){
  return apiCall("/auth-login", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ identifier:identifier, password:password, portalType:portalType || "STAFF" }) });
}
function apiLogout(){
  return apiCall("/auth-logout", { method:"POST" });
}
function apiGetSession(){
  return apiCall("/auth-session", { method:"GET" });
}
function apiGetState(since){
  return apiCall("/state-get?since=" + encodeURIComponent(since), { method:"GET" });
}
var _incrementalSyncDisabledUntil = 0;
function apiGetStateChanges(since){
  if (Date.now() < _incrementalSyncDisabledUntil) return Promise.resolve(null);
  return apiCall("/state-changes?since=" + encodeURIComponent(since), { method:"GET" }).then(function(res){
    if (res && (res._httpStatus === 404 || res.reason === "feed-schema-unavailable")){
      // Keep old deployments and schools without migration 0016 on the
      // proven snapshot path without paying for a second request every poll.
      _incrementalSyncDisabledUntil = Date.now() + 60000;
      return null;
    }
    return res;
  });
}
/* The last version of the shared school record this device received from the server
   (photos as "@media" markers). Saves send only the difference from it - see 02b-delta.js.
   null = unknown yet (first-ever setup of an empty school / offline). */
var _serverBase = null;
var _authGeneration = 0;
function deltaClone(v){ return JSON.parse(JSON.stringify(v)); }

function apiSaveState(payload, baseRevision, patch, opId){
  // patch = only what this person changed (source/02b-delta.js); the whole record is sent only for first-time setup
  var body = patch ? { patch: patch, baseRevision: baseRevision } : { state: payload, baseRevision: baseRevision };
  if (opId) body.opId = opId;
  return apiCall("/state-save", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify(body) });
}
function apiGetMedia(key, etag){
  // etag = the version this device already holds: if unchanged the server answers with a tiny "notModified"
  return apiCall("/media-get?key=" + encodeURIComponent(key) + (etag ? "&etag=" + encodeURIComponent(etag) : ""), { method:"GET" });
}
function apiSaveMedia(key, dataUrl){
  return apiCall("/media-save", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ key:key, dataUrl:dataUrl }) });
}
/* UPGRADE D7: reserve N sequential admission numbers from the server (never issues the same number twice). */
function apiNextAdmissionNos(count){
  return apiCall("/admission-next?count=" + encodeURIComponent(count), { method:"GET" });
}
function apiDeleteMedia(key){
  return apiCall("/media-delete", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ key:key }) });
}

/* ---------- media (photos/logo/signatures) field registry ---------- */
function collectMediaFields(s){
  var fields = [];
  fields.push({ key:"logo", get:function(){return s.school.logo;}, set:function(v){s.school.logo=v;} });
  fields.push({ key:"stamp", get:function(){return s.school.stamp;}, set:function(v){s.school.stamp=v;} });
  (s.signatures||[]).forEach(function(sig){
    fields.push({ key:"sig_"+sig.id, get:function(){return sig.image;}, set:function(v){sig.image=v;} });
  });
  (s.students||[]).forEach(function(stu){
    fields.push({ key:"student_"+stu.id, get:function(){return stu.photo;}, set:function(v){stu.photo=v;} });
  });
  return fields;
}

/* PHOTO SAFETY (this block fixes a data-loss bug):
   The shared school data only holds a small "@media" marker for each photo;
   the picture itself is fetched separately. Before, if a photo failed to
   download on ONE device (slow network, server busy), that device treated it
   as "no photo" and its next save wrote an empty photo into the shared data
   for EVERYONE - every other device then showed no picture, and could even
   delete the stored image. Now:
   - a photo that exists but has not loaded yet is remembered in
     _mediaUnloaded and its marker is ALWAYS kept when saving;
   - a photo only gets deleted from storage when someone on THIS device
     actually removes it, never because another device's data had none. */
function rehydrateMediaFields(target){
  collectMediaFields(target).forEach(function(f){
    var v = f.get();
    if (v === MEDIA_MARKER){
      if (_mediaCache[f.key]){ f.set(_mediaCache[f.key]); delete _mediaUnloaded[f.key]; }
      else { f.set(""); _mediaUnloaded[f.key] = true; }
    } else if (!v){
      // The shared data says there is no photo (another device removed it).
      // Forget our local copy quietly - never delete storage because of it.
      if (f.key in _mediaCache) mediaCacheDelete(f.key);
      delete _mediaCache[f.key];
      delete _mediaUnloaded[f.key];
    }
  });
  // Photos load in the background, a few at a time, so the app opens at once
  // and a slow or busy server can no longer make loading fail wholesale.
  setTimeout(loadMediaInBackground, 50);
}

/* Kept for the existing callers: photos no longer block the app from
   opening (see loadMediaInBackground). */
function prefetchMedia(target){ return Promise.resolve(); }

/* ---------- photos kept on THIS device (mobile-data saver) ----------
   Before: every time the app opened, every student's photo was downloaded again (all
   300+, ~30 KB each as text) and nothing was ever kept. Now each photo is downloaded
   ONCE per device and stored in the browser's own database (IndexedDB). Later opens
   read it from the device for free. At most once a day each stored photo is re-checked
   with a tiny "has it changed?" request (the server answers "not modified" in a few
   bytes), so a replaced photo still shows up within a day. */
var MEDIA_REVALIDATE_MS = 24 * 60 * 60 * 1000;
var _mediaDbPromise = null;
function mediaDb(){
  if (_mediaDbPromise) return _mediaDbPromise;
  _mediaDbPromise = new Promise(function(resolve){
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      var req = indexedDB.open("ladybird-media", 1);
      req.onupgradeneeded = function(){ req.result.createObjectStore("photos", { keyPath: "k" }); };
      req.onsuccess = function(){ resolve(req.result); };
      req.onerror = function(){ resolve(null); };
      req.onblocked = function(){ resolve(null); };
    } catch (e) { resolve(null); }
  });
  return _mediaDbPromise;
}
function mediaStore(mode, fn){
  return mediaDb().then(function(db){
    if (!db) return null;
    return new Promise(function(resolve){
      try {
        var tx = db.transaction("photos", mode), r = fn(tx.objectStore("photos"));
        tx.oncomplete = function(){ resolve(r && r.result !== undefined ? r.result : true); };
        tx.onerror = tx.onabort = function(){ resolve(null); };
      } catch (e) { resolve(null); }
    });
  });
}
function mediaCacheGet(key){ return mediaStore("readonly", function(st){ return st.get(key); }).then(function(v){ return v && v.dataUrl ? v : null; }); }
function mediaCachePut(key, dataUrl, etag){ return mediaStore("readwrite", function(st){ return st.put({ k:key, dataUrl:dataUrl, etag:etag || "", checkedAt:Date.now() }); }); }
function mediaCacheDelete(key){ return mediaStore("readwrite", function(st){ return st.delete(key); }); }
function mediaCacheClear(){ return mediaStore("readwrite", function(st){ return st.clear(); }); }

/* Teachers only ever need the pictures of the classes they teach; whole-school roles need all.
   (Logo, stamp and signatures are always needed.) */
function mediaKeyInScope(key){
  try {
    var u = state && state.currentUser;
    if (!u) return false;
    if (key.indexOf("student_") !== 0 || isWholeSchoolRole(u.role)) return true;
    var stu = byId(state.students, key.slice(8));
    return !!stu && accessibleClassArmIds(u).indexOf(stu.classArmId) > -1;
  } catch (e) { return true; }
}

function applyLoadedMedia(key, dataUrl, force){
  _mediaCache[key] = dataUrl; delete _mediaUnloaded[key];
  collectMediaFields(state).forEach(function(f){ if (f.key === key && (force || !f.get())) f.set(dataUrl); });
  queueMediaPatch(key, dataUrl);   // swap the picture in place - NO full-screen redraw
}

var _mediaStale = {};            // key -> etag held on this device, due for the daily re-check
var _mediaRevalTimer = null;
function scheduleMediaRevalidation(){
  if (_mediaRevalTimer || !Object.keys(_mediaStale).length) return;
  _mediaRevalTimer = setTimeout(function(){ _mediaRevalTimer = null; revalidateMedia(); }, 4000);   // after the app has settled
}
function revalidateMedia(){
  if (!state || !state.currentUser) return;
  var keys = Object.keys(_mediaStale).slice(0, 4);
  if (!keys.length) return;
  Promise.all(keys.map(function(key){
    var etag = _mediaStale[key]; delete _mediaStale[key];
    return apiGetMedia(key, etag).then(function(res){
      if (!res || !res.ok) return;                                   // network trouble: next app open tries again
      if (res.found && res.notModified) return mediaCacheGet(key).then(function(r){ if (r) return mediaCachePut(key, r.dataUrl, r.etag); });   // same picture: just note the check
      if (res.found && res.dataUrl){ applyLoadedMedia(key, res.dataUrl, true); return mediaCachePut(key, res.dataUrl, res.etag); }   // changed elsewhere
      if (res.found === false) return mediaCacheDelete(key);
    }).catch(function(){});
  })).then(function(){
    // the long "let the app settle" wait is only before the FIRST batch; the rest follow closely
    if (Object.keys(_mediaStale).length && !_mediaRevalTimer) _mediaRevalTimer = setTimeout(function(){ _mediaRevalTimer = null; revalidateMedia(); }, 300);
  });
}

function loadMediaInBackground(){
  if (_mediaLoading || !state || !state.currentUser) return;
  var todo = collectMediaFields(state).filter(function(f){ return _mediaUnloaded[f.key] && !(f.key in _mediaCache) && mediaKeyInScope(f.key); });
  if (!todo.length){ scheduleMediaRevalidation(); return; }
  _mediaLoading = true; _mediaLastTry = Date.now();
  var next = 0, WORKERS = 6;
  function worker(){
    if (next >= todo.length) return Promise.resolve();
    var key = todo[next++].key;
    return mediaCacheGet(key).then(function(rec){
      if (rec){                                                      // already on this device: no download at all
        applyLoadedMedia(key, rec.dataUrl);
        if (Date.now() - (rec.checkedAt || 0) > MEDIA_REVALIDATE_MS) _mediaStale[key] = rec.etag || "";
        return;
      }
      return apiGetMedia(key).then(function(res){
        if (res && res.ok && res.found && res.dataUrl){
          applyLoadedMedia(key, res.dataUrl);
          mediaCachePut(key, res.dataUrl, res.etag);
        } else if (res && res.ok && res.found === false){
          delete _mediaUnloaded[key];   // storage really has no such picture - stop waiting for it
        }
        // any other failure: keep it marked as "not loaded yet" and retry later
      });
    }).catch(function(){}).then(worker);
  }
  var pool = [];
  for (var w = 0; w < Math.min(WORKERS, todo.length); w++) pool.push(worker());
  Promise.all(pool).then(function(){ _mediaLoading = false; scheduleMediaRevalidation(); });
}

/* PHOTO GLITCH FIX: photos used to trigger a redraw of the WHOLE screen every 25
   pictures and again at the end (each redraw re-embedding every photo), so the
   page flickered and froze until the last photo had loaded. Now each picture is
   swapped into the spot already on screen (every photo/logo spot carries a
   data-pk="<media key>" tag), a few per animation frame, and nothing else moves. */
var _mediaPatchQueue = [];
var _mediaPatchBusy = false;
function patchMediaInDom(key, dataUrl){
  if (typeof document === "undefined") return;
  var nodes = document.querySelectorAll('[data-pk="' + key + '"]');
  for (var i = 0; i < nodes.length; i++){
    var n = nodes[i];
    if (n.tagName === "IMG"){
      if (n.getAttribute("src") !== dataUrl) n.setAttribute("src", dataUrl);
    } else {
      var img = document.createElement("img");
      img.className = String(n.className).split(/\s+/).filter(function(c){ return c && !/fallback$/.test(c); }).join(" ");
      img.setAttribute("data-pk", key);
      img.setAttribute("decoding", "async");
      img.setAttribute("alt", "");
      img.setAttribute("src", dataUrl);
      if (n.parentNode) n.parentNode.replaceChild(img, n);
    }
  }
}
function queueMediaPatch(key, dataUrl){
  _mediaPatchQueue.push([key, dataUrl]);
  if (_mediaPatchBusy) return;
  _mediaPatchBusy = true;
  var step = function(){
    var n = 0;
    while (_mediaPatchQueue.length && n < 8){ var it = _mediaPatchQueue.shift(); patchMediaInDom(it[0], it[1]); n++; }
    if (_mediaPatchQueue.length) (window.requestAnimationFrame || setTimeout)(step); else _mediaPatchBusy = false;
  };
  (window.requestAnimationFrame || setTimeout)(step);
}

/* Uploads/deletes any changed media based on the LIVE (unclonded) state,
   comparing against what we already know is stored (_mediaCache), so we
   never re-upload an unchanged photo just because something else changed. */
function syncMediaFromState(liveState){
  collectMediaFields(liveState).forEach(function(f){
    var current = f.get();
    var cached = _mediaCache[f.key];
    if (current && current.indexOf("data:") === 0 && current !== cached){
      _mediaCache[f.key] = current;
      delete _mediaUnloaded[f.key];
      apiSaveMedia(f.key, current).then(function(res){
        if (!res.ok) console.error("Media upload failed for "+f.key, res.error);
        else mediaCachePut(f.key, current, res.etag);
      });
    } else if ((!current || current === "") && cached !== undefined){
      delete _mediaCache[f.key];
      mediaCacheDelete(f.key);
      apiDeleteMedia(f.key).then(function(res){
        if (!res.ok) console.error("Media delete failed for "+f.key, res.error);
      });
    }
  });
}

function applyMediaMarkers(payload){
  collectMediaFields(payload).forEach(function(f){
    f.set((_mediaCache[f.key] || _mediaUnloaded[f.key]) ? MEDIA_MARKER : "");
  });
}

/* ---------- local offline cache (best-effort, see master prompt #21) ---------- */
function cacheStateLocally(){
  try{
    // This cache is only for rendering the public sign-in screen offline.
    // Never persist student, score, parent, attendance, user, fee or other
    // school records in localStorage. Pending edits live separately in the
    // user/school-scoped IndexedDB queue and are replayed only after the
    // server verifies the matching session.
    var school = state && state.school ? state.school : {};
    var publicState = {
      school: {
        name: String(school.name || ""),
        motto: String(school.motto || "")
      },
      publicInfo: { demo:false }
    };
    localStorage.setItem(LOCAL_STATE_CACHE_KEY, JSON.stringify({ rev:_lastKnownRev, state:publicState }));
  }catch(e){ /* storage full/unavailable - offline sign-in branding is optional */ }
}
function loadCachedStateLocally(){
  try{
    var raw = localStorage.getItem(LOCAL_STATE_CACHE_KEY);
    if (!raw) return null;
    var parsed = JSON.parse(raw);
    return parsed && parsed.state ? parsed.state : null;
  }catch(e){ return null; }
}

/* ---------- boot / sync ---------- */
function loadState(callback){
  apiGetSession().then(function(sessionRes){
    var authedUser = (sessionRes && sessionRes.ok && sessionRes.authenticated) ? sessionRes.user : null;
    return apiGetState(-1).then(function(res){
      if (!res.ok) { var e = new Error(res.error || "Could not load school data."); e._res = res; throw e; }

      var incoming = res.state || {};
      var neverSeeded = Object.keys(incoming).length === 0 && !res.authenticated && authedUser === null && res.revision === 0;

      if (neverSeeded){
        // Brand new deployment: db/schema.sql inserted an empty state row.
        // Seed it now, exactly like the old "Firestore doc doesn't exist
        // yet" path did. This one save is allowed unauthenticated by
        // state-save.js because the row is still empty.
        state = seedState();
        _lastKnownRev = 0;
        _firstSnapshotReceived = true;
        return persistNow().then(function(){
          state.currentUser = null; state.view = "login"; state.viewParams = {};
        });
      }

      _lastKnownRev = res.revision;
      _firstSnapshotReceived = true;

      if (!authedUser){
        // Not logged in: only school branding is available pre-auth (see
        // state-get.js). Fill in empty collections so renderLoginView()
        // and friends don't have to special-case a half-populated state.
        state = Object.assign({
          students:[], scores:[], users:[], subjects:[], classArms:[], sections:[],
          departments:[], sessions:[], terms:[], teacherAssignments:[],
          formTeacherAssignments:[], commentTemplates:[], signatures:[],
          affectiveDomains:[], psychomotorDomains:[], customFieldDefs:[],
          reportTemplates:[], auditLog:[], notifications:[],
          classSubjectStatus:{}, subjectProgress:{}, classApproval:{}, studentComments:{},
          domainScores:{}, attendance:{}, school:{}
        }, incoming);
        state.currentUser = null; state.view = "login"; state.viewParams = {};
        _serverBase = null;
        return;
      }

      return prefetchMedia(incoming).then(function(){
        _serverBase = deltaClone(incoming);   // what the server has, BEFORE photos are filled in
        rehydrateMediaFields(incoming);
        state = incoming;
        if (typeof ensureBuiltInLuxuryTemplates === "function" && ensureBuiltInLuxuryTemplates(state)) scheduleSave();
        state.currentUser = authedUser;
        state.view = "dashboard";
        state.viewParams = {};
        cacheStateLocally();
        if (typeof ladybirdSaveOfflineSnapshot === "function"){
          ladybirdSaveOfflineSnapshot(_lastKnownRev, deltaClone(incoming)).catch(function(err){ console.warn("Private offline snapshot was not updated.", err); });
        }
        startLiveSync();
        // Resume durable work after a refresh/restart, but only after the
        // server has authenticated this same user and loaded the school scope.
        if (typeof ladybirdNextQueuedOperation === "function" && navigator.onLine !== false){
          ladybirdNextQueuedOperation().then(function(op){
            if (op && state && state.currentUser && String(state.currentUser.id) === String(op.userId)){
              _pendingSave = true;
              persistNow();
            }
          }).catch(function(err){ console.warn("Offline queue could not be resumed yet.", err); });
        }
      });
    });
  }).then(function(){
    if (callback) callback();
  }).catch(function(err){
    console.error("Could not load state", err);
    var cached = loadCachedStateLocally();
    if (cached){
      // A failed network check is NOT proof of authentication. Use only the
      // cached public school branding; keep all school records out of the
      // in-memory state until a fresh server session and state read succeed.
      state = {
        school: cached.school || {},
        publicInfo: { demo:false },
        students:[], scores:[], users:[], subjects:[], classArms:[], sections:[],
        departments:[], sessions:[], terms:[], teacherAssignments:[],
        formTeacherAssignments:[], commentTemplates:[], signatures:[],
        affectiveDomains:[], psychomotorDomains:[], customFieldDefs:[],
        reportTemplates:[], auditLog:[], notifications:[],
        classSubjectStatus:{}, subjectProgress:{}, classApproval:{}, studentComments:{},
        domainScores:{}, attendance:{}, fees:[], parents:[], currentUser:null,
        view:"login", viewParams:{}, offlineMode:true
      };
      _serverBase = null;
      if (callback) callback();
      setTimeout(function(){ toast("Offline sign-in only. School records stay locked until the server verifies your session.", "warn"); }, 300);
    } else {
      if (typeof showBootConnectionError === "function") showBootConnectionError();
      else alert("Could not connect to the school server. Check your internet connection, then reload this page.");
    }
  });
}

/* Called after a successful login (see tryLogin() in source/03-auth.js) to
   pull the REAL full state now that we're authenticated - before login we
   only ever had the public school-branding subset. */
function refreshFullStateAfterLogin(authedUser, expectedGeneration){
  var loginGeneration = Number.isInteger(expectedGeneration) ? expectedGeneration : _authGeneration;
  if (loginGeneration !== _authGeneration) return Promise.reject(new Error("Login attempt was superseded."));
  return apiGetState(-1).then(function(res){
    if (loginGeneration !== _authGeneration) throw new Error("Login attempt was superseded.");
    if (!res.ok) throw new Error(res.error || "Could not load school data.");
    var incoming = res.state || {};
    return prefetchMedia(incoming).then(function(){
      // Logout or a newer login may happen while media is loading. Never let
      // an older authentication response repopulate the private school state.
      if (loginGeneration !== _authGeneration) throw new Error("Login attempt was superseded.");
      _serverBase = deltaClone(incoming);
      rehydrateMediaFields(incoming);
      var keepView = state ? state.view : "dashboard";
      var keepParams = state ? state.viewParams : {};
      state = incoming;
      if (typeof ensureBuiltInLuxuryTemplates === "function" && ensureBuiltInLuxuryTemplates(state)) scheduleSave();
      state.currentUser = authedUser;
      state.view = keepView;
      state.viewParams = keepParams;
      _lastKnownRev = res.revision;
      cacheStateLocally();
      if (typeof ladybirdSaveOfflineSnapshot === "function"){
        ladybirdSaveOfflineSnapshot(_lastKnownRev, deltaClone(incoming)).catch(function(err){ console.warn("Private offline snapshot was not updated.", err); });
      }
      startLiveSync();
      if (typeof ladybirdNextQueuedOperation === "function" && navigator.onLine !== false){
        ladybirdNextQueuedOperation().then(function(op){
          if (op && state && state.currentUser && String(state.currentUser.id) === String(op.userId)){
            _pendingSave = true;
            persistNow();
          }
        }).catch(function(err){ console.warn("Offline queue could not be resumed after login.", err); });
      }
    });
  });
}

/* Restores "who's logged in on THIS device" after loadState() has already
   run (see window.addEventListener("DOMContentLoaded", ...) in
   source/23-boot.js: `loadState(function(){ restoreLocalSession(); ... })`.
   The real authentication already happened inside loadState() via the
   server session cookie (apiGetSession()) - this function just reports
   whether that succeeded, so 23-boot.js's existing call sequence keeps
   working unmodified. */
function restoreLocalSession(){
  return !!(state && state.currentUser);
}

/* Kept for the same "stay logged in" feel as before, though the actual
   auth boundary is now the server-side session cookie (see _auth.js),
   not this value. */
function persistLocalSession(user){
  try{ localStorage.setItem("ladybird_local_session", JSON.stringify({ userId: user.id })); }catch(e){}
}
function clearLocalSession(){
  try{ localStorage.removeItem("ladybird_local_session"); }catch(e){}
  try{ localStorage.removeItem(LOCAL_STATE_CACHE_KEY); }catch(e){}
}

/* How often to look for other people's changes: every 5 s while someone is actually using the
   screen, easing off to 15 s after a minute without a tap/keypress and 45 s after five minutes
   (an open-but-forgotten tab used to ask every 5 s all day - each ask is a request, a database
   query and keeps the database awake). Coming back to the tab always checks straight away. */
var _lastActivityAt = Date.now(), _timerPollAt = 0, _activityListening = false;
function noteActivity(){ _lastActivityAt = Date.now(); }
function pollEveryMs(){
  var idle = Date.now() - _lastActivityAt;
  return idle < 60000 ? 5000 : idle < 300000 ? 15000 : 45000;
}
function startLiveSync(){
  stopLiveSync();
  if (!_activityListening && typeof document !== "undefined" && document.addEventListener){
    _activityListening = true;
    ["pointerdown", "keydown", "touchstart", "scroll"].forEach(function(ev){ document.addEventListener(ev, noteActivity, { passive:true, capture:true }); });
  }
  _liveSyncTimer = setInterval(function(){
    if (!state || !state.currentUser) return;
    if (document.visibilityState === "hidden") return;
    if (navigator.onLine === false) return;
    if (Date.now() - _timerPollAt < pollEveryMs() - 250) return;
    _timerPollAt = Date.now();
    pollOnce();
  }, 5000);
}
function stopLiveSync(){
  if (_liveSyncTimer){ clearInterval(_liveSyncTimer); _liveSyncTimer = null; }
}

/* ---------- unsaved-work guard ----------
   Live-sync must NEVER replace what is on this screen while the person is
   typing, has a modal form open, or has a save that hasn't finished.
   Otherwise another device's save wipes out what they were filling in. */
var _lastInputAt = 0;
var _editedDuringFlight = false;
var _pollInFlight = false;
var _pollStartedAt = 0;
var _lastPollAt = 0;
var _retryTimer = null;
var _lastSaveFailToastAt = 0;
var TEXTLIKE = { text:1, number:1, tel:1, email:1, date:1, url:1, password:1, "":1 };

function fieldIsTextLike(f){
  if (!f || !f.tagName) return false;
  if (f.tagName === "TEXTAREA") return true;
  if (f.tagName !== "INPUT") return false;
  return !!TEXTLIKE[(f.type || "").toLowerCase()];
}

function userIsBusy(){
  // A form/dialog is open (add student, edit teacher, etc.)
  var mr = document.getElementById("modal-root");
  if (mr && mr.children && mr.children.length > 0) return true;
  var active = document.activeElement;
  var fields = document.querySelectorAll("input, textarea");
  for (var i = 0; i < fields.length; i++){
    var f = fields[i];
    if (!fieldIsTextLike(f)) continue;
    if (f.value === f.defaultValue) continue;          // nothing typed here
    if (f === active) return true;                      // typing right now
    if (Date.now() - _lastInputAt < 90000) return true; // typed in the last 90s
  }
  return false;
}

function hasUnsavedLocalWork(){
  return !!(saveTimer || _saveInFlight || _pendingSave || userIsBusy());
}

document.addEventListener("input", function(){ _lastInputAt = Date.now(); }, true);
document.addEventListener("change", function(){ _lastInputAt = Date.now(); }, true);

function applyIncrementalRootPatch(base, patch){
  if (!base || typeof base !== "object" || !patch || patch.v !== 1 ||
      !patch.o || typeof patch.o !== "object" || Array.isArray(patch.o)) return null;
  var next;
  try { next = deltaClone(base); } catch (e) { return null; }
  var keys = Object.keys(patch.o);
  for (var i = 0; i < keys.length; i++){
    var node = patch.o[keys[i]];
    // The first protocol version intentionally supports root replacement
    // only. Unknown patch operations always recover through a full snapshot.
    if (!node || typeof node !== "object" || !Object.prototype.hasOwnProperty.call(node, "=")) return null;
    try { next[keys[i]] = deltaClone(node["="]); } catch (e) { return null; }
  }
  return next;
}

function pollOnce(){
  if (_pollInFlight && Date.now() - _pollStartedAt < 20000) return;
  // Don't even ask the server while there is unsaved work: it saves a full
  // download of the school data on slow connections, and we could not apply
  // the answer safely anyway. We catch up as soon as the work is saved.
  if (hasUnsavedLocalWork()) return;
  if (Date.now() - _lastPollAt < 2500) return;
  _lastPollAt = Date.now();
  if (!_mediaLoading && Date.now() - _mediaLastTry > 60000 && Object.keys(_mediaUnloaded).length) loadMediaInBackground();
  _pollInFlight = true; _pollStartedAt = Date.now();

  function snapshotFallback(){
    return apiGetState(-1).then(function(res){ return { response:res, fullSnapshot:true }; });
  }

  apiGetStateChanges(_lastKnownRev).then(function(change){
    if (!change) return apiGetState(_lastKnownRev).then(function(res){ return { response:res, fullSnapshot:true }; });
    if (!change.ok){
      if (change._httpStatus === 401) return { response:change };
      if (change._networkError) return { skip:true };
      return snapshotFallback();
    }
    if (change.mode === "unchanged") return { skip:true };
    if (change.mode === "snapshot-required") return snapshotFallback();
    if (change.mode !== "patch" || change.fromRevision !== _lastKnownRev ||
        !Number.isSafeInteger(Number(change.revision)) || Number(change.revision) <= _lastKnownRev) return snapshotFallback();

    var keys = change.patch && change.patch.o ? Object.keys(change.patch.o) : [];
    if (!keys.length){
      // A no-op save may advance the revision without changing any state.
      _lastKnownRev = Number(change.revision);
      return { skip:true };
    }
    var patched = applyIncrementalRootPatch(_serverBase, change.patch);
    if (!patched) return snapshotFallback();
    return { response:{ ok:true, changed:true, state:patched, revision:Number(change.revision) }, fullSnapshot:false };
  }).then(function(result){
    if (!result || result.skip) return;
    var res = result.response;
    if (!res || !res.ok){
      if (res && res._httpStatus === 401){ sessionExpired(); }
      return;
    }
    if (res.authenticated === false){ sessionExpired(); return; }
    if (!res.changed) return;
    return prefetchMedia(res.state).then(function(){
      // The person may have started typing while this was downloading.
      // If so, throw this copy away - we will fetch a fresh one later.
      if (hasUnsavedLocalWork()) return;
      _serverBase = deltaClone(res.state);
      rehydrateMediaFields(res.state);
      var keepUser = state.currentUser, keepView = state.view, keepParams = state.viewParams;
      state = res.state;
      state.currentUser = keepUser; state.view = keepView; state.viewParams = keepParams;
      _lastKnownRev = res.revision;
      cacheStateLocally();
      toast(result.fullSnapshot ? "Updated from another device." : "Changes synced from another device.");
      renderApp();
    });
  }).catch(function(){ /* transient network hiccup - next poll will retry */ })
    .then(function(){ _pollInFlight = false; });
}

function clearPrivateStateAfterAuthLoss(){
  // Retain only public school branding. The separate IndexedDB sync queue is
  // intentionally untouched so pending changes and their audit patches can
  // be recovered only after the same user authenticates again.
  if (saveTimer){ clearTimeout(saveTimer); saveTimer = null; }
  if (_retryTimer){ clearTimeout(_retryTimer); _retryTimer = null; }
  _pendingSave = false;
  _editedDuringFlight = false;
  _serverBase = null;
  var school = state && state.school || {};
  state = {
    school:{ name:String(school.name || ""), motto:String(school.motto || "") },
    publicInfo:{ demo:false },
    students:[], scores:[], users:[], subjects:[], classArms:[], sections:[],
    departments:[], sessions:[], terms:[], teacherAssignments:[],
    formTeacherAssignments:[], commentTemplates:[], signatures:[],
    affectiveDomains:[], psychomotorDomains:[], customFieldDefs:[],
    reportTemplates:[], auditLog:[], notifications:[],
    classSubjectStatus:{}, subjectProgress:{}, classApproval:{}, studentComments:{},
    domainScores:{}, attendance:{}, fees:[], parents:[],
    currentUser:null, view:"login", viewParams:{}, offlineMode:navigator.onLine === false
  };
  clearLocalSession();
  if (typeof mediaCacheClear === "function") mediaCacheClear();
}

function sessionExpired(){
  _authGeneration++;
  stopLiveSync();
  clearPrivateStateAfterAuthLoss();
  toast("Your session has expired - please sign in again. Saved offline changes remain protected for recovery after sign-in.", "warn");
  renderApp();
}

function scheduleSave(){
  if (_saveInFlight) _editedDuringFlight = true;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(function(){ saveTimer = null; persistNow(); }, 1500);
}

function scheduleRetry(){
  if (_retryTimer) return;
  _retryTimer = setTimeout(function(){
    _retryTimer = null;
    if (_pendingSave && !_saveInFlight && navigator.onLine !== false){ _pendingSave = false; persistNow(); }
  }, 8000);
}

function setSaveIndicator(text){
  var ind = document.getElementById("save-indicator");
  if (ind) ind.textContent = text;
}

function persistNow(){
  if (!state) return Promise.resolve();
  var saveAuthGeneration = _authGeneration;
  if (saveTimer){ clearTimeout(saveTimer); saveTimer = null; }
  if (_saveInFlight){ _pendingSave = true; _editedDuringFlight = true; return Promise.resolve(); }
  syncMediaFromState(state);
  var currentPayload;
  try{ currentPayload = JSON.parse(JSON.stringify(state)); }
  catch(e){ console.error("Could not serialize state for saving", e); return Promise.resolve(); }
  delete currentPayload.currentUser; delete currentPayload.view; delete currentPayload.viewParams;
  applyMediaMarkers(currentPayload);

  // Send only what THIS device changed since it last heard from the server.
  // (No baseline yet = first-ever setup of an empty school: send everything.)
  var currentPatch = null;
  if (_serverBase){
    currentPatch = deltaBuild(_serverBase, currentPayload);
  }

  _saveInFlight = true;
  _editedDuringFlight = false; // edits after this point are newer than the selected operation

  var queuedOperation = null;
  var sendPayload = currentPayload, sendPatch = currentPatch, sendRevision = _lastKnownRev, opId = null;
  var preparation;
  if (_serverBase && typeof ladybirdNextQueuedOperation === "function" && typeof ladybirdQueueOperation === "function"){
    preparation = ladybirdNextQueuedOperation().then(function(existing){
      if (existing){
        queuedOperation = existing;
        sendPayload = existing.snapshot;
        sendPatch = existing.payload;
        sendRevision = existing.baseRevision;
        opId = existing.opId;
        if (!sendPayload || !sendPatch){
          throw new Error("A saved offline operation is incomplete and has been retained for recovery.");
        }
        // Preserve edits made after the queued snapshot; they will be saved as a
        // separate delta only after this immutable operation is acknowledged.
        if (deltaBuild(sendPayload, currentPayload)) _editedDuringFlight = true;
        return true;
      }
      if (!currentPatch){
        _saveInFlight = false;
        if (!saveTimer) setSaveIndicator("All changes saved");
        return false;
      }
      return ladybirdQueueOperation({
        type:"school-state-patch",
        recordId:"school-state",
        payload:currentPatch,
        snapshot:currentPayload,
        baseRevision:_lastKnownRev
      }).then(function(created){
        queuedOperation = created;
        opId = created.opId;
        return true;
      });
    });
  } else {
    preparation = Promise.resolve(true);
  }

  return preparation.then(function(shouldSend){
    if (!shouldSend) return null;
    return apiSaveState(sendPayload, sendRevision, sendPatch, opId);
  }).then(function(result){
    if (!result || !result.ok || !result.replayed) return result;
    // A previous request may have committed while its response was lost.
    // The ledger intentionally stores a compact response, so fetch the
    // authoritative current school state before advancing the local baseline.
    return apiGetState(-1).then(function(fresh){
      if (!fresh || !fresh.ok || !fresh.state) throw new Error("The saved operation was replayed, but the latest school state could not be refreshed. It remains queued for safe retry.");
      result._replayState = fresh.state;
      result._replayRevision = fresh.revision;
      return result;
    });
  }).then(function(result){
    if (saveAuthGeneration !== _authGeneration){
      _saveInFlight = false;
      // A request may have committed just before logout/expiry. Acknowledge
      // its exact queued operation, but never restore private state from its response.
      if (result && result.ok && queuedOperation && typeof ladybirdUpdateQueuedOperation === "function"){
        ladybirdUpdateQueuedOperation(queuedOperation.opId, { status:"synced", syncedAt:Date.now(), lastError:null }).catch(function(){});
      }
      // A different user may have signed in and edited while the old request
      // was still in flight. Resume that user's pending save after releasing
      // the previous request lock; never apply the old response to their state.
      if (state && state.currentUser && _pendingSave){
        _pendingSave = false;
        persistNow();
      }
      return;
    }
    if (!result) return;
    _saveInFlight = false;
    if (!result.ok){
      if (result._httpStatus === 401){ sessionExpired(); return; }
      if (result._httpStatus === 403 || result._httpStatus === 422){
        if (queuedOperation && typeof ladybirdUpdateQueuedOperation === "function"){
          ladybirdUpdateQueuedOperation(queuedOperation.opId, { status:"failed", lastError:result.error || "Server rejected this change." }).catch(function(){});
        }
        toast(result.error || "You don't have permission to save that change.", "error");
        setSaveIndicator(result._httpStatus === 422 ? "Not saved - please correct and try again" : "Not saved - no permission");
        return;
      }
      if (queuedOperation && typeof ladybirdUpdateQueuedOperation === "function"){
        ladybirdUpdateQueuedOperation(queuedOperation.opId, { status:"retry", attempts:(queuedOperation.attempts||0)+1, lastError:result.error || "Temporary save failure." }).catch(function(){});
      }
      if (Date.now() - _lastSaveFailToastAt > 30000){
        _lastSaveFailToastAt = Date.now();
        toast("Could not save to the school server - your change is kept on this device for retry.", "error");
      }
      setSaveIndicator(queuedOperation ? "Saved on this device — waiting to sync" : "Not saved yet — keep this page open");
      _pendingSave = true;
      scheduleRetry();
      return;
    }

    // Acknowledge only after the server has confirmed the operation. If this
    // local acknowledgement fails, replay is still safe because the server
    // returns the stored response for this exact operation ID.
    if (queuedOperation && typeof ladybirdUpdateQueuedOperation === "function"){
      ladybirdUpdateQueuedOperation(queuedOperation.opId, { status:"synced", syncedAt:Date.now(), lastError:null })
        .catch(function(ackError){ console.error("Could not acknowledge local sync queue item; safe replay will recover it.", ackError); });
    }

    var newerLocalEdits = _editedDuringFlight || !!saveTimer;
    if (result.notice) toast(result.notice, "warn");
    if (result._replayState){
      // The server already committed this exact operation before the client
      // restarted/retried. Advance the baseline to the authoritative state,
      // then save any edits made after the queued snapshot as a new delta.
      _lastKnownRev = result._replayRevision;
      _serverBase = deltaClone(result._replayState);
      if (deltaBuild(_serverBase, currentPayload)) newerLocalEdits = true;
      result.revision = result._replayRevision;
      result.state = result._replayState;
      result.merged = true;
    }

    if (!result.merged){
      _lastKnownRev = result.revision;
      _serverBase = deltaClone(sendPayload);   // exactly the snapshot represented by the acknowledged operation
    } else if (newerLocalEdits){
      _pendingSave = true;
    } else if (userIsBusy()){
      // Person is typing/has a form open: don't replace the screen.
    } else {
      _lastKnownRev = result.revision;
      _serverBase = deltaClone(result.state);
      rehydrateMediaFields(result.state);
      var keepUser = state.currentUser, keepView = state.view, keepParams = state.viewParams;
      state = result.state;
      state.currentUser = keepUser; state.view = keepView; state.viewParams = keepParams;
      if (!result.notice) toast("Some changes made elsewhere while you were away have been merged in alongside yours.", "warn");
      renderApp();
    }
    cacheStateLocally();
    if (typeof ladybirdSaveOfflineSnapshot === "function"){
      var savedSnapshot = result.state || sendPayload;
      ladybirdSaveOfflineSnapshot(_lastKnownRev, deltaClone(savedSnapshot)).catch(function(err){ console.warn("Private offline snapshot was not updated.", err); });
    }
    if (_pendingSave){ _pendingSave = false; setSaveIndicator("Saving…"); persistNow(); }
    else {
      if (!saveTimer) setSaveIndicator("All changes saved");
      setTimeout(pollOnce, 400);
    }
  }).catch(function(err){
    _saveInFlight = false;
    if (saveAuthGeneration !== _authGeneration){
      // The old request finished after logout/expiry. Do not schedule retries
      // or surface its private error under the signed-out screen.
      if (state && state.currentUser && _pendingSave){ _pendingSave = false; persistNow(); }
      return;
    }
    console.error("Save failed", err);
    if (queuedOperation && typeof ladybirdUpdateQueuedOperation === "function"){
      ladybirdUpdateQueuedOperation(queuedOperation.opId, { status:"retry", attempts:(queuedOperation.attempts||0)+1, lastError:err.message || "Network or local storage failure." }).catch(function(){});
    }
    if (Date.now() - _lastSaveFailToastAt > 30000){
      _lastSaveFailToastAt = Date.now();
      toast("Could not save to the school server - your change is kept on this device for retry.", "error");
    }
    setSaveIndicator(queuedOperation ? "Saved on this device — waiting to sync" : "Not saved yet — keep this page open");
    _pendingSave = true;
    scheduleRetry();
  });
}

window.addEventListener("online", function(){
  if (_pendingSave) persistNow();
});

document.addEventListener("visibilitychange", function(){
  if (document.visibilityState === "hidden"){
    if (saveTimer) persistNow();                       // flush before the phone suspends the page
  } else if (state && state.currentUser){
    pollOnce();                                        // catch up the moment the app is reopened
  }
});

document.addEventListener("focusout", function(){
  setTimeout(function(){
    if (state && state.currentUser && !hasUnsavedLocalWork()) pollOnce();
  }, 1500);
}, true);

function resetToDemo(){
  if (state.students.some(function(s){ return !s.isDemo; })){
    alert("This school has real student records, so Reload Demo Data is disabled to protect them. Use Export Backup first if you really need to start over, then Wipe All Data.");
    return;
  }
  if (!window.confirm("This will erase everything for the WHOLE SCHOOL (all devices) and reload the built-in demo data. Continue?")) return;
  if (window.prompt("Type RELOAD to confirm:") !== "RELOAD"){ alert("Cancelled - no changes made."); return; }
  var keepUser = state.currentUser;
  state = seedState();
  state.currentUser = keepUser;
  persistNow();
  renderApp();
}

function wipeAllData(){
  if (!window.confirm("This will PERMANENTLY erase all school data for EVERYONE (students, scores, settings, everything, on every device). This cannot be undone. Continue?")) return;
  if (!window.confirm("Are you absolutely sure? This affects the live database used by the whole school.")) return;
  var confirmText = window.prompt("Type WIPE to confirm total data deletion:");
  if (confirmText !== "WIPE") { alert("Cancelled - no changes made."); return; }
  var keepUser = state.currentUser;
  state = seedState();
  state.students = []; state.scores = []; state.studentComments = {}; state.classApproval = {};
  state.classSubjectStatus = {}; state.subjectProgress = {}; state.auditLog = []; state.isDemoData = false;
  state.currentUser = keepUser;
  persistNow();
  renderApp();
}

function exportBackup(){
  var payload = Object.assign({}, state, { currentUser: null, view:"login" });
  var blob = new Blob([JSON.stringify(payload, null, 2)], { type:"application/json" });
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  var dateStr = new Date().toISOString().slice(0,10);
  var safeSchool = (state.school.name || "Ladybird").replace(/[^a-z0-9]+/gi,"-");
  a.href = url; a.download = safeSchool + "-Backup-" + dateStr + ".json";
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  addAudit(state, "Backup exported", "");
  scheduleSave();
}

function importBackupFromFile(file){
  var reader = new FileReader();
  reader.onload = function(){
    try{
      var data = JSON.parse(reader.result);
      if (!data || data.__app !== "ladybird-whole-school"){
        alert("This file doesn't look like a valid backup for this system.");
        return;
      }
      if (!window.confirm("Import this backup? This will REPLACE all data for the WHOLE SCHOOL (all devices) with the contents of this file.")) return;
      var keepUser = state.currentUser;
      data.currentUser = keepUser; data.view = state.view; data.viewParams = {};
      state = data;
      persistNow();
      renderApp();
      alert("Backup imported successfully.");
    }catch(e){
      alert("Could not read that file. Please make sure it's a valid exported backup .json file.");
      console.error(e);
    }
  };
  reader.readAsText(file);
}

/* ---------- generic lookup helpers ---------- */
function byId(arr, id){ for (var i=0;i<arr.length;i++){ if (arr[i].id===id) return arr[i]; } return null; }
function whereEq(arr, key, val){ return arr.filter(function(x){ return x[key]===val; }); }

function sectionName(id){ var s = byId(state.sections, id); return s ? s.name : ""; }
function classArmName(id){ var c = byId(state.classArms, id); return c ? c.name : ""; }
function departmentName(id){ if(!id) return ""; var d = byId(state.departments, id); return d ? d.name : ""; }
function subjectName(id){ var s = byId(state.subjects, id); return s ? s.name : ""; }
function userName(id){ var u = byId(state.users, id); return u ? u.name : ""; }
function termName(id){ var t = byId(state.terms, id); return t ? t.name : ""; }
function sessionName(id){ var s = byId(state.sessions, id); return s ? s.name : ""; }

function formatNaira(n){
  n = Number(n)||0;
  return "\u20A6" + n.toLocaleString("en-NG", {maximumFractionDigits:2});
}

function escapeHtml(str){
  if (str===undefined || str===null) return "";
  return String(str).replace(/[&<>"']/g, function(c){
    return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
  });
}

function el(id){ return document.getElementById(id); }
function qs(sel, root){ return (root||document).querySelector(sel); }
function qsa(sel, root){ return Array.prototype.slice.call((root||document).querySelectorAll(sel)); }

function toast(msg, kind){
  var host = el("toast-host");
  if (!host){
    host = document.createElement("div");
    host.id = "toast-host";
    host.style.cssText = "position:fixed;bottom:80px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:8px;align-items:center;";
    document.body.appendChild(host);
  }
  var t = document.createElement("div");
  t.textContent = msg;
  var bg = kind==="error" ? "linear-gradient(135deg,#C0304A,#8E1F33)" : (kind==="warn" ? "linear-gradient(135deg,#D19A2A,#A66A00)" : "linear-gradient(135deg,#12906A,#0A5F46)");
  t.style.cssText = "background:"+bg+";color:#fff;padding:12px 22px;border-radius:14px;font-size:13px;font-weight:700;letter-spacing:.01em;border:1px solid rgba(255,255,255,.2);box-shadow:0 1px 0 rgba(255,255,255,.28) inset,0 18px 38px -12px rgba(8,26,51,.55);opacity:0;transition:opacity .2s;max-width:88vw;text-align:center;";
  host.appendChild(t);
  requestAnimationFrame(function(){ t.style.opacity = "1"; });
  setTimeout(function(){ t.style.opacity="0"; setTimeout(function(){ t.remove(); }, 250); }, 2600);
}

function goto(view, params){
  if(state && state.currentUser && !_ladybirdBackReady) initLadybirdBackNavigation();
  state.view = view;
  state.viewParams = params || {};
  if(_ladybirdBackReady && window.history && window.history.pushState){
    var entry={view:view,params:JSON.parse(JSON.stringify(state.viewParams||{}))};
    _ladybirdNavStack.push(entry);
    try{window.history.pushState({ladybird:true,view:entry.view,params:entry.params},"");}catch(e){}
  }
  renderApp();
  if(window.scrollTo) window.scrollTo(0,0);
}
