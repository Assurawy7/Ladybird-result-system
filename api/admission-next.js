// Vercel entry for /.netlify/functions/admission-next (rewritten in vercel.json). Logic lives in netlify/functions/admission-next.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/admission-next.js").handler);
