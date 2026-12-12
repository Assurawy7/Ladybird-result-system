// Vercel entry for /.netlify/functions/ai-comments (rewritten in vercel.json). Logic lives in netlify/functions/ai-comments.js.
module.exports = require("../platform/vercel-adapter").wrap(require("../netlify/functions/ai-comments.js").handler);
