# Vercel migration (frontend-first)

This branch intentionally deploys only the browser UI from `public/`.

- `public/index.html`, `public/app.js`, and `public/style.css` are copied from the current dashboard.
- Vercel rewrites `/api/*`, `/auth/*`, and `/health` to the existing Railway dashboard service.
- The Railway dashboard remains the API/session/settings backend, so its persistent data and bot sync are unchanged.
- Do not turn off the Railway dashboard while this deployment uses it as the backend.

## OAuth cutover

Before Discord login can be tested on the Vercel domain:
1. Add `https://<production-vercel-domain>/auth/callback` to Discord Developer Portal > OAuth2 > Redirects.
2. Update the Railway dashboard's `DISCORD_REDIRECT_URI` to that exact URL.
3. Keep the same Discord client ID/secret and session secret on Railway.

A full backend migration requires replacing file-backed settings and sessions with persistent external storage and validating all modules. This branch does not claim to complete that migration.
