const app = require("../index");

module.exports = (req, res) => {
  // API URLs already match Express. Only auth and health are rewritten through
  // the /api function namespace, so remove that internal prefix for those routes.
  const pathname = String(req.url || "/").split("?")[0];
  if (pathname.startsWith("/api/auth/") || pathname === "/api/health") {
    req.url = String(req.url).replace(/^\/api/, "");
  }
  return app(req, res);
};
