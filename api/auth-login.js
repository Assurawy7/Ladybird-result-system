// Vercel entry for /.netlify/functions/auth-login (rewritten in vercel.json). Logic lives in netlify/functions/auth-login.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/auth-login.js").handler);
