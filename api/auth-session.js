// Vercel entry for /.netlify/functions/auth-session (rewritten in vercel.json). Logic lives in netlify/functions/auth-session.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/auth-session.js").handler);
