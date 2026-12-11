# Vishnu Rajput Bot — Dashboard starter

This repository contains the Vishnu Rajput dashboard service. The Discord bot runs separately in `vishnu-rajput-bot` and receives settings through the authenticated internal API.

## Requirements
- Node.js 18.18 or newer
- A Discord application with a bot user
- A public HTTPS deployment URL for OAuth callback

## 1. Discord Developer Portal setup
Open your application (Client ID: `1576950460055691329`).

**OAuth2 → Redirects:** add the exact URL:
`https://YOUR-DOMAIN.example/auth/callback`

Copy the OAuth2 Client Secret into the host's private environment variables as `DISCORD_CLIENT_SECRET`.

**Bot → Privileged Gateway Intents:** enable **Server Members Intent**. Save changes.

Invite the bot to your server with the `bot` scope and permissions:
- View Channels
- Send Messages
- Embed Links

The bot must be present in a server before its dashboard modules can control that server.

## 2. Environment variables
Copy `.env.example` values into your hosting provider's Environment / Secrets settings. Set:
- `DISCORD_CLIENT_ID` = `1576950460055691329`
- `DISCORD_CLIENT_SECRET` = your OAuth2 client secret
- `DISCORD_REDIRECT_URI` = exact HTTPS callback URL above
- `BOT_SERVICE_URL` = the separate bot service base URL
- `BOT_SYNC_SECRET` = the same long random secret configured on the bot service
- `DATA_DIR` = persistent disk mount path (for Render, commonly `/var/data` when a disk is mounted)
- `SESSION_SECRET` = a long random secret
- `NODE_ENV` = `production`
- `PORT` is usually supplied by the host

Never put real tokens or secrets in GitHub, screenshots, or chat.

## Temporary password login (optional)
Set `TEMP_DASHBOARD_PASSWORD` to a unique password of at least 16 characters in the dashboard host environment. When this variable is set, the dashboard shows password login instead of Discord OAuth and lists every server where the bot is currently installed. The password is checked server-side, login attempts are throttled, and settings APIs remain session-protected. The password grants access to all bot-connected servers, so share it only with trusted administrators. Test DM and welcome-test actions that require a real signed-in Discord user remain unavailable in this mode. Remove/unset `TEMP_DASHBOARD_PASSWORD` to restore the existing Discord OAuth login; the OAuth implementation is retained.

## 3. Deploy
- Upload/push the project files to your GitHub repository.
- On your Node.js host, connect that repository.
- Build command: `npm install`
- Start command: `npm start`
- Set all environment variables before starting the service.

For a local test: `npm install`, copy `.env.example` to `.env`, fill the values, then `npm start`.

## 4. Dashboard use
1. Open your deployed dashboard URL.
2. Login with Discord.
3. Select a server where you have Manage Server permission.
4. Open Welcome, choose a text channel, edit the message, and save.
5. Use Send test message to verify channel permissions.

Message variables:
- `{user}` — mention of the new member
- `{server}` — server name
- `{count}` — current member count

## Important hosting note
The dashboard stores settings, file-backed sessions, and the OAuth cooldown state under `DATA_DIR`. On Render, attach a persistent disk to the dashboard service and set `DATA_DIR` to its exact mount path (for example `/var/data`). Without a persistent disk, settings and sessions can be lost on restart or redeploy. The bot service is separate and must have `DASHBOARD_SYNC_URL` and the same `BOT_SYNC_SECRET` configured.

## Current feature status
- Discord OAuth login: implemented (subject to Discord-side rate limits)
- Dashboard-to-bot authenticated settings sync: implemented
- Manageable server list: implemented
- Bot-present check: implemented
- Welcome settings and test message: implemented
- Automatic welcome on member join: implemented
- Feature availability depends on the current implementation in `app.js` and the bot event handlers; verify each module in a test server before production use.
