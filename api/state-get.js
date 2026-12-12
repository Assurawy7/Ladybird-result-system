// Vercel entry for /.netlify/functions/state-get (rewritten in vercel.json). Logic lives in netlify/functions/state-get.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/state-get.js").handler);
