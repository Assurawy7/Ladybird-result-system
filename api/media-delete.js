// Vercel entry for /.netlify/functions/media-delete (rewritten in vercel.json). Logic lives in netlify/functions/media-delete.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/media-delete.js").handler);
