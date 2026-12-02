const $ = (id) => document.getElementById(id);
let selectedGuild = null;
let guilds = [];
const moduleInfo = {
  goodbye: ["Goodbye messages", "Configure a farewell message when a member leaves. This module is planned and not active yet."],
  autoroles: ["Auto Roles", "Automatically assign selected roles to new members. This module is planned and not active yet."],
  reactionroles: ["Reaction Roles", "Let members choose roles through message interactions. This module is planned and not active yet."],
  moderation: ["Moderation", "Manage moderation tools and server safety settings. This module is planned and not active yet."],
  automod: ["AutoMod", "Configure automated message and spam protections. This module is planned and not active yet."],
  logs: ["Audit Logs", "Choose channels for server and moderation event logs. This module is planned and not active yet."],
  custom: ["Custom Commands", "Create server-specific custom bot commands. This module is planned and not active yet."]
};
async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}
function showPage(page) {
  $("overview-page").classList.toggle("hidden", page !== "overview");
  $("welcome-page").classList.toggle("hidden", page !== "welcome");
  $("coming-page").classList.toggle("hidden", !moduleInfo[page]);
  $("page-title").textContent = page === "welcome" ? "Welcome module" : moduleInfo[page]?.[0] || "Overview";
  if (moduleInfo[page]) {
    $("coming-title").textContent = moduleInfo[page][0];
    $("coming-description").textContent = moduleInfo[page][1];
  }
  document.querySelectorAll(".nav[data-page]").forEach(n => n.classList.toggle("active", n.dataset.page === page));
}
document.querySelectorAll(".nav[data-page]").forEach(button => button.addEventListener("click", () => {
  const page = button.dataset.page;
  if (page === "welcome" && !selectedGuild) return;
  if (moduleInfo[page] && !selectedGuild) {
    $("coming-title").textContent = "Select a server first";
    $("coming-description").textContent = "Go to Overview and select a server to view its module settings.";
    $("overview-page").classList.add("hidden");
    $("welcome-page").classList.add("hidden");
    $("coming-page").classList.remove("hidden");
    $("page-title").textContent = "Select a server";
    return;
  }
  showPage(page);
}));
$("back").addEventListener("click", () => { selectedGuild = null; showPage("overview"); });
$("coming-back").addEventListener("click", () => { selectedGuild = null; showPage("overview"); });
$("refresh").addEventListener("click", loadGuilds);
async function init() {
  try {
    const data = await api("/api/me");
    if (!data.user) {
      $("login-panel").classList.remove("hidden");
      $("user-area").innerHTML = '<a class="login" href="/auth/discord">Login with Discord</a>';
      return;
    }
    $("app-content").classList.remove("hidden");
    $("user-area").innerHTML = `${data.user.avatar ? `<img src="${data.user.avatar}" alt="">` : ""}<span>${escapeHtml(data.user.username)}</span><button class="ghost" id="logout">Logout</button>`;
    $("logout").addEventListener("click", async () => { await api("/auth/logout", { method: "POST" }); location.reload(); });
    await loadGuilds();
  } catch (error) {
    $("login-panel").classList.remove("hidden");
    $("login-panel").insertAdjacentHTML("beforeend", `<p class="status">${escapeHtml(error.message)}</p>`);
  }
}
async function loadGuilds() {
  $("guild-grid").innerHTML = '<div class="loading">Loading your servers…</div>';
  try {
    guilds = await api("/api/guilds");
    $("server-count").textContent = guilds.length;
    if (!guilds.length) {
      $("guild-grid").innerHTML = '<div class="empty">No manageable servers found. Make sure you have <b>Manage Server</b> permission in Discord.</div>';
      return;
    }
    $("guild-grid").innerHTML = guilds.map(g => {
      const icon = g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=96` : "";
      return `<button class="guild-card" data-guild="${g.id}"><div class="guild-icon">${icon ? `<img src="${icon}" alt="">` : escapeHtml(g.name.slice(0,2).toUpperCase())}</div><div class="guild-info"><b>${escapeHtml(g.name)}</b><small>${g.botPresent ? "BOT CONNECTED" : "BOT NOT ADDED"}</small></div><span class="arrow">→</span></button>`;
    }).join("");
    document.querySelectorAll("[data-guild]").forEach(card => card.addEventListener("click", () => openGuild(card.dataset.guild)));
  } catch (error) {
    $("guild-grid").innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
  }
}
async function openGuild(id) {
  selectedGuild = guilds.find(g => g.id === id);
  if (!selectedGuild) return;
  if (!selectedGuild.botPresent) {
    alert("Vishnu Rajput Bot is not in this server yet. Add the bot first, then refresh.");
    return;
  }
  $("selected-name").textContent = selectedGuild.name;
  try {
    const [settings, channels] = await Promise.all([
      api(`/api/guilds/${id}/settings`),
      api(`/api/guilds/${id}/channels`)
    ]);
    $("welcome-enabled").checked = settings.welcomeEnabled;
    $("welcome-message").value = settings.welcomeMessage;
    $("welcome-embed").checked = settings.welcomeEmbed;
    $("welcome-channel").innerHTML = '<option value="">Choose a text channel</option>' + channels.map(c => `<option value="${c.id}"># ${escapeHtml(c.name)}</option>`).join("");
    $("welcome-channel").value = settings.welcomeChannelId || "";
    $("save-status").textContent = "";
    showPage("welcome");
  } catch (error) { alert(error.message); }
}
function currentSettings() {
  return {
    welcomeEnabled: $("welcome-enabled").checked,
    welcomeChannelId: $("welcome-channel").value,
    welcomeMessage: $("welcome-message").value,
    welcomeEmbed: $("welcome-embed").checked
  };
}
$("save-welcome").addEventListener("click", async () => {
  if (!selectedGuild) return;
  $("save-status").textContent = "Saving…";
  try {
    await api(`/api/guilds/${selectedGuild.id}/settings`, { method: "PUT", body: JSON.stringify(currentSettings()) });
    $("save-status").textContent = "Saved successfully.";
  } catch (error) { $("save-status").textContent = error.message; }
});
$("test-welcome").addEventListener("click", async () => {
  if (!selectedGuild) return;
  $("save-status").textContent = "Sending test…";
  try {
    await api(`/api/guilds/${selectedGuild.id}/settings`, { method: "PUT", body: JSON.stringify(currentSettings()) });
    await api(`/api/guilds/${selectedGuild.id}/test-welcome`, { method: "POST" });
    $("save-status").textContent = "Test message sent.";
  } catch (error) { $("save-status").textContent = error.message; }
});
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
}
init();