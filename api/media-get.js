// Vercel entry for /.netlify/functions/media-get (rewritten in vercel.json). Logic lives in netlify/functions/media-get.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/media-get.js").handler);
