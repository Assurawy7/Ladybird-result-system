/* In-memory store for the ATTENDANCE and PARENT PORTAL services, composed with the fees memory store
   (so parents can read invoices/receipts). As strict as the database: unique register per class/day, unique
   accounts, no duplicate alerts, append-only correction log, rollback on error. */
"use strict";
const { FeesError } = require("../../netlify/functions/_fees-service");
const { createMemoryStore } = require("./fees-memory-store");

const clone = (x) => JSON.parse(JSON.stringify(x));
const lower = (s) => String(s == null ? "" : s).toLowerCase();

function createPortalMemoryStore(refs, opts) {
  opts = opts || {};
  const clock = opts.now || (() => new Date());
  const iso = () => clock().toISOString();
  const fees = createMemoryStore(refs, opts);
  const feesT = fees.read((t) => t);
  let db = { registers: [], marks: [], corrections: [], accounts: [], links: [], sessions: [], resets: [], announcements: [], notifs: [] };

  const accountMatches = (a, ident) => lower(a.username) === ident || (a.email && lower(a.email) === ident) || (a.phone && a.phone === ident);
  const linkedActive = (accountId) => db.links.filter((l) => l.accountId === accountId && l.active);

  const own = {
    /* ---- school record (read-only) ---- */
    refs: async () => clone(refs),
    fullState: async () => clone(opts.fullState || {}),

    /* ---- attendance ---- */
    getRegister: async (classArmId, date) => clone(db.registers.find((r) => r.classArmId === classArmId && r.date === date) || null),
    insertRegister: async (r) => {
      if (db.registers.some((x) => x.classArmId === r.classArmId && x.date === r.date)) throw new FeesError(409, "A register already exists for that class and day. Reload and try again.", "DUP_REGISTER");
      const v = Object.assign({ takenAt: iso() }, clone(r)); db.registers.push(v); return clone(v);
    },
    listMarks: async (registerId) => clone(db.marks.filter((m) => m.registerId === registerId)),
    insertMark: async (m) => { if (db.marks.some((x) => x.registerId === m.registerId && x.studentId === m.studentId)) throw new FeesError(409, "duplicate mark", "DUP_MARK"); db.marks.push(clone(m)); },
    upsertMark: async (m) => { const e = db.marks.find((x) => x.registerId === m.registerId && x.studentId === m.studentId); if (e) Object.assign(e, clone(m)); else db.marks.push(clone(m)); },
    insertCorrection: async (c) => { db.corrections.push(Object.assign({ id: db.corrections.length + 1, correctedAt: iso() }, clone(c))); },
    listCorrections: async (registerId) => clone(db.corrections.filter((c) => c.registerId === registerId)),
    listRegisters: async (f) => clone(db.registers.filter((r) => r.classArmId === f.classArmId && r.date >= f.from && r.date <= f.to)),
    listRegistersForTerm: async (f) => clone(db.registers.filter((r) => r.classArmId === f.classArmId && r.sessionId === f.sessionId && r.termId === f.termId)),
    listMarksForRegisters: async (ids) => clone(db.marks.filter((m) => ids.indexOf(m.registerId) > -1)),
    linkedAccounts: async (studentId) => db.links.filter((l) => l.studentId === studentId && l.active && (db.accounts.find((a) => a.id === l.accountId) || {}).active).map((l) => l.accountId),
    insertPortalNotification: async (n) => {
      if (n.refId && db.notifs.some((x) => x.accountId === n.accountId && x.kind === n.kind && x.refId === n.refId)) return false;
      db.notifs.push(Object.assign({ createdAt: iso(), readAt: null, body: "" }, clone(n))); return true;
    },

    /* ---- parent accounts ---- */
    findAccount: async (ident) => clone(db.accounts.find((a) => accountMatches(a, lower(ident))) || null),
    getAccount: async (id) => clone(db.accounts.find((a) => a.id === id) || null),
    insertAccount: async (a) => {
      if (db.accounts.some((x) => lower(x.username) === lower(a.username) || (a.email && lower(x.email) === lower(a.email)) || (a.phone && x.phone === a.phone))) throw new FeesError(409, "A parent account with that username, phone or email already exists.", "DUP_ACCOUNT");
      const v = Object.assign({ active: true, createdAt: iso(), lastLoginAt: null }, clone(a)); db.accounts.push(v); return clone(v);
    },
    setAccountActive: async (id, active) => { db.accounts.find((a) => a.id === id).active = active; },
    listAccounts: async (type) => clone(db.accounts.filter((a) => a.accountType === type)),
    upsertLink: async (l) => {
      const e = db.links.find((x) => x.accountId === l.accountId && x.studentId === l.studentId);
      if (e) { e.active = l.active; if (!l.keepRelationship) e.relationship = l.relationship; e.verifiedBy = l.verifiedBy; }
      else db.links.push({ accountId: l.accountId, studentId: l.studentId, relationship: l.relationship, active: l.active, verifiedBy: l.verifiedBy });
    },
    listLinks: async (accountId) => clone(db.links.filter((l) => l.accountId === accountId)),
    insertSession: async (s) => { db.sessions.push(clone(s)); },
    findSession: async (hash) => clone(db.sessions.find((s) => s.tokenHash === hash) || null),
    deleteSession: async (hash) => { db.sessions = db.sessions.filter((s) => s.tokenHash !== hash); },
    deleteSessionsFor: async (accountId, exceptHash) => { db.sessions = db.sessions.filter((s) => s.accountId !== accountId || s.tokenHash === exceptHash); },
    touchLogin: async (id) => { db.accounts.find((a) => a.id === id).lastLoginAt = iso(); },
    setPassword: async (id, hash, mustChange) => { const a = db.accounts.find((x) => x.id === id); a.passwordHash = hash; a.mustChangePassword = !!mustChange; },
    insertResetCode: async (c) => { db.resets.push(Object.assign({ usedAt: null, createdAt: iso() }, clone(c))); },
    listResetCodes: async (accountId) => clone(db.resets.filter((c) => c.accountId === accountId).reverse().slice(0, 5)),
    markResetCodeUsed: async (id) => { db.resets.find((c) => c.id === id).usedAt = iso(); },

    /* ---- announcements & notifications ---- */
    insertAnnouncement: async (a) => { const v = Object.assign({ createdAt: iso() }, clone(a)); db.announcements.push(v); return clone(v); },
    listAnnouncementsFor: async (f) => clone(db.announcements.filter((a) => a.audience === "PARENTS" || (a.audience === "CLASS" && f.classArmIds.indexOf(a.classArmId) > -1)).reverse().slice(0, f.limit || 50)),
    notifyParents: async (n) => {
      let count = 0;
      for (const a of db.accounts.filter((x) => x.active && x.accountType === "PARENT")) {
        if (n.studentIds && !linkedActive(a.id).some((l) => n.studentIds.indexOf(l.studentId) > -1)) continue;
        if (await own.insertPortalNotification({ id: "ntf_" + (db.notifs.length + 1), accountId: a.id, kind: n.kind, title: n.title, body: n.body, refId: n.refId })) count++;
      }
      return count;
    },
    listPortalNotifications: async (accountId, limit) => clone(db.notifs.filter((x) => x.accountId === accountId).reverse().slice(0, limit || 50)),
    markNotificationsRead: async (accountId, ids) => { db.notifs.forEach((x) => { if (x.accountId === accountId && !x.readAt && ids.indexOf(x.id) > -1) x.readAt = iso(); }); },
  };
  const merged = Object.assign({}, feesT, own);   // `refs` from `own` wins: it carries current term + form-teacher assignments

  return {
    _db: db, _fees: fees,
    read: (fn) => fees.read(() => fn(merged)),
    tx: (fn) => fees.tx(async () => { const snap = clone(db); try { return await fn(merged); } catch (e) { db = snap; throw e; } }),
    snapshotOwn: () => clone(db),
    get own() { return db; },
  };
}

module.exports = { createPortalMemoryStore };
