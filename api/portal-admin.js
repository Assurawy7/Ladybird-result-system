// Vercel entry for /.netlify/functions/portal-admin (rewritten in vercel.json). Logic lives in netlify/functions/portal-admin.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/portal-admin.js").handler);
