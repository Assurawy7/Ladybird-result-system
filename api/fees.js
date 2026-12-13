// Vercel entry for /.netlify/functions/fees (rewritten in vercel.json). Logic lives in netlify/functions/fees.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/fees.js").handler);
