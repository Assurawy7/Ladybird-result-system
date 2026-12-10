/* ==========================================================================
   _patch.js - applies a "delta save" (see source/02b-delta.js in the browser)
   onto the FRESHEST copy of the school record, so one person's save can never
   overwrite what someone else changed in the meantime: only the fields the
   sender actually changed are touched, everything else stays exactly as it is
   in the database.

   The result is then passed through buildAuthorizedState() (_state.js) like any
   other save, so every role/permission rule still applies to each change.
   ========================================================================== */
"use strict";

const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype", "passwordHash"]);
const LOCAL_ONLY_ROOT = new Set(["currentUser", "view", "viewParams", "_rev", "_lastWriter"]);

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const jstr = (v) => JSON.stringify(v);

function bad(msg) { const e = new Error("Invalid save: " + msg); e.status = 400; return e; }

/* deep copy that drops keys a browser must never be able to set (password hashes, prototype tricks) */
function clean(v) {
  if (Array.isArray(v)) return v.map(clean);
  if (isObj(v)) {
    const out = {};
    for (const k of Object.keys(v)) { if (!BLOCKED_KEYS.has(k)) out[k] = clean(v[k]); }
    return out;
  }
  return v;
}

function applyNode(target, node, depth) {
  if (depth > 12) throw bad("too deeply nested");
  if (!isObj(node)) throw bad("malformed change");

  if (Object.prototype.hasOwnProperty.call(node, "=")) return clean(node["="]);

  if (Array.isArray(node["+"])) {                       // append-only lists
    const arr = Array.isArray(target) ? target.slice() : [];
    const known = new Set(arr.map(jstr));
    for (const e of node["+"]) { const s = jstr(e); if (!known.has(s)) { known.add(s); arr.push(clean(e)); } }
    return arr;
  }

  if (isObj(node.a)) {                                  // list of records with ids
    let arr = Array.isArray(target) ? target.slice() : [];
    const idx = {}; arr.forEach((r, i) => { if (r && r.id !== undefined) idx[r.id] = i; });
    for (const u of (node.a.u || [])) {
      if (!u || typeof u.id !== "string") throw bad("malformed record change");
      const at = idx[u.id];
      if (u.r !== undefined) {                          // a record this person created
        const rec = clean(u.r);
        if (at === undefined) { idx[u.id] = arr.length; arr.push(rec); } else arr[at] = rec;
      } else if (u.n !== undefined) {                   // field-level edit of an existing record
        if (at !== undefined) arr[at] = applyNode(arr[at], u.n, depth + 1);
        /* the record was deleted by someone else meanwhile: nothing to edit */
      } else throw bad("malformed record change");
    }
    const del = new Set((node.a.d || []).map(String));
    if (del.size) arr = arr.filter((r) => !(r && del.has(String(r.id))));
    return arr;
  }

  if (node.o !== undefined || node.x !== undefined) {   // object: some keys changed, some removed
    const obj = isObj(target) ? Object.assign({}, target) : {};
    for (const k of Object.keys(node.o || {})) {
      if (BLOCKED_KEYS.has(k)) continue;
      obj[k] = applyNode(obj[k], node.o[k], depth + 1);
    }
    for (const k of (node.x || [])) { if (!BLOCKED_KEYS.has(k)) delete obj[k]; }
    return obj;
  }
  throw bad("unknown change type");
}

/* serverState + patch -> new full state (the input is never modified) */
function applyPatch(serverState, patch) {
  if (!isObj(patch) || patch.v !== 1) throw bad("unsupported save format");
  const out = Object.assign({}, serverState);
  for (const k of Object.keys(patch.o || {})) {
    if (BLOCKED_KEYS.has(k) || LOCAL_ONLY_ROOT.has(k)) continue;
    out[k] = applyNode(out[k], patch.o[k], 1);
  }
  for (const k of (patch.x || [])) { if (!BLOCKED_KEYS.has(k) && !LOCAL_ONLY_ROOT.has(k)) delete out[k]; }
  return out;
}

module.exports = { applyPatch };
