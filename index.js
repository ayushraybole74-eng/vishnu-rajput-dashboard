
require("dotenv").config();

const express = require("express");
const session = require("express-session");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  PermissionsBitField
} = require("discord.js");

const app = express();
const PORT = Number(process.env.PORT || 3000);

const DATA_DIR = path.join(__dirname, "data");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");

const REQUIRED_ENV = [
  "DISCORD_CLIENT_ID",
  "DISCORD_CLIENT_SECRET",
  "DISCORD_REDIRECT_URI",
  "SESSION_SECRET"
];

for (const key of REQUIRED_ENV) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

if (!process.env.DISCORD_BOT_TOKEN) {
  console.warn("DISCORD_BOT_TOKEN is missing.");
}

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

if (!fs.existsSync(SETTINGS_FILE)) {
  fs.writeFileSync(SETTINGS_FILE, "{}");
}

function readSettings() {
  try {
    return JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8"));
  } catch (error) {
    console.error("Settings read error:", error);
    return {};
  }
}

function writeSettings(value) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(value, null, 2));
}

function getGuildSettings(guildId) {
  const all = readSettings();

  return all[guildId] || {
    welcomeEnabled: false,
    welcomeChannelId: "",
    welcomeMessage:
      "Welcome {user} to **{server}**! You are member #{count}.",
    welcomeEmbed: true
  };
}

function saveGuildSettings(guildId, settings) {
  const all = readSettings();
  all[guildId] = settings;
  writeSettings(all);
}

// Discord bot

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers
  ]
});

client.once("clientReady", () => {
  console.log(`Bot logged in as ${client.user.tag}`);
});

client.on("guildMemberAdd", async (member) => {
  try {
    const settings = getGuildSettings(member.guild.id);

    if (!settings.welcomeEnabled || !settings.welcomeChannelId) {
      return;
    }

    const channel = await member.guild.channels
      .fetch(settings.welcomeChannelId)
      .catch(() => null);

    if (!channel || !channel.isTextBased()) return;

    const message = String(settings.welcomeMessage || "")
      .replaceAll("{user}", `<@${member.id}>`)
      .replaceAll("{server}", member.guild.name)
      .replaceAll("{count}", String(member.guild.memberCount));

    if (settings.welcomeEmbed) {
      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle("Welcome!")
        .setDescription(message)
        .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
        .setFooter({ text: member.guild.name })
        .setTimestamp();

      await channel.send({ embeds: [embed] });
    } else {
      await channel.send({ content: message });
    }
  } catch (error) {
    console.error("Welcome event error:", error);
  }
});

if (process.env.DISCORD_BOT_TOKEN) {
  client.login(process.env.DISCORD_BOT_TOKEN).catch((error) => {
    console.error("Bot login failed:", error.message);
  });
}

// Express setup

app.set("trust proxy", 1);

app.use(express.json({ limit: "100kb" }));

app.use(session({
  name: "vr.dashboard.sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

// IMPORTANT: index.html and style.css are in the root directory.

app.use(express.static(__dirname));

const DISCORD_API = "https://discord.com/api/v10";
const OAUTH_REDIRECT = process.env.DISCORD_REDIRECT_URI;

function requireLogin(req, res, next) {
  if (!req.session.user || !req.session.accessToken) {
    return res.status(401).json({
      error: "Please login with Discord first."
    });
  }

  next();
}

function canManageGuild(guild) {
  const perms = BigInt(guild.permissions || "0");

  return (
    (perms & PermissionsBitField.Flags.ManageGuild) !== 0n ||
    (perms & PermissionsBitField.Flags.Administrator) !== 0n
  );
}

async function discordFetch(url, token) {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  if (!response.ok) {
    throw new Error(`Discord API returned ${response.status}`);
  }

  return response.json();
}

// Discord OAuth login

app.get("/auth/discord", (req, res) => {
  const state = crypto.randomBytes(24).toString("hex");

  req.session.oauthState = state;

  const params = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    redirect_uri: OAUTH_REDIRECT,
    response_type: "code",
    scope: "identify guilds",
    state
  });

  res.redirect(
    `https://discord.com/oauth2/authorize?${params.toString()}`
  );
});

app.get("/auth/callback", async (req, res) => {
  try {
    const { code, state } = req.query;

    if (
      !code ||
      !state ||
      state !== req.session.oauthState
    ) {
      return res.status(400).send(
        "Invalid OAuth state. Please go back and login again."
      );
    }

    delete req.session.oauthState;

    const tokenResponse = await fetch(
      `${DISCORD_API}/oauth2/token`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          client_id: process.env.DISCORD_CLIENT_ID,
          client_secret: process.env.DISCORD_CLIENT_SECRET,
          grant_type: "authorization_code",
          code: String(code),
          redirect_uri: OAUTH_REDIRECT
        })
      }
    );

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      throw new Error(
        tokenData.error_description ||
        "OAuth token exchange failed"
      );
    }

    const user = await discordFetch(
      `${DISCORD_API}/users/@me`,
      tokenData.access_token
    );

    req.session.user = {
      id: user.id,
      username: user.global_name || user.username,
      avatar: user.avatar
        ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
        : null
    };

    req.session.accessToken = tokenData.access_token;

    res.redirect("/");
  } catch (error) {
    console.error("OAuth callback error:", error);

    res.status(500).send(
      "Discord login failed. Check OAuth settings and redirect URL."
    );
  }
});

app.post("/auth/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

app.get("/api/me", (req, res) => {
  res.json({
    user: req.session.user || null
  });
});

// Server list

app.get("/api/guilds", requireLogin, async (req, res) => {
  try {
    const [userGuilds, botGuilds] = await Promise.all([
      discordFetch(
        `${DISCORD_API}/users/@me/guilds`,
        req.session.accessToken
      ),
      Promise.resolve(
        client.guilds.cache.map((guild) => ({
          id: guild.id,
          name: guild.name,
          icon: guild.icon
        }))
      )
    ]);

    const botMap = new Map(
      botGuilds.map((guild) => [guild.id, guild])
    );

    const manageable = userGuilds.filter(canManageGuild);

    res.json(
      manageable.map((guild) => ({
        id: guild.id,
        name: guild.name,
        icon: guild.icon,
        botPresent: botMap.has(guild.id),
        settings: getGuildSettings(guild.id)
      }))
    );
  } catch (error) {
    console.error("Guild list error:", error);

    res.status(500).json({
      error: "Could not load servers. Please login again."
    });
  }
});

// Verify server permissions

async function checkGuildAccess(req, res, next) {
  try {
    const guilds = await discordFetch(
      `${DISCORD_API}/users/@me/guilds`,
      req.session.accessToken
    );

    const guild = guilds.find(
      (item) => item.id === req.params.guildId
    );

    if (!guild || !canManageGuild(guild)) {
      return res.status(403).json({
        error: "Manage Server permission is required."
      });
    }

    if (!client.guilds.cache.has(req.params.guildId)) {
      return res.status(400).json({
        error: "Add the bot to this server first."
      });
    }

    req.discordGuild = client.guilds.cache.get(
      req.params.guildId
    );

    next();
  } catch (error) {
    console.error("Guild access error:", error);

    res.status(500).json({
      error: "Could not verify server access."
    });
  }
}

// Text channels

app.get(
  "/api/guilds/:guildId/channels",
  requireLogin,
  checkGuildAccess,
  async (req, res) => {
    try {
      const channels = await req.discordGuild.channels.fetch();

      res.json(
        channels
          .filter((channel) =>
            channel &&
            channel.isTextBased() &&
            channel.guild
          )
          .map((channel) => ({
            id: channel.id,
            name: channel.name,
            type: channel.type
          }))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
    } catch (error) {
      console.error("Channel fetch error:", error);

      res.status(500).json({
        error: "Could not load channels."
      });
    }
  }
);

// Welcome settings

app.get(
  "/api/guilds/:guildId/settings",
  requireLogin,
  checkGuildAccess,
  (req, res) => {
    res.json(getGuildSettings(req.params.guildId));
  }
);

app.put(
  "/api/guilds/:guildId/settings",
  requireLogin,
  checkGuildAccess,
  (req, res) => {
    const body = req.body || {};

    const settings = {
      welcomeEnabled: Boolean(body.welcomeEnabled),
      welcomeChannelId: String(body.welcomeChannelId || ""),
      welcomeMessage: String(
        body.welcomeMessage || ""
      ).slice(0, 1800),
      welcomeEmbed: body.welcomeEmbed !== false
    };

    if (
      settings.welcomeEnabled &&
      !settings.welcomeChannelId
    ) {
      return res.status(400).json({
        error: "Choose a welcome channel first."
      });
    }

    saveGuildSettings(req.params.guildId, settings);

    res.json({
      ok: true,
      settings
    });
  }
);

// Test welcome message

app.post(
  "/api/guilds/:guildId/test-welcome",
  requireLogin,
  checkGuildAccess,
  async (req, res) => {
    try {
      const settings = getGuildSettings(req.params.guildId);

      if (!settings.welcomeChannelId) {
        return res.status(400).json({
          error: "Save a welcome channel first."
        });
      }

      const channel = await req.discordGuild.channels
        .fetch(settings.welcomeChannelId)
        .catch(() => null);

      if (!channel || !channel.isTextBased()) {
        return res.status(400).json({
          error: "Selected channel is unavailable."
        });
      }

      const message = settings.welcomeMessage
        .replaceAll("{user}", `<@${req.session.user.id}>`)
        .replaceAll("{server}", req.discordGuild.name)
        .replaceAll(
          "{count}",
          String(req.discordGuild.memberCount)
        );

      if (settings.welcomeEmbed) {
        const embed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setTitle("Welcome preview")
          .setDescription(message)
          .setTimestamp();

        await channel.send({ embeds: [embed] });
      } else {
        await channel.send({ content: message });
      }

      res.json({ ok: true });
    } catch (error) {
      console.error("Test welcome error:", error);

      res.status(500).json({
        error: "Could not send test message. Check bot channel permissions."
      });
    }
  }
);

// Health check

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    botReady: client.isReady()
  });
});

// Serve root index.html

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Start server

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Dashboard running on port ${PORT}`);
});
                      
