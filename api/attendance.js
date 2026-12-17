// Vercel entry for /.netlify/functions/attendance (rewritten in vercel.json). Logic lives in netlify/functions/attendance.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/attendance.js").handler);
