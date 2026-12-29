require("dotenv").config();

const express = require("express");
const session = require("express-session");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { PermissionsBitField } = require("discord.js");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const LEGACY_DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DATA_DIR = process.env.PERSISTENT_DATA_DIR || LEGACY_DATA_DIR;
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
const OAUTH_COOLDOWN_FILE = path.join(DATA_DIR, "oauth-rate-limit.json");
const DISCORD_API = "https://discord.com/api/v10";
const OAUTH_REDIRECT = process.env.DISCORD_REDIRECT_URI;
const pool = process.env.DATABASE_URL ? new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 2,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
  ssl: { rejectUnauthorized: false }
}) : null;
if (process.env.VERCEL && !pool) throw new Error("DATABASE_URL is required for Vercel deployments.");
const guildListCache = new Map();
const GUILD_CACHE_TTL_MS = 5 * 60 * 1000;
let oauthRateLimitUntil = 0;
const oauthCodeRequests = new Map();

for (const key of ["DISCORD_CLIENT_ID", "DISCORD_CLIENT_SECRET", "DISCORD_REDIRECT_URI", "SESSION_SECRET"]) {
  if (!process.env[key]) throw new Error("Missing required environment variable: " + key);
}

if (!pool) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(SETTINGS_FILE)) fs.writeFileSync(SETTINGS_FILE, "{}");
  try { oauthRateLimitUntil = Math.max(0, Number(JSON.parse(fs.readFileSync(OAUTH_COOLDOWN_FILE, "utf8")).until) || 0); } catch {}
}

async function getOAuthCooldownUntil() {
  if (!pool) return oauthRateLimitUntil;
  const result = await pool.query("SELECT state_value->>'until' AS until FROM dashboard_runtime_state WHERE state_key = $1", ["oauth_rate_limit"]);
  oauthRateLimitUntil = Math.max(0, Number(result.rows[0]?.until) || 0);
  return oauthRateLimitUntil;
}
async function persistOAuthCooldown(until) {
  oauthRateLimitUntil = until;
  if (pool) {
    await pool.query(
      "INSERT INTO dashboard_runtime_state (state_key, state_value, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (state_key) DO UPDATE SET state_value = EXCLUDED.state_value, updated_at = NOW()",
      ["oauth_rate_limit", JSON.stringify({ until })]
    );
    return;
  }
  const temp = OAUTH_COOLDOWN_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify({ until }));
  fs.renameSync(temp, OAUTH_COOLDOWN_FILE);
}

async function readSettings() {
  if (pool) {
    const result = await pool.query("SELECT guild_id, settings FROM guild_settings");
    return Object.fromEntries(result.rows.map(row => [row.guild_id, row.settings]));
  }
  try { return JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8")); }
  catch (error) { console.error("Settings read error:", error); return {}; }
}
function defaultGuildSettings() {
  return {
    welcomeEnabled: false,
    welcomeChannelId: "",
    welcomeMessage: "Welcome {user} to **{server}**! You are member #{count}.",
    welcomeEmbed: true,
    automodEnabled: false,
    automodInvites: false,
    automodLinks: false,
    automodSpam: false,
    automodMentions: false, automodCaps: false, automodRepeat: false, automodWords: [], automodRules: {}, joinRoleIds: [], joinWaitScreening: true, joinDelayEnabled: false, joinDelaySeconds: 10,
    goodbyeEnabled: false, goodbyeChannelId: "", goodbyeMessage: "Goodbye {user}. We hope to see you again!", goodbyeEmbed: true, goodbyeImageConfig: {},
    dmWelcomeEnabled: false, dmWelcomeMessage: "Welcome to {server}, {user}!", dmWelcomeEmbed: true, dmWelcomeEmbedConfig: {},
    logsEnabled: false, logsChannelId: "", logsEmbedColor: "#5865F2", logsEventChannels: {}, logsEvents: { serverUpdate:true,roleCreate:true,roleDelete:true,roleUpdate:true,memberRoleUpdate:true,channelCreate:true,channelDelete:true,channelUpdate:true,voiceJoin:true,voiceLeave:true,voiceMove:true,voiceMute:true,voiceDeafen:true,voiceSelfMute:true,voiceSelfDeafen:true,voiceVideo:true,voiceStream:true,memberKick:true,memberBan:true,memberUnban:true,memberTimeout:true,memberJoin:true,memberLeave:true,memberUpdate:true,memberNickname:true,memberAvatar:true,memberBoost:true,memberUnboost:true,messageDelete:true,messageUpdate:true,messageBulkDelete:true,messagePin:true },
    kickEnabled: false, kickChannelUrl: "", kickDestinationId: "", kickMessage: "📢 {channel} is live on Kick! {url}",
    autorolesEnabled: true, autoroleIds: [], leveling: {enabled:false,template:"aurora",textColor:"#ffffff",xpColor:"#7c8cff",xpBgColor:"#29334a",bgColor:"#182238",font:"Arial",xpRate:1,cooldown:60,message:"🎉 Congratulations {user}! You reached Level {level}!",channelId:"",roleRewards:[],stackRoles:true}, levelingMembers: {}
  };
}
async function getGuildSettings(guildId) {
  if (pool) {
    const result = await pool.query("SELECT settings FROM guild_settings WHERE guild_id = $1", [String(guildId)]);
    return result.rows[0]?.settings || defaultGuildSettings();
  }
  const all = await readSettings();
  return all[guildId] || defaultGuildSettings();
}
async function saveGuildSettings(guildId, settings) {
  if (pool) {
    await pool.query(
      "INSERT INTO guild_settings (guild_id, settings, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (guild_id) DO UPDATE SET settings = EXCLUDED.settings, updated_at = NOW()",
      [String(guildId), JSON.stringify(settings)]
    );
    return;
  }
  const all = await readSettings();
  all[guildId] = settings;
  const temp = SETTINGS_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(all, null, 2));
  fs.renameSync(temp, SETTINGS_FILE);
}
function safeEqual(a, b) {
  const aa = Buffer.from(String(a || ""));
  const bb = Buffer.from(String(b || ""));
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}
function retryDelaySeconds(response, body = {}) {
  const raw = response.headers.get("retry-after")
    || response.headers.get("x-ratelimit-reset-after")
    || body.retry_after
    || body.retryAfter
    || null;
  if (raw !== null) {
    const numeric = Number(raw);
    if (Number.isFinite(numeric) && numeric > 0) return Math.ceil(numeric);
    const dateDelay = Math.ceil((Date.parse(raw) - Date.now()) / 1000);
    if (Number.isFinite(dateDelay) && dateDelay > 0) return dateDelay;
  }
  // Cloudflare sometimes returns an HTML 429 without Discord rate-limit headers.
  // Use a conservative local cooldown rather than immediately retrying the exchange.
  return 60;
}
function requireBotSecret(req, res, next) {
  const secret = process.env.BOT_SYNC_SECRET;
  if (!secret || !safeEqual(req.get("x-bot-sync-secret"), secret)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}
function requireLogin(req, res, next) {
  if (!req.session.user || !req.session.accessToken) {
    return res.status(401).json({ error: "Please login with Discord first." });
  }
  next();
}
function canManageGuild(guild) {
  const perms = BigInt(guild.permissions || "0");
  return (perms & PermissionsBitField.Flags.ManageGuild) !== 0n ||
    (perms & PermissionsBitField.Flags.Administrator) !== 0n;
}
async function discordFetch(url, token) {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(12000) });
  if (response.status === 429) {
    const details = await response.json().catch(() => ({}));
    const headerDelay = Number(response.headers.get("retry-after") || 0);
    const bodyDelay = Number(details.retry_after || 0);
    const waitSeconds = Math.max(1, Math.ceil(Math.max(headerDelay, bodyDelay)));
    const error = new Error(`Discord is temporarily rate-limiting this request. Please wait ${waitSeconds} seconds, then try again.`);
    error.status = 429;
    error.retryAfterSeconds = waitSeconds;
    console.warn("Discord API rate limit:", { route: new URL(url).pathname, retryAfterSeconds: waitSeconds });
    throw error;
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      console.error("Discord invalid API response:", {
        status: response.status,
        route: new URL(url).pathname,
        cloudflareRay: response.headers.get("cf-ray") || null,
        responseDate: response.headers.get("date") || null
      });
    }
    throw new Error(`Discord API returned ${response.status}`);
  }
  return response.json();
}
async function getUserGuilds(userId, token) {
  const cached = guildListCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached.promise;
  const promise = discordFetch(`${DISCORD_API}/users/@me/guilds`, token);
  // Keep 429 failures cached for the provider's full cooldown. Otherwise every
  // page render/request retries the same blocked endpoint and extends the pain.
  guildListCache.set(userId, { promise, expiresAt: Date.now() + GUILD_CACHE_TTL_MS });
  try {
    return await promise;
  } catch (error) {
    if (error.status === 429 && error.retryAfterSeconds) {
      guildListCache.set(userId, { promise: Promise.reject(error), expiresAt: Date.now() + error.retryAfterSeconds * 1000 });
      // Mark the cached rejection as handled; callers still receive the same error.
      guildListCache.get(userId).promise.catch(() => {});
    } else {
      guildListCache.delete(userId);
    }
    throw error;
  }
}
function botConfig() {
  const base = (process.env.BOT_SERVICE_URL || "").replace(/\/+$/, "");
  const secret = process.env.BOT_SYNC_SECRET;
  if (!base || !secret) return null;
  return { base, secret };
}
async function botRequest(config, route, options = {}) {
  const response = await fetch(config.base + route, {
    ...options,
    signal: options.signal || AbortSignal.timeout(15000),
    headers: {
      "Content-Type": "application/json",
      "x-bot-sync-secret": config.secret,
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Bot service returned ${response.status}`);
  return data;
}

app.set("trust proxy", 1);
app.use(express.json({ limit: "10mb" }));
app.use(session({
  name: "vr.dashboard.sid",
  secret: process.env.SESSION_SECRET,
  store: pool ? new (require("connect-pg-simple")(session))({ pool, tableName: "dashboard_sessions", createTableIfMissing: false, ttl: 7 * 24 * 60 * 60 }) : new (require("session-file-store")(session))({ path: path.join(DATA_DIR, "sessions"), ttl: 7 * 24 * 60 * 60, retries: 0 }),
  resave: false,
  rolling: true,
  saveUninitialized: false,
  proxy: true,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    // Render terminates HTTPS at its proxy. "auto" follows the forwarded
    // protocol and avoids issuing a cookie the browser will reject.
    secure: "auto",
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));
// Serve only the two browser assets the dashboard needs. Do not expose
// the repository root (index.js, package.json, README, data/, or config files).
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.get("/app.js", (req, res) => {
  res.type("application/javascript").sendFile(path.join(__dirname, "app.js"));
});
app.get("/style.css", (req, res) => {
  res.type("text/css").sendFile(path.join(__dirname, "style.css"));
});

app.get("/internal/settings", requireBotSecret, async (req, res) => {
  res.json(await readSettings());
});
app.post("/internal/leveling/xp",requireBotSecret,async(req,res)=>{try{const guildId=String(req.body?.guildId||""),userId=String(req.body?.userId||"");if(!/^\d{17,20}$/.test(guildId)||!/^\d{17,20}$/.test(userId))return res.status(400).json({error:"Invalid IDs."});const g=await getGuildSettings(guildId);g.levelingMembers=g.levelingMembers||{};const old=g.levelingMembers[userId]||{};g.levelingMembers[userId]={...old,xp:Math.max(0,Number(req.body.xp)||0),level:Math.max(0,Number(req.body.level)||0),totalXp:Math.max(0,Number(req.body.totalXp??old.totalXp)||0),chatXp:Math.max(0,Number(req.body.chatXp??old.chatXp)||0),voiceXp:Math.max(0,Number(req.body.voiceXp??old.voiceXp)||0)};await saveGuildSettings(guildId,g);res.json({ok:true});}catch(error){console.error("Leveling XP persistence failed:",error);res.status(500).json({error:"Could not save leveling progress."});}});

app.get("/auth/discord", async (req, res, next) => {
  try {
    // Avoid creating one-time OAuth codes while this service is in a known provider cooldown.
    if (await getOAuthCooldownUntil() > Date.now()) {
      const waitSeconds = Math.ceil((oauthRateLimitUntil - Date.now()) / 1000);
      res.set("Retry-After", String(waitSeconds));
      return res.status(429).send("Discord has temporarily rate-limited dashboard login. Please wait " + waitSeconds + " seconds before starting login again.");
    }
    const state = crypto.randomBytes(24).toString("hex");
    req.session.oauthState = state;
    // Persist state before leaving the dashboard for Discord. This is
    // important on mobile browsers and when the callback arrives quickly.
    await new Promise((resolve, reject) => req.session.save(err => err ? reject(err) : resolve()));
    const params = new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      redirect_uri: OAUTH_REDIRECT,
      response_type: "code",
      scope: "identify guilds",
      state
    });
    res.redirect(`https://discord.com/oauth2/authorize?${params.toString()}`);
  } catch (error) {
    next(error);
  }
});

app.get("/auth/invite", requireLogin, async (req, res) => {
  try {
    const guildId = String(req.query.guild_id || "");
    if (!/^\d{17,20}$/.test(guildId)) return res.status(400).send("Invalid server ID.");
    const userGuilds = await getUserGuilds(req.session.user.id, req.session.accessToken);
    const guild = userGuilds.find(item => item.id === guildId);
    if (!guild || !canManageGuild(guild)) return res.status(403).send("Manage Server permission is required to add the bot.");
    const params = new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      scope: "bot applications.commands",
      permissions: "0",
      guild_id: guildId,
      disable_guild_select: "true"
    });
    res.redirect(`https://discord.com/oauth2/authorize?${params.toString()}`);
  } catch (error) {
    if (error.status === 429) {
      if (error.retryAfterSeconds) res.set("Retry-After", String(error.retryAfterSeconds));
      return res.status(429).send(error.message);
    }
    console.error("Bot invite permission check failed:", error);
    return res.status(502).send("Could not verify your server permissions. Please try again later.");
  }
});

app.get("/auth/callback", async (req, res) => {
  try {
    const { code, state } = req.query;
    if (!code || !state || !safeEqual(state, req.session.oauthState)) {
      // A browser refresh can replay the callback after the one-time state
      // has already been consumed. If login completed, return to the app.
      if (req.session.user && req.session.accessToken) return res.redirect("/");
      return res.status(400).send("Login expired or browser session changed. Please return to the dashboard and start Discord login again.");
    }
    delete req.session.oauthState;
    const codeKey = String(code);
    if (oauthCodeRequests.has(codeKey)) {
      return res.status(409).send("This Discord login callback is already being processed. Please wait for it to finish.");
    }
    if (await getOAuthCooldownUntil() > Date.now()) {
      const waitSeconds = Math.ceil((oauthRateLimitUntil - Date.now()) / 1000);
      res.set("Retry-After", String(waitSeconds));
      return res.status(429).send(`Discord has temporarily rate-limited dashboard login. Please wait ${waitSeconds} seconds before starting a new login.`);
    }
    oauthCodeRequests.set(codeKey, true);
    let tokenResponse;
    try {
      tokenResponse = await fetch(`${DISCORD_API}/oauth2/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: process.env.DISCORD_CLIENT_ID,
          client_secret: process.env.DISCORD_CLIENT_SECRET,
          grant_type: "authorization_code",
          code: codeKey,
          redirect_uri: OAUTH_REDIRECT
        }),
        signal: AbortSignal.timeout(15000)
      });
    } finally {
      oauthCodeRequests.delete(codeKey);
    }
    const tokenBody = await tokenResponse.text();
    let tokenData = {};
    try { tokenData = tokenBody ? JSON.parse(tokenBody) : {}; }
    catch { tokenData = { message: tokenBody.slice(0, 160) }; }
    if (!tokenResponse.ok) {
      const retryAfter = tokenResponse.status === 429
        ? retryDelaySeconds(tokenResponse, tokenData)
        : tokenResponse.headers.get("retry-after")
          || tokenResponse.headers.get("x-ratelimit-reset-after")
          || null;
      console.error("Discord OAuth token exchange rejected:", {
        status: tokenResponse.status,
        error: tokenData.error || "unknown_error",
        description: tokenData.error_description || "No error description returned",
        message: String(tokenData.message || "").slice(0, 160) || null,
        retryAfter,
        rateLimitGlobal: tokenResponse.headers.get("x-ratelimit-global") || null,
        rateLimitScope: tokenResponse.headers.get("x-ratelimit-scope") || null,
        rateLimitBucket: tokenResponse.headers.get("x-ratelimit-bucket") || null,
        rateLimitRemaining: tokenResponse.headers.get("x-ratelimit-remaining") || null,
        rateLimitResetAfter: tokenResponse.headers.get("x-ratelimit-reset-after") || null,
        cloudflareRay: tokenResponse.headers.get("cf-ray") || null,
        cloudflareMitigated: tokenResponse.headers.get("cf-mitigated") || null,
        responseServer: tokenResponse.headers.get("server") || null,
        responseContentType: tokenResponse.headers.get("content-type") || null,
        responseDate: tokenResponse.headers.get("date") || null
      });
      const oauthError = new Error(`OAuth token exchange failed (${tokenData.error || tokenResponse.status})`);
      oauthError.status = tokenResponse.status;
      oauthError.retryAfter = retryAfter;
      if (tokenResponse.status === 429) {
        const seconds = retryDelaySeconds(tokenResponse, tokenData);
        oauthRateLimitUntil = Date.now() + seconds * 1000;
        try { await persistOAuthCooldown(oauthRateLimitUntil); } catch (persistError) { console.error("Could not persist OAuth cooldown:", persistError.message); }
        // Avoid immediately retrying the same user's guild list after a token
        // exchange rate limit; the provider cooldown applies to this service.
        guildListCache.clear();
      }
      throw oauthError;
    }
    const user = await discordFetch(`${DISCORD_API}/users/@me`, tokenData.access_token);
    req.session.user = {
      id: user.id,
      username: user.global_name || user.username,
      avatar: user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128` : null
    };
    req.session.accessToken = tokenData.access_token;
    guildListCache.delete(user.id);
    // Persist the OAuth session before redirecting; this avoids a race where
    // mobile browsers return to the dashboard before the session is stored.
    await new Promise((resolve, reject) => req.session.save(err => err ? reject(err) : resolve()));
    res.redirect("/");
  } catch (error) {
    console.error("OAuth callback error:", error);
    if (error.status === 429) {
      if (error.retryAfter) res.set("Retry-After", String(error.retryAfter));
      return res.status(429).send("Discord is temporarily rate-limiting login requests. Please wait before trying Discord login again.");
    }
    res.status(500).send("Discord login failed. Check OAuth settings and redirect URL.");
  }
});

app.post("/auth/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});
app.get("/api/me", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ user: req.session.user || null });
});

app.get("/api/guilds", requireLogin, async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    // Load the user's Discord servers independently from the bot service.
    // A temporary bot/API outage must not hide the server picker after login.
    const userGuilds = await getUserGuilds(req.session.user.id, req.session.accessToken);
    let botMap = new Map();
    let botServiceAvailable = false;
    try {
      const config = botConfig();
      if (config) {
        const botData = await botRequest(config, "/internal/guilds");
        botMap = new Set((Array.isArray(botData.guilds) ? botData.guilds : []).map(g => String(g.id || "")));
        botServiceAvailable = true;
      } else {
        console.warn("Bot service is not configured; returning Discord server list without bot status.");
      }
    } catch (botError) {
      console.error("Bot guild lookup unavailable:", botError.message);
    }
    // Return every server granted by Discord OAuth so the picker is never
    // blank just because a member lacks Manage Server permission.
    res.json(await Promise.all(userGuilds.map(async g => {
      const canManage = canManageGuild(g);
      return {
        id: g.id,
        name: g.name,
        icon: g.icon,
        canManage,
        botPresent: botMap.has(String(g.id)),
        botServiceAvailable,
        settings: canManage ? await getGuildSettings(g.id) : null
      };
    })));
  } catch (error) {
    console.error("Guild list error:", error);
    const message = /rate-limit/i.test(error.message)
      ? error.message
      : "Could not load your Discord servers. Please log out and login again.";
    if (error.status === 429 && error.retryAfterSeconds) {
      res.set("Retry-After", String(error.retryAfterSeconds));
      return res.status(429).json({ error: message, retryAfter: error.retryAfterSeconds });
    }
    res.status(502).json({ error: message });
  }
});

async function checkGuildAccess(req, res, next) {
  try {
    const config = botConfig();
    if (!config) return res.status(503).json({ error: "Bot connection is not configured yet." });
    const userGuilds = await getUserGuilds(req.session.user.id, req.session.accessToken);
    const userGuild = userGuilds.find(g => g.id === req.params.guildId);
    if (!userGuild || !canManageGuild(userGuild)) {
      return res.status(403).json({ error: "Manage Server permission is required." });
    }
    await botRequest(config, `/internal/guilds/${encodeURIComponent(req.params.guildId)}`);
    req.botConfig = config;
    next();
  } catch (error) {
    const status = /not in this server/i.test(error.message) ? 400 : 502;
    res.status(status).json({ error: error.message || "Could not verify server access." });
  }
}

app.get("/api/guilds/:guildId/channels", requireLogin, checkGuildAccess, async (req, res) => {
  try {
    const payload = await botRequest(req.botConfig, `/internal/guilds/${encodeURIComponent(req.params.guildId)}/channels`, { signal: AbortSignal.timeout(20000) });
    const list = Array.isArray(payload) ? payload : Array.isArray(payload?.channels) ? payload.channels : Array.isArray(payload?.data) ? payload.data : Array.isArray(payload?.data?.channels) ? payload.data.channels : [];
    const channels = list.filter(ch => ch && ch.id != null && typeof ch.name === "string").map(ch => ({ id: String(ch.id), name: ch.name, type: ch.type }));
    const diagnostic = payload && payload.diagnostic ? payload.diagnostic : null;
    console.log("Dashboard channel proxy:", req.params.guildId, channels.length, "channels", diagnostic || "");
    res.set("Cache-Control", "no-store, no-cache, must-revalidate");
    res.json({ channels, diagnostic });
  } catch (error) {
    res.status(502).json({ error: error.message || "Could not load channels." });
  }
});

app.get("/api/guilds/:guildId/roles", requireLogin, checkGuildAccess, async (req,res)=>{try{const data=await botRequest(req.botConfig,`/internal/guilds/${encodeURIComponent(req.params.guildId)}/roles`);res.json(data.roles||[]);}catch(error){res.status(502).json({error:error.message||"Could not load roles."});}});

app.get("/api/guilds/:guildId/settings", requireLogin, checkGuildAccess, async (req, res) => {
  res.json(await getGuildSettings(req.params.guildId));
});

app.get("/api/youtube/search", requireLogin, async (req,res)=>{
  const query=String(req.query.q||"").trim().slice(0,100);
  if(query.length<2)return res.status(400).json({error:"Enter at least 2 characters to search."});
  try{
   const searchUrl="https://www.youtube.com/results?"+new URLSearchParams({search_query:query,sp:"EgIQAg%3D%3D"}).toString();
   const response=await fetch(searchUrl,{headers:{"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36","Accept-Language":"en-US,en;q=0.9"},signal:AbortSignal.timeout(30000)});
   if(!response.ok)throw new Error("YouTube search is temporarily unavailable.");
   const source=await response.text();
   const channels=[];const seen=new Set();const marker='"channelRenderer":';
   let offset=0;
   while(channels.length<10){
    const at=source.indexOf(marker,offset);if(at<0)break;offset=at+marker.length;
    const start=source.indexOf("{",at+marker.length);if(start<0)break;
    let depth=0,inString=false,escaped=false,end=-1;
    for(let i=start;i<source.length;i++){
     const ch=source[i];
     if(inString){if(escaped)escaped=false;else if(ch==="\\\\")escaped=true;else if(ch==='"')inString=false;continue;}
     if(ch==='"'){inString=true;continue;}
     if(ch==="{")depth++;else if(ch==="}"&&--depth===0){end=i+1;break;}
    }
    if(end<0)break;
    try{
     const item=JSON.parse(source.slice(start,end));
     const id=item.channelId||item.navigationEndpoint?.browseEndpoint?.browseId;
     const name=item.title?.simpleText||item.title?.runs?.map(x=>x.text).join("")||"";
     if(!id||!id.startsWith("UC")||!name||seen.has(id))continue;
     seen.add(id);
     const thumbs=item.thumbnail?.thumbnails||[];
     const thumbnail=thumbs.length?thumbs[thumbs.length-1].url:"";
     const custom=item.navigationEndpoint?.browseEndpoint?.canonicalBaseUrl;
     channels.push({id,name,url:"https://www.youtube.com/channel/"+id,customUrl:custom||"",thumbnail});
    }catch{}
   }
   res.set("Cache-Control","no-store");res.json({channels});
  }catch(error){console.error("YouTube channel search error:",error.message);res.status(502).json({error:error.message||"Could not search YouTube channels."});}
 });
app.put("/api/guilds/:guildId/settings", requireLogin, checkGuildAccess, async (req, res) => {
  const body = req.body || {};
  const previous = await getGuildSettings(req.params.guildId);
  let resolvedYoutubeChannelId = (String(body.youtubeChannelUrl || "").match(/youtube\.com\/channel\/(UC[\w-]{20,})/) || [])[1] || String(body.youtubeChannelUrl || "").trim().match(/^UC[\w-]{20,}$/)?.[0] || "";
  if (Object.prototype.hasOwnProperty.call(body, "youtubeEnabled") && !resolvedYoutubeChannelId && body.youtubeChannelUrl) {
    try {
      const channelUrl = new URL(String(body.youtubeChannelUrl));
      if (!["youtube.com", "www.youtube.com", "m.youtube.com"].includes(channelUrl.hostname) || !/^\/@[A-Za-z0-9._-]+/.test(channelUrl.pathname)) throw new Error("Use a valid YouTube channel link, such as https://www.youtube.com/@channelname.");
      const page = await fetch(channelUrl.toString(), { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(12000) });
      if (!page.ok) throw new Error("Could not read that YouTube channel link.");
      const source = await page.text();
      resolvedYoutubeChannelId = (source.match(/"externalId":"(UC[\w-]{20,})"/) || source.match(/"channelId":"(UC[\w-]{20,})"/) || [])[1] || "";
      if (!resolvedYoutubeChannelId) throw new Error("Could not find the channel ID. Paste the full /channel/UC... link instead.");
    } catch (error) {
      return res.status(400).json({ error: error.message || "Could not resolve YouTube channel link." });
    }
  }
  const settings = {
    ...previous,
    ...(Object.prototype.hasOwnProperty.call(body, "welcomeEnabled") ? {
      welcomeEnabled: Boolean(body.welcomeEnabled),
      welcomeChannelId: String(body.welcomeChannelId || ""),
      welcomeMessage: String(body.welcomeMessage || "").slice(0, 1800),
      welcomeEmbed: body.welcomeEmbed !== false,
      welcomeEmbedConfig: body.welcomeEmbedConfig && typeof body.welcomeEmbedConfig === "object" ? {
        author:String(body.welcomeEmbedConfig.author||"").slice(0,256),authorIcon:String(body.welcomeEmbedConfig.authorIcon||"").slice(0,500),
        title:String(body.welcomeEmbedConfig.title||"").slice(0,256),color:/^#[0-9a-fA-F]{6}$/.test(String(body.welcomeEmbedConfig.color||""))?String(body.welcomeEmbedConfig.color):"#5865F2",
        thumbnail:String(body.welcomeEmbedConfig.thumbnail||"").slice(0,500),image:String(body.welcomeEmbedConfig.image||"").slice(0,500),outputMode:["automatic","embed","attachment"].includes(body.welcomeEmbedConfig.outputMode)?body.welcomeEmbedConfig.outputMode:"automatic",
        dynamicImageEnabled:body.welcomeEmbedConfig.dynamicImageEnabled===true,dynamicImageBackground:String(body.welcomeEmbedConfig.dynamicImageBackground||"").slice(0,500),dynamicImageDesign:body.welcomeEmbedConfig.dynamicImageDesign&&typeof body.welcomeEmbedConfig.dynamicImageDesign==="object"?{mainText:String(body.welcomeEmbedConfig.dynamicImageDesign.mainText||"${userdisplayname}").slice(0,80),subtitle:String(body.welcomeEmbedConfig.dynamicImageDesign.subtitle||"Welcome to ${guildname}").slice(0,100),countText:String(body.welcomeEmbedConfig.dynamicImageDesign.countText||"MEMBER #${guildmembercount}").slice(0,80),fontFamily:/^[a-zA-Z0-9 _-]{1,64}$/.test(String(body.welcomeEmbedConfig.dynamicImageDesign.fontFamily||""))?String(body.welcomeEmbedConfig.dynamicImageDesign.fontFamily):"sans-serif",fontSize:Math.max(18,Math.min(90,Number(body.welcomeEmbedConfig.dynamicImageDesign.fontSize)||48)),textColor:/^#[0-9a-fA-F]{6}$/.test(body.welcomeEmbedConfig.dynamicImageDesign.textColor||"")?body.welcomeEmbedConfig.dynamicImageDesign.textColor:"#ffffff",textAlign:["left","center","right"].includes(body.welcomeEmbedConfig.dynamicImageDesign.textAlign)?body.welcomeEmbedConfig.dynamicImageDesign.textAlign:"center",avatarShape:["circle","rounded","square"].includes(body.welcomeEmbedConfig.dynamicImageDesign.avatarShape)?body.welcomeEmbedConfig.dynamicImageDesign.avatarShape:"circle",avatarSize:Math.max(40,Math.min(220,Number(body.welcomeEmbedConfig.dynamicImageDesign.avatarSize)||164)),shapeType:["none","circle","rect","rounded"].includes(body.welcomeEmbedConfig.dynamicImageDesign.shapeType)?body.welcomeEmbedConfig.dynamicImageDesign.shapeType:"none",shapeColor:/^#[0-9a-fA-F]{6}$/.test(body.welcomeEmbedConfig.dynamicImageDesign.shapeColor||"")?body.welcomeEmbedConfig.dynamicImageDesign.shapeColor:"#5865f2",shapeSize:Math.max(30,Math.min(500,Number(body.welcomeEmbedConfig.dynamicImageDesign.shapeSize)||180)),avatarX:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.avatarX)||50)),avatarY:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.avatarY)||34)),textX:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.textX)||50)),textY:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.textY)||70)),shapeX:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.shapeX)||15)),shapeY:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.shapeY)||50)),
          layout:["classic","left","right","text"].includes(body.welcomeEmbedConfig.dynamicImageDesign.layout)?body.welcomeEmbedConfig.dynamicImageDesign.layout:"classic",outputMode:["automatic","embed","attachment"].includes(body.welcomeEmbedConfig.dynamicImageDesign.outputMode)?body.welcomeEmbedConfig.dynamicImageDesign.outputMode:"automatic",backgroundColor:/^#[0-9a-fA-F]{6}$/.test(body.welcomeEmbedConfig.dynamicImageDesign.backgroundColor||"")?body.welcomeEmbedConfig.dynamicImageDesign.backgroundColor:"#243c63",overlayColor:/^#[0-9a-fA-F]{6}$/.test(body.welcomeEmbedConfig.dynamicImageDesign.overlayColor||"")?body.welcomeEmbedConfig.dynamicImageDesign.overlayColor:"#080c1c",overlayOpacity:Math.max(0,Math.min(85,Number(body.welcomeEmbedConfig.dynamicImageDesign.overlayOpacity)||42)),titleColor:/^#[0-9a-fA-F]{6}$/.test(body.welcomeEmbedConfig.dynamicImageDesign.titleColor||"")?body.welcomeEmbedConfig.dynamicImageDesign.titleColor:"#ffffff",usernameColor:/^#[0-9a-fA-F]{6}$/.test(body.welcomeEmbedConfig.dynamicImageDesign.usernameColor||"")?body.welcomeEmbedConfig.dynamicImageDesign.usernameColor:"#ffffff",messageColor:/^#[0-9a-fA-F]{6}$/.test(body.welcomeEmbedConfig.dynamicImageDesign.messageColor||"")?body.welcomeEmbedConfig.dynamicImageDesign.messageColor:"#ffffff",avatarRingColor:/^#[0-9a-fA-F]{6}$/.test(body.welcomeEmbedConfig.dynamicImageDesign.avatarRingColor||"")?body.welcomeEmbedConfig.dynamicImageDesign.avatarRingColor:"#ffffff",headingText:String(body.welcomeEmbedConfig.dynamicImageDesign.headingText||"").slice(0,100),showAvatar:body.welcomeEmbedConfig.dynamicImageDesign.showAvatar!==false,showUsername:body.welcomeEmbedConfig.dynamicImageDesign.showUsername!==false,showWelcomeText:body.welcomeEmbedConfig.dynamicImageDesign.showWelcomeText!==false,showDisplayName:body.welcomeEmbedConfig.dynamicImageDesign.showDisplayName!==false,showServerName:Boolean(body.welcomeEmbedConfig.dynamicImageDesign.showServerName),showServerIcon:Boolean(body.welcomeEmbedConfig.dynamicImageDesign.showServerIcon),showMemberCount:body.welcomeEmbedConfig.dynamicImageDesign.showMemberCount!==false,
          displayNameSize:Math.max(8,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.displayNameSize)||48)),displayNameX:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.displayNameX)||50)),displayNameY:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.displayNameY)||70)),
          usernameSize:Math.max(8,Math.min(80,Number(body.welcomeEmbedConfig.dynamicImageDesign.usernameSize)||24)),usernameX:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.usernameX)||50)),usernameY:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.usernameY)||82)),
          serverNameSize:Math.max(8,Math.min(80,Number(body.welcomeEmbedConfig.dynamicImageDesign.serverNameSize)||30)),serverNameX:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.serverNameX)||50)),serverNameY:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.serverNameY)||12)),
          serverIconSize:Math.max(8,Math.min(160,Number(body.welcomeEmbedConfig.dynamicImageDesign.serverIconSize)||72)),serverIconX:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.serverIconX)||12)),serverIconY:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.serverIconY)||12)),
          memberCountSize:Math.max(8,Math.min(80,Number(body.welcomeEmbedConfig.dynamicImageDesign.memberCountSize)||22)),memberCountX:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.memberCountX)||50)),memberCountY:Math.max(0,Math.min(100,Number(body.welcomeEmbedConfig.dynamicImageDesign.memberCountY)||92)),customLayers:Array.isArray(body.welcomeEmbedConfig.dynamicImageDesign.customLayers)?body.welcomeEmbedConfig.dynamicImageDesign.customLayers.slice(0,30).map((layer,i)=>({id:String(layer.id||("layer-"+i)).slice(0,80),type:["text","image","shape"].includes(layer.type)?layer.type:"text",content:String(layer.content||"").slice(0,500),color:/^#[0-9a-fA-F]{6}$/.test(layer.color||"")?layer.color:"#ffffff",size:Math.max(8,Math.min(500,Number(layer.size)||42)),x:Math.max(0,Math.min(100,Number(layer.x)||0)),y:Math.max(0,Math.min(100,Number(layer.y)||0)),shape:["circle","rect","rounded"].includes(layer.shape)?layer.shape:"rounded",visible:layer.visible!==false})):[]
        }:previous.welcomeEmbedConfig?.dynamicImageDesign||{},
        footer:String(body.welcomeEmbedConfig.footer||"").slice(0,2048),footerIcon:String(body.welcomeEmbedConfig.footerIcon||"").slice(0,500),
        timestamp:body.welcomeEmbedConfig.timestamp!==false
      } : previous.welcomeEmbedConfig||{}
    } : {}),
    ...(Object.prototype.hasOwnProperty.call(body, "automodRules") ? { automodEnabled: Boolean(body.automodEnabled), automodRules: body.automodRules && typeof body.automodRules === "object" ? body.automodRules : previous.automodRules } : {}),
    ...(Object.prototype.hasOwnProperty.call(body, "joinRoleIds") ? { joinRoleIds: Array.isArray(body.joinRoleIds) ? body.joinRoleIds.map(String).slice(0, 20) : [], joinWaitScreening: body.joinWaitScreening !== false, joinDelayEnabled: Boolean(body.joinDelayEnabled), joinDelaySeconds: Math.max(1, Math.min(3600, Number(body.joinDelaySeconds) || 10)) } : {}),
    ...(Object.prototype.hasOwnProperty.call(body, "automodEnabled") ? {
      automodEnabled: Boolean(body.automodEnabled),
      automodInvites: Boolean(body.automodInvites),
      automodLinks: Boolean(body.automodLinks),
      automodSpam: Boolean(body.automodSpam),
      automodMentions: Boolean(body.automodMentions),
      automodCaps: Boolean(body.automodCaps),
      automodRepeat: Boolean(body.automodRepeat),
      automodWords: Array.isArray(body.automodWords) ? body.automodWords.map(String).slice(0, 50) : previous.automodWords
    } : {}),
    ...(Object.prototype.hasOwnProperty.call(body, "goodbyeEnabled") ? {
      goodbyeEnabled: Boolean(body.goodbyeEnabled), goodbyeChannelId: String(body.goodbyeChannelId || ""),
      goodbyeMessage: String(body.goodbyeMessage || "").slice(0, 1800), goodbyeEmbed: body.goodbyeEmbed !== false,
      goodbyeImageConfig: body.goodbyeImageConfig && typeof body.goodbyeImageConfig === "object" ? {
        image: String(body.goodbyeImageConfig.image || "").slice(0, 500),
        thumbnail: String(body.goodbyeImageConfig.thumbnail || "").slice(0, 500),
        color: /^#[0-9a-fA-F]{6}$/.test(body.goodbyeImageConfig.color || "") ? body.goodbyeImageConfig.color : "#5865F2",
        footer: String(body.goodbyeImageConfig.footer || "").slice(0, 2048),
        footerIcon: String(body.goodbyeImageConfig.footerIcon || "").slice(0, 500),
        dynamicImageEnabled: body.goodbyeImageConfig.dynamicImageEnabled === true,
        dynamicImageBackground: String(body.goodbyeImageConfig.dynamicImageBackground || "").slice(0, 500),
        dynamicImageDesign: body.goodbyeImageConfig.dynamicImageDesign && typeof body.goodbyeImageConfig.dynamicImageDesign === "object" ? body.goodbyeImageConfig.dynamicImageDesign : previous.goodbyeImageConfig?.dynamicImageDesign || {},
        timestamp: body.goodbyeImageConfig.timestamp !== false
      } : previous.goodbyeImageConfig || {}
    } : {}),
    ...(Object.prototype.hasOwnProperty.call(body, "dmWelcomeEnabled") ? {
      dmWelcomeEnabled: Boolean(body.dmWelcomeEnabled),
      dmWelcomeMessage: String(body.dmWelcomeMessage || "").slice(0, 1800),
      dmWelcomeEmbed: body.dmWelcomeEmbed !== false,
      dmWelcomeEmbedConfig: body.dmWelcomeEmbedConfig && typeof body.dmWelcomeEmbedConfig === "object" ? {
        title: String(body.dmWelcomeEmbedConfig.title || "").slice(0, 256),
        color: /^#[0-9a-fA-F]{6}$/.test(body.dmWelcomeEmbedConfig.color || "") ? body.dmWelcomeEmbedConfig.color : "#5865F2",
        image: String(body.dmWelcomeEmbedConfig.image || "").slice(0, 500),
        thumbnail: String(body.dmWelcomeEmbedConfig.thumbnail || "").slice(0, 500),
        footer: String(body.dmWelcomeEmbedConfig.footer || "").slice(0, 2048),
        dynamicImageEnabled: body.dmWelcomeEmbedConfig.dynamicImageEnabled===true,
        dynamicImageBackground: String(body.dmWelcomeEmbedConfig.dynamicImageBackground||"").slice(0,500),
        dynamicImageDesign: body.dmWelcomeEmbedConfig.dynamicImageDesign&&typeof body.dmWelcomeEmbedConfig.dynamicImageDesign==="object"?{layout:["classic","left","right","text"].includes(body.dmWelcomeEmbedConfig.dynamicImageDesign.layout)?body.dmWelcomeEmbedConfig.dynamicImageDesign.layout:"classic",fontFamily:/^[a-zA-Z0-9 _-]{1,64}$/.test(String(body.dmWelcomeEmbedConfig.dynamicImageDesign.fontFamily||""))?String(body.dmWelcomeEmbedConfig.dynamicImageDesign.fontFamily):"gg sans",headingText:String(body.dmWelcomeEmbedConfig.dynamicImageDesign.headingText||"WELCOME TO THE SERVER").slice(0,100),showAvatar:body.dmWelcomeEmbedConfig.dynamicImageDesign.showAvatar!==false,showUsername:body.dmWelcomeEmbedConfig.dynamicImageDesign.showUsername!==false,showWelcomeText:body.dmWelcomeEmbedConfig.dynamicImageDesign.showWelcomeText!==false,showMemberCount:body.dmWelcomeEmbedConfig.dynamicImageDesign.showMemberCount!==false}:previous.dmWelcomeEmbedConfig?.dynamicImageDesign||{},
        timestamp: body.dmWelcomeEmbedConfig.timestamp !== false
      } : previous.dmWelcomeEmbedConfig || {}
    } : {}),
    ...(Object.prototype.hasOwnProperty.call(body, "logsEnabled") ? {
      logsEnabled: Boolean(body.logsEnabled), logsChannelId: String(body.logsChannelId || ""), logsEmbedColor: /^#[0-9a-fA-F]{6}$/.test(String(body.logsEmbedColor||""))?String(body.logsEmbedColor).toUpperCase():"#5865F2",
       logsEventChannels: body.logsEventChannels && typeof body.logsEventChannels === "object" ? Object.fromEntries(["serverUpdate","roleCreate","roleDelete","roleUpdate","memberRoleUpdate","channelCreate","channelDelete","channelUpdate","voiceJoin","voiceLeave","voiceMove","voiceMute","voiceDeafen","voiceSelfMute","voiceSelfDeafen","voiceVideo","voiceStream","memberKick","memberBan","memberUnban","memberTimeout","memberJoin","memberLeave","memberUpdate","memberNickname","memberAvatar","memberBoost","memberUnboost","messageDelete","messageUpdate","messageBulkDelete","messagePin"].filter(k=>body.logsEventChannels[k]).map(k=>[k,String(body.logsEventChannels[k]).slice(0,32)])) : previous.logsEventChannels || {},
      logsEvents: body.logsEvents && typeof body.logsEvents === "object" ? Object.fromEntries(["serverUpdate","roleCreate","roleDelete","roleUpdate","memberRoleUpdate","channelCreate","channelDelete","channelUpdate","voiceJoin","voiceLeave","voiceMove","voiceMute","voiceDeafen","voiceSelfMute","voiceSelfDeafen","voiceVideo","voiceStream","memberKick","memberBan","memberUnban","memberTimeout","memberJoin","memberLeave","memberUpdate","memberNickname","memberAvatar","memberBoost","memberUnboost","messageDelete","messageUpdate","messageBulkDelete","messagePin"].map(k=>[k,body.logsEvents[k]!==false])) : previous.logsEvents || {}
    } : {}),
    ...(Object.prototype.hasOwnProperty.call(body, "kickEnabled") ? {
      kickEnabled: Boolean(body.kickEnabled), kickChannelUrl: String(body.kickChannelUrl || "").slice(0, 250),
      kickDestinationId: String(body.kickDestinationId || ""), kickMessage: String(body.kickMessage || "").slice(0, 1500)
    } : {}),
    ...(Object.prototype.hasOwnProperty.call(body, "youtubeEnabled") ? {
      youtubeEnabled: Boolean(body.youtubeEnabled),
      youtubeChannelUrl: String(body.youtubeChannelUrl || "").slice(0, 250),
      youtubeChannelId: resolvedYoutubeChannelId,
      youtubeDestinationId: String(body.youtubeDestinationId || ""),
      youtubeMessage: String(body.youtubeMessage || "📢 **{channel}** uploaded a new video!\n**{video.title}**\n{video.url}").slice(0, 1500)
    } : {}),
    ...(Object.prototype.hasOwnProperty.call(body, "autorolesEnabled") ? {
      autorolesEnabled: Boolean(body.autorolesEnabled), autoroleIds: Array.isArray(body.autoroleIds) ? body.autoroleIds.map(String).slice(0, 20) : []
    } : {}),
    ...(Object.prototype.hasOwnProperty.call(body, "leveling") ? { leveling: (() => { const x = body.leveling || {}; const hex = (v, d) => /^#[0-9a-fA-F]{6}$/.test(String(v || "")) ? String(v) : d; const ids = v => Array.isArray(v) ? v.map(String).slice(0,100) : []; return { enabled:x.enabled===true, template:["aurora","sunset","midnight","emerald"].includes(x.template)?x.template:"aurora", layout:["classic","left","right"].includes(x.layout)?x.layout:"classic", textColor:hex(x.textColor,"#ffffff"), rankColor:hex(x.rankColor,"#ffffff"), xpColor:hex(x.xpColor,"#7c8cff"), xpBgColor:hex(x.xpBgColor,"#29334a"), bgColor:hex(x.bgColor,"#182238"), font:/^[a-zA-Z0-9 ,_-]{1,40}$/.test(String(x.font||""))?String(x.font):"Arial", avatarSize:Math.max(100,Math.min(700,Number(x.avatarSize)||350)), textSize:Math.max(.5,Math.min(1.8,Number(x.textSize)||1)), backgroundImage:String(x.backgroundImage||"").slice(0,500), overlay:["none","dark","light"].includes(x.overlay)?x.overlay:"none", overlayOpacity:Math.max(0,Math.min(100,Number(x.overlayOpacity)||35)), xpRate:Math.max(.25,Math.min(3,Number(x.xpRate)||1)), cooldown:Math.max(5,Math.min(300,Number(x.cooldown)||60)), message:String(x.message||"").slice(0,1500), channelId:String(x.channelId||""), roleRewards:Array.isArray(x.roleRewards)?x.roleRewards.slice(0,50).map(r=>({roleId:String(r.roleId||""),level:Math.max(1,Math.min(5000,Number(r.level)||1))})).filter(r=>r.roleId):[], stackRoles:x.stackRoles!==false, removeRolesOnLevelDown:x.removeRolesOnLevelDown===true, voiceXp:x.voiceXp===true, resetOnLeave:x.resetOnLeave!==false, includeChannels:ids(x.includeChannels), excludeChannels:ids(x.excludeChannels), excludeRoles:ids(x.excludeRoles) }; })() } : {}),
  };
  if (settings.logsEnabled && !settings.logsChannelId) {
    return res.status(400).json({ error: "Choose a logging channel first." });
  }
  if (settings.kickEnabled && (!settings.kickChannelUrl || !settings.kickDestinationId)) {
    return res.status(400).json({ error: "Enter a Kick channel URL or username and choose a Discord destination channel." });
  }
  if (settings.youtubeEnabled && (!settings.youtubeChannelId || !settings.youtubeDestinationId)) {
    return res.status(400).json({ error: "Enter a YouTube channel URL with its UC channel ID and choose a Discord destination channel." });
  }
  if (settings.welcomeEnabled && !settings.welcomeChannelId) {
    return res.status(400).json({ error: "Choose a welcome channel first." });
  }
  await saveGuildSettings(req.params.guildId, settings);
  res.json({ ok: true, settings });
});

app.post("/api/guilds/:guildId/profile", requireLogin, checkGuildAccess, async (req,res)=>{
  try {
    const body=req.body||{};
    const payload={};
    if(Object.prototype.hasOwnProperty.call(body,"nick"))payload.nick=String(body.nick||"").slice(0,32)||null;
    if(Object.prototype.hasOwnProperty.call(body,"bio"))payload.bio=String(body.bio||"").slice(0,190);
    for(const key of ["avatar","banner"]){
      if(Object.prototype.hasOwnProperty.call(body,key)){
        const value=body[key];
        if(value!==null && (typeof value!=="string" || value.length>6*1024*1024 || !/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value))){
          return res.status(400).json({error:key+" must be a PNG, JPG, WEBP or GIF image under 4 MB."});
        }
        payload[key]=value;
      }
    }
    const route="/internal/guilds/"+encodeURIComponent(req.params.guildId)+"/profile";
    const result=await botRequest(req.botConfig,route,{method:"POST",body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
    res.json({ok:true,...result});
  } catch(error) { res.status(502).json({error:error.message||"Could not update server bot profile."}); }
});

app.post("/api/guilds/:guildId/test-dm-welcome", requireLogin, checkGuildAccess, async (req,res)=>{
 try{
const settings=req.body?.settings||{};
await botRequest(req.botConfig,`/internal/guilds/${encodeURIComponent(req.params.guildId)}/test-dm-welcome`,{method:"POST",body:JSON.stringify({settings,userId:req.session.user.id}),signal:AbortSignal.timeout(30000)});
res.json({ok:true});
}catch(error){res.status(502).json({error:error.message||"Could not send test DM."});}
});
app.post("/api/guilds/:guildId/test-welcome", requireLogin, checkGuildAccess, async (req, res) => {
  try {
    const settings = await getGuildSettings(req.params.guildId);
    if (!settings.welcomeChannelId) return res.status(400).json({ error: "Save a welcome channel first." });
    // Welcome tests can render a full dynamic image before sending. Give this
    // one operation a longer deadline instead of the generic 15-second API limit.
    await botRequest(req.botConfig, `/internal/guilds/${encodeURIComponent(req.params.guildId)}/test-welcome`, {
      method: "POST",
      body: JSON.stringify({ settings, userId: req.session.user.id }),
      signal: AbortSignal.timeout(30000)
    });
    res.json({ ok: true });
  } catch (error) {
    res.status(502).json({ error: error.message || "Could not send test message." });
  }
});



app.post("/api/guilds/:guildId/test-goodbye",requireLogin,checkGuildAccess,async(req,res)=>{
 try{
  const settings=await getGuildSettings(req.params.guildId);
  if(!settings.goodbyeChannelId)return res.status(400).json({error:"Save a Goodbye channel first."});
  await botRequest(req.botConfig,"/internal/guilds/"+encodeURIComponent(req.params.guildId)+"/test-goodbye",{method:"POST",body:JSON.stringify({settings}),signal:AbortSignal.timeout(30000)});
  res.json({ok:true});
 }catch(e){res.status(502).json({error:e.message||"Could not send Goodbye test."});}
});

app.post("/api/guilds/:guildId/test-level-card", requireLogin, checkGuildAccess, async (req,res)=>{
 try{const leveling=req.body?.leveling||{};if(!leveling.channelId)return res.status(400).json({error:"Choose a Level Up announcement channel first."});await botRequest(req.botConfig,"/internal/guilds/"+encodeURIComponent(req.params.guildId)+"/test-level-card",{method:"POST",body:JSON.stringify({leveling,userId:req.session.user.id}),signal:AbortSignal.timeout(30000)});res.json({ok:true});}catch(e){res.status(502).json({error:e.message||"Could not send rank-card test."});}
});
app.post("/api/guilds/:guildId/test-youtube",requireLogin,checkGuildAccess,async(req,res)=>{try{const settings=await getGuildSettings(req.params.guildId);if(!settings.youtubeDestinationId)return res.status(400).json({error:"Choose a YouTube notification channel first."});await botRequest(req.botConfig,"/internal/guilds/"+encodeURIComponent(req.params.guildId)+"/test-youtube",{method:"POST",body:JSON.stringify({settings}),signal:AbortSignal.timeout(30000)});res.json({ok:true});}catch(e){res.status(502).json({error:e.message||"Could not send YouTube preview."});}});
app.post("/api/guilds/:guildId/test-kick",requireLogin,checkGuildAccess,async(req,res)=>{try{const settings=await getGuildSettings(req.params.guildId);if(!settings.kickDestinationId)return res.status(400).json({error:"Choose a Kick notification channel first."});await botRequest(req.botConfig,"/internal/guilds/"+encodeURIComponent(req.params.guildId)+"/test-kick",{method:"POST",body:JSON.stringify({settings}),signal:AbortSignal.timeout(30000)});res.json({ok:true});}catch(e){res.status(502).json({error:e.message||"Could not send Kick preview."});}});


app.get("/api/guilds/:guildId/leaderboard/data",requireLogin,checkGuildAccess,async(req,res)=>{try{const category=["chat","voice"].includes(String(req.query.category||"").toLowerCase())?String(req.query.category).toLowerCase():"overall";const data=await botRequest(req.botConfig,"/internal/guilds/"+encodeURIComponent(req.params.guildId)+"/leaderboard/data?category="+category,{signal:AbortSignal.timeout(30000)});res.set("Cache-Control","no-store");res.json(data);}catch(e){res.status(502).json({error:e.message||"Could not load leaderboard data."});}});
app.get("/api/guilds/:guildId/leaderboard",requireLogin,checkGuildAccess,async(req,res)=>{const s=await getGuildSettings(req.params.guildId);res.json(s.leaderboard||{enabled:false,channelId:"",backgroundImage:"",backgroundEnabled:true,backgroundPreset:"aurora",overlayOpacity:48,title:"SERVER LEADERBOARD",interval:"weekly",customDays:7,nextRunAt:0,lastSentAt:0});});
app.put("/api/guilds/:guildId/leaderboard",requireLogin,checkGuildAccess,async(req,res)=>{try{const previous=await getGuildSettings(req.params.guildId),x=req.body||{},old=previous.leaderboard||{};const interval=["weekly","monthly","yearly","custom"].includes(x.interval)?x.interval:"weekly";const customDays=Math.max(1,Math.min(365,Number(x.customDays)||7));const channelId=String(x.channelId||"");const enabled=x.enabled===true;if(enabled&&!channelId)return res.status(400).json({error:"Choose a leaderboard channel first."});const changed=enabled!==!!old.enabled||interval!==old.interval||customDays!==Number(old.customDays)||channelId!==String(old.channelId||"");const duration=interval==="monthly"?30*86400000:interval==="yearly"?365*86400000:interval==="custom"?customDays*86400000:7*86400000;const leaderboard={enabled,channelId,backgroundImage:/^https:\/\//i.test(String(x.backgroundImage||""))?String(x.backgroundImage).slice(0,500):"",backgroundEnabled:x.backgroundEnabled!==false,backgroundPreset:["aurora","midnight","violet","ocean"].includes(x.backgroundPreset)?x.backgroundPreset:"aurora",overlayOpacity:Math.max(0,Math.min(90,Number(x.overlayOpacity)||48)),title:String(x.title||"SERVER LEADERBOARD").slice(0,60),interval,customDays,lastSentAt:Number(old.lastSentAt)||0,nextRunAt:enabled?(changed?Date.now()+duration:Number(old.nextRunAt)||Date.now()+duration):0};previous.leaderboard=leaderboard;await saveGuildSettings(req.params.guildId,previous);res.json({ok:true,leaderboard});}catch(e){res.status(500).json({error:"Could not save leaderboard settings."});}});
app.post("/api/guilds/:guildId/leaderboard/send",requireLogin,checkGuildAccess,async(req,res)=>{try{const s=await getGuildSettings(req.params.guildId),cfg=s.leaderboard||{};const channelId=String(req.body?.channelId||cfg.channelId||"");if(!channelId)return res.status(400).json({error:"Choose a leaderboard channel first."});const result=await botRequest(req.botConfig,"/internal/guilds/"+encodeURIComponent(req.params.guildId)+"/leaderboard",{method:"POST",body:JSON.stringify({channelId}),signal:AbortSignal.timeout(45000)});res.json(result);}catch(e){res.status(502).json({error:e.message||"Could not send leaderboard."});}});
app.post("/internal/leaderboard/sent",requireBotSecret,async(req,res)=>{try{const guildId=String(req.body?.guildId||"");if(!/^\d{17,20}$/.test(guildId))return res.status(400).json({error:"Invalid guild ID."});const s=await getGuildSettings(guildId);s.leaderboard=s.leaderboard||{};s.leaderboard.lastSentAt=Number(req.body.lastSentAt)||Date.now();s.leaderboard.nextRunAt=Number(req.body.nextRunAt)||0;await saveGuildSettings(guildId,s);res.json({ok:true});}catch(e){res.status(500).json({error:"Could not save leaderboard schedule state."});}});

app.get("/health", (req, res) => res.json({ status: "ok", service: "dashboard" }));
app.get("/", (req, res) => res.sendFile(path.join(__dirname, "index.html")));
if (require.main === module) app.listen(PORT, "0.0.0.0", () => console.log(`Dashboard running on port ${PORT}`));
module.exports = app;