const app = require("../../index");

module.exports = (req, res) => {
  // Vercel rewrites /auth/* to /api/auth/*. Restore the Express route path
  // while preserving the query string (OAuth state, code, and error params).
  req.url = String(req.url || "/").replace(/^\/api\/auth(?=\/|\?|$)/, "/auth");
  return app(req, res);
};
