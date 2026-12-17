// Vercel entry for /.netlify/functions/portal-auth (rewritten in vercel.json). Logic lives in netlify/functions/portal-auth.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/portal-auth.js").handler);
