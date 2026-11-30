# Vishnu Rajput Bot — Dashboard starter

This is the first working dashboard foundation: Discord OAuth login, server selection, and a Welcome module. It is deliberately honest about scope: the other sidebar modules are visual placeholders and are not functional yet.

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
- `DISCORD_BOT_TOKEN` = your bot token
- `SESSION_SECRET` = a long random secret
- `NODE_ENV` = `production`
- `PORT` is usually supplied by the host

Never put real tokens or secrets in GitHub, screenshots, or chat.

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
This starter stores settings in `data/settings.json`. On hosts with an ephemeral filesystem, settings can reset on redeploy/restart. Attach a persistent disk or replace this JSON store with a database before relying on it long-term. The default Express session store is also in-memory, so users may need to login again after a restart; use a persistent session store for production.

## Current feature status
- Discord OAuth login: implemented
- Manageable server list: implemented
- Bot-present check: implemented
- Welcome settings and test message: implemented
- Automatic welcome on member join: implemented
- Goodbye, moderation, AutoMod, logs, tickets, reaction roles, leveling, economy, giveaways, custom commands, analytics: not implemented yet
