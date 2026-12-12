// Vercel entry for /.netlify/functions/auth-logout (rewritten in vercel.json). Logic lives in netlify/functions/auth-logout.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/auth-logout.js").handler);
