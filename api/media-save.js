// Vercel entry for /.netlify/functions/media-save (rewritten in vercel.json). Logic lives in netlify/functions/media-save.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/media-save.js").handler);
