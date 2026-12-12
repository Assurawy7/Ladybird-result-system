// Vercel entry for /.netlify/functions/state-save (rewritten in vercel.json). Logic lives in netlify/functions/state-save.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/state-save.js").handler);
