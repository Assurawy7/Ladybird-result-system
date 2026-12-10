/* ==========================================================================
   02b - DELTA SAVES (the fix for "someone else's update erased mine")

   THE PROBLEM this replaces: every save used to send the WHOLE school record,
   and the server could not tell what this person had actually changed - so any
   record where this screen was slightly out of date (very common: live-sync
   pauses while someone types, a tab sits in the background, a phone sleeps)
   was treated as "their change" and overwrote whatever another person had
   saved a moment earlier.

   NOW: the browser remembers the last version of the school record it received
   from the server (_serverBase, photos as "@media" markers). On every save it
   sends ONLY the difference between that and what is on this screen - field by
   field - and the server applies exactly those changes on top of the freshest
   data (see netlify/functions/_patch.js). A save can no longer overwrite what
   somebody else changed, because it never mentions it.

   Patch format (compact JSON), one "node" per changed value:
     {"=": value}                       replace this value
     {"o": {key: node}, "x": [keys]}    object: change some keys / remove keys
     {"a": {"u": [...], "d": [ids]}}    list of records with an id:
                                          u = {id, r: newRecord} or {id, n: node}
                                          d = ids that were deleted
     {"+": [entries]}                   append-only lists (audit log, notifications)
   ========================================================================== */

var DELTA_LOCAL_KEYS = { currentUser:1, view:1, viewParams:1, _rev:1, _lastWriter:1 };   // never shared
var DELTA_APPEND_KEYS = { auditLog:1, notifications:1 };

function deltaIsObj(v){ return v !== null && typeof v === "object" && !Array.isArray(v); }

function deltaEq(a, b){
  if (a === b) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  var i, k;
  if (Array.isArray(a)){
    if (a.length !== b.length) return false;
    for (i = 0; i < a.length; i++){ if (!deltaEq(a[i], b[i])) return false; }
    return true;
  }
  var ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (i = 0; i < ka.length; i++){
    k = ka[i];
    if (!Object.prototype.hasOwnProperty.call(b, k) || !deltaEq(a[k], b[k])) return false;
  }
  return true;
}

/* an array of records that each have a string id, all ids different */
function deltaIsRecordList(a){
  if (!Array.isArray(a)) return false;
  var seen = {};
  for (var i = 0; i < a.length; i++){
    var r = a[i];
    if (!deltaIsObj(r) || typeof r.id !== "string" || seen[r.id]) return false;
    seen[r.id] = 1;
  }
  return true;
}

/* A value that did not exist in the baseline. Objects are described field by field,
   so if someone else created the same record meanwhile (e.g. two people writing the
   FIRST comment for one student), their fields are merged instead of replaced. */
function deltaNew(v){
  if (deltaIsObj(v) && Object.keys(v).length){
    var o = {};
    Object.keys(v).forEach(function(k){ o[k] = deltaNew(v[k]); });
    return { o: o };
  }
  return { "=": v };
}

function deltaNode(b, c){
  if (deltaEq(b, c)) return undefined;
  var k, n;
  if (deltaIsObj(b) && deltaIsObj(c)){
    var o = {}, x = [], hasO = false;
    Object.keys(c).forEach(function(key){
      if (!Object.prototype.hasOwnProperty.call(b, key)){ o[key] = deltaNew(c[key]); hasO = true; return; }
      var sub = deltaNode(b[key], c[key]);
      if (sub !== undefined){ o[key] = sub; hasO = true; }
    });
    Object.keys(b).forEach(function(key){ if (!Object.prototype.hasOwnProperty.call(c, key)) x.push(key); });
    var node = {};
    if (hasO) node.o = o;
    if (x.length) node.x = x;
    return (hasO || x.length) ? node : undefined;
  }
  if (Array.isArray(b) && Array.isArray(c) && (b.length || c.length) && deltaIsRecordList(b) && deltaIsRecordList(c)){
    var baseById = {}, inCur = {}, u = [], d = [];
    b.forEach(function(r){ baseById[r.id] = r; });
    c.forEach(function(r){
      inCur[r.id] = 1;
      var br = baseById[r.id];
      if (br === undefined){ u.push({ id: r.id, r: r }); return; }
      n = deltaNode(br, r);
      if (n !== undefined) u.push({ id: r.id, n: n });
    });
    b.forEach(function(r){ if (!inCur[r.id]) d.push(r.id); });
    if (!u.length && !d.length) return undefined;
    var a = {}; if (u.length) a.u = u; if (d.length) a.d = d;
    return { a: a };
  }
  return { "=": c };
}

/* Returns the patch describing what changed between base and cur, or null if nothing did.
   Both are plain JSON-able objects of the whole shared school record. */
function deltaBuild(base, cur){
  var o = {}, x = [], any = false;
  Object.keys(cur).forEach(function(key){
    if (DELTA_LOCAL_KEYS[key]) return;
    var hasBase = Object.prototype.hasOwnProperty.call(base, key);
    if (DELTA_APPEND_KEYS[key] && Array.isArray(cur[key]) && (!hasBase || Array.isArray(base[key]))){
      var known = {};
      (hasBase ? base[key] : []).forEach(function(e){ known[JSON.stringify(e)] = 1; });
      var fresh = cur[key].filter(function(e){ return !known[JSON.stringify(e)]; });
      if (fresh.length){ o[key] = { "+": fresh }; any = true; }
      return;
    }
    if (!hasBase){ o[key] = deltaNew(cur[key]); any = true; return; }
    var n = deltaNode(base[key], cur[key]);
    if (n !== undefined){ o[key] = n; any = true; }
  });
  Object.keys(base).forEach(function(key){
    if (DELTA_LOCAL_KEYS[key]) return;
    if (!Object.prototype.hasOwnProperty.call(cur, key)){ x.push(key); any = true; }
  });
  if (!any) return null;
  var patch = { v: 1 };
  if (Object.keys(o).length) patch.o = o;
  if (x.length) patch.x = x;
  return patch;
}
