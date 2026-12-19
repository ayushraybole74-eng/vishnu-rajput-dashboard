const app = require("../index");

module.exports = (req, res) => {
  // Vercel rewrites all backend endpoints through this catch-all function.
  // Strip the internal /api function prefix so Express receives the original route.
  req.url = String(req.url || "/").replace(/^\/api(?=\/|$)/, "") || "/";
  return app(req, res);
};
