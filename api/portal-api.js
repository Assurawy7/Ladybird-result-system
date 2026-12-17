// Vercel entry for /.netlify/functions/portal-api (rewritten in vercel.json). Logic lives in netlify/functions/portal-api.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/portal-api.js").handler);
