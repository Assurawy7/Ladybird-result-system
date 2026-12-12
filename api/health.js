// Vercel entry for /.netlify/functions/health (rewritten in vercel.json). Logic lives in netlify/functions/health.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/health.js").handler);
