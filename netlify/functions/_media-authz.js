/* ==========================================================================
   _media-authz.js   (UPGRADE, decision D3)
   Who may read / write / delete which stored picture. Previously the three
   media endpoints only checked "signed in", so any user could read, replace
   or delete any key (logo, signatures, every student's photo).

   Key families (everything else = admin-only):
     logo, stamp            read: any signed-in staff      write/delete: SUPER_ADMIN, ADMIN
     sig_<id>               read: any signed-in staff      write/delete: SUPER_ADMIN, ADMIN
     student_<id>           read: whole-school roles, PROPRIETOR, and a teacher assigned to
                                  that student's class (subject or form teacher)
                            write/delete: whole-school roles, or that class's FORM teacher
   ACCOUNTANT has no access to student photos. Parents/students never use these
   endpoints (they get their own endpoints later).
   ========================================================================== */
"use strict";

const { query } = require("./_db");

const KEY_RE = /^[A-Za-z0-9_-]{1,100}$/;
const IMG_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/]*={0,2}$/;
const WHOLE = ["SUPER_ADMIN", "ADMIN", "PRINCIPAL", "ACADEMIC_SUPERVISOR"];
const ADMINS = ["SUPER_ADMIN", "ADMIN"];

const validKey = (k) => typeof k === "string" && KEY_RE.test(k);
/* Images only. SVG / HTML / anything else is refused (an SVG data URL can carry script). */
const validImageDataUrl = (d) => typeof d === "string" && IMG_RE.test(d);

/* One tiny query: this student's class + is the user its form teacher / a subject teacher there? */
async function studentRelation(studentId, userId) {
  const res = await query(
    "SELECT st.x->>'classArmId' AS class_arm_id, " +
    "EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(ss.state->'formTeacherAssignments','[]'::jsonb)) a(x) " +
    "  WHERE a.x->>'teacherId' = $2 AND a.x->>'classArmId' = st.x->>'classArmId' AND COALESCE((a.x->>'active')::boolean, false)) AS is_form, " +
    "EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(ss.state->'teacherAssignments','[]'::jsonb)) b(x) " +
    "  WHERE b.x->>'teacherId' = $2 AND b.x->>'classArmId' = st.x->>'classArmId' AND COALESCE((b.x->>'active')::boolean, false)) AS is_subject " +
    "FROM school_state ss, jsonb_array_elements(COALESCE(ss.state->'students','[]'::jsonb)) st(x) " +
    "WHERE ss.id = 1 AND st.x->>'id' = $1 LIMIT 1",
    [studentId, userId]
  );
  return res.rows[0] || null;
}

/* A brand-new student's photo is uploaded a moment BEFORE the student record reaches the server
   (the client batches record saves). So when the student does not exist yet, an active Form Teacher
   may pre-upload. Existing students are never affected by this path. */
async function isFormTeacherAnywhere(userId) {
  const res = await query(
    "SELECT 1 AS ok FROM school_state ss, jsonb_array_elements(COALESCE(ss.state->'formTeacherAssignments','[]'::jsonb)) a(x) " +
    "WHERE ss.id = 1 AND a.x->>'teacherId' = $1 AND COALESCE((a.x->>'active')::boolean, false) LIMIT 1",
    [userId]
  );
  return res.rows.length > 0;
}

/** mode: "read" | "write". Returns true/false. Never throws for a normal denial. */
async function mediaAllowed(user, key, mode) {
  if (!user || !validKey(key)) return false;
  const role = user.role;
  if (key === "logo" || key === "stamp" || key.indexOf("sig_") === 0) {
    return mode === "read" ? true : ADMINS.indexOf(role) > -1;
  }
  if (key.indexOf("student_") === 0 && key.length > 8) {
    if (role === "ACCOUNTANT") return false;
    if (WHOLE.indexOf(role) > -1) return true;
    if (role === "PROPRIETOR") return mode === "read";
    const rel = await studentRelation(key.slice(8), user.id);
    if (!rel) return mode === "write" ? await isFormTeacherAnywhere(user.id) : false;
    return mode === "write" ? !!rel.is_form : !!(rel.is_form || rel.is_subject);
  }
  return ADMINS.indexOf(role) > -1;   // any other key name: administrators only
}

module.exports = { validKey, validImageDataUrl, mediaAllowed, studentRelation, isFormTeacherAnywhere, KEY_RE };
