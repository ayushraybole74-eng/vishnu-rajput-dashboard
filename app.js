const $ = id => document.getElementById(id);
let selectedGuild = null;
let guilds = [];
const moduleInfo = {
 goodbye:["Goodbye messages","Configure a farewell channel, message, and embed when a member leaves."],
 autoroles:["Auto Roles","Choose roles that are assigned automatically when members join."],
 reactionroles:["Reaction Roles","Build message-based role menus for your community. This module is not active yet."],
 moderation:["Moderation","Configure moderation actions and staff permissions. The bot-side moderation tools are not active yet."],
 automod:["AutoMod","Configure automatic filters for Discord invites, links, spam and excessive mentions."],
 logs:["Audit Logs","Choose where member, message, and moderation events should be recorded. Logging support is not active yet."],
 custom:["Custom Commands","Create custom replies and shortcuts for your server. Command execution support is not active yet."]
};
async function api(url, options={}) {
 const response=await fetch(url,{...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});
 const data=await response.json().catch(()=>({}));
 if(!response.ok) throw new Error(data.error||"Request failed");
 return data;
}
function showPage(page) {
 $("overview-page").classList.toggle("hidden",page!=="overview");
 $("welcome-page").classList.toggle("hidden",page!=="welcome");
 $("coming-page").classList.toggle("hidden",!["overview","welcome","goodbye","autoroles","automod"].includes(page));
 $("automod-page").classList.toggle("hidden",page!=="automod");
 $("goodbye-page").classList.toggle("hidden",page!=="goodbye");
 $("autoroles-page").classList.toggle("hidden",page!=="autoroles");
 const title=page==="welcome"?"Welcome":page==="automod"?"AutoMod":moduleInfo[page]?.[0]||"Overview";
 $("page-title").textContent=title;
 $("heading-title").textContent=title;
 if(moduleInfo[page]){$("coming-title").textContent=moduleInfo[page][0];$("coming-description").textContent=moduleInfo[page][1];}
 document.querySelectorAll(".nav[data-page]").forEach(n=>n.classList.toggle("active",n.dataset.page===page));
}
document.querySelectorAll(".nav[data-page]").forEach(button=>button.addEventListener("click",()=>{
 const page=button.dataset.page;
 if(page!=="overview"&&!selectedGuild){$("overview-page").classList.add("hidden");$("welcome-page").classList.add("hidden");$("coming-page").classList.remove("hidden");$("coming-title").textContent="Select a server first";$("coming-description").textContent="Open Overview and select a server before configuring its modules.";$("page-title").textContent="Select a server";$("heading-title").textContent="Select a server";return;}
 showPage(page);
}));
$("server-switch").addEventListener("click",()=>{selectedGuild=null;showPage("overview");});
$("back").addEventListener("click",()=>{selectedGuild=null;showPage("overview");});
$("coming-back").addEventListener("click",()=>{selectedGuild=null;showPage("overview");});
$("automod-back").addEventListener("click",()=>{selectedGuild=null;showPage("overview");});
$("goodbye-back").addEventListener("click",()=>{selectedGuild=null;showPage("overview");});
$("autoroles-back").addEventListener("click",()=>{selectedGuild=null;showPage("overview");});
$("refresh").addEventListener("click",loadGuilds);
async function init(){
 try{
  const data=await api("/api/me");
  if(!data.user){$("login-panel").classList.remove("hidden");$("user-area").innerHTML='<a class="login" href="/auth/discord">Login with Discord</a>';return;}
  $("app-content").classList.remove("hidden");
  $("user-area").innerHTML=`${data.user.avatar?`<img src="${data.user.avatar}" alt="">`:""}<span>${escapeHtml(data.user.username)}</span><button class="ghost" id="logout">Logout</button>`;
  $("logout").addEventListener("click",async()=>{await api("/auth/logout",{method:"POST"});location.reload();});
  await loadGuilds();
 }catch(error){$("login-panel").classList.remove("hidden");$("login-panel").insertAdjacentHTML("beforeend",`<p class="status">${escapeHtml(error.message)}</p>`);}
}
async function loadGuilds(){
 $("guild-grid").innerHTML='<div class="loading">Loading your servers…</div>';
 try{
  guilds=await api("/api/guilds");$("server-count").textContent=guilds.length;
  if(!guilds.length){$("guild-grid").innerHTML='<div class="empty">No manageable servers found. Make sure you have Manage Server permission in Discord.</div>';return;}
  $("guild-grid").innerHTML=guilds.map(g=>{
   const icon=g.icon?`https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=96`:"";
   return `<button class="guild-card" data-guild="${g.id}"><div class="guild-icon">${icon?`<img src="${icon}" alt="">`:escapeHtml(g.name.slice(0,2).toUpperCase())}</div><div class="guild-info"><b>${escapeHtml(g.name)}</b><small>${g.botPresent?"BOT CONNECTED":"BOT NOT ADDED"}</small></div><span class="arrow">→</span></button>`;
  }).join("");
  document.querySelectorAll("[data-guild]").forEach(card=>card.addEventListener("click",()=>openGuild(card.dataset.guild)));
 }catch(error){$("guild-grid").innerHTML=`<div class="empty">${escapeHtml(error.message)}</div>`;}
}
async function openGuild(id){
 selectedGuild=guilds.find(g=>g.id===id);if(!selectedGuild)return;
 $("top-server-name").textContent=selectedGuild.name;
 $("server-switch").querySelector(".server-copy b").textContent=selectedGuild.name;
 $("server-switch").querySelector(".server-avatar").textContent=selectedGuild.name.slice(0,2).toUpperCase();
 if(!selectedGuild.botPresent){alert("Vishnu Rajput Bot is not in this server yet. Add the bot first, then refresh.");return;}
 $("selected-name").textContent=selectedGuild.name;
 $("server-count").textContent=guilds.length;
 try{
  const [settings,channels,roles]=await Promise.all([api(`/api/guilds/${id}/settings`),api(`/api/guilds/${id}/channels`),api(`/api/guilds/${id}/roles`)]);
  $("welcome-enabled").checked=!!settings.welcomeEnabled;
  $("welcome-message").value=settings.welcomeMessage||"";
  $("welcome-embed").checked=settings.welcomeEmbed!==false;
  $("automod-enabled").checked=!!settings.automodEnabled;
  $("automod-invites").checked=!!settings.automodInvites;
  $("automod-links").checked=!!settings.automodLinks;
  $("automod-spam").checked=!!settings.automodSpam;
  $("automod-mentions").checked=!!settings.automodMentions;
  $("welcome-channel").innerHTML='<option value="">Choose a text channel</option>'+channels.map(c=>`<option value="${c.id}"># ${escapeHtml(c.name)}</option>`).join("");
  $("welcome-channel").value=settings.welcomeChannelId||"";
  $("goodbye-enabled").checked=!!settings.goodbyeEnabled; $("goodbye-message").value=settings.goodbyeMessage||"Goodbye {user}. We hope to see you again!"; $("goodbye-embed").checked=settings.goodbyeEmbed!==false;
  $("goodbye-channel").innerHTML=$("welcome-channel").innerHTML; $("goodbye-channel").value=settings.goodbyeChannelId||"";
  $("autoroles-enabled").checked=!!settings.autorolesEnabled; $("autoroles-roles").innerHTML=roles.map(r=>`<option value="${r.id}">${escapeHtml(r.name)}</option>`).join("");
  [...$("autoroles-roles").options].forEach(o=>o.selected=(settings.autoroleIds||[]).includes(o.value));
  $("automod-caps").checked=!!settings.automodCaps; $("automod-repeat").checked=!!settings.automodRepeat; $("automod-words").value=(settings.automodWords||[]).join(", ");
  $("save-status").textContent="";updateWelcomePreview();showPage("welcome");
 }catch(error){alert(error.message);}
}
function currentSettings(){return{welcomeEnabled:$("welcome-enabled").checked,welcomeChannelId:$("welcome-channel").value,welcomeMessage:$("welcome-message").value,welcomeEmbed:$("welcome-embed").checked};}
function updateWelcomePreview(){
 const raw=$("welcome-message").value||"Your welcome message will appear here.";
 const preview=raw.replace(/\\{user\\}/g,"@NewMember").replace(/\\{server\\}/g,selectedGuild?.name||"your server").replace(/\\{count\\}/g,"1");
 $("welcome-preview-text").textContent=preview;
}
$("welcome-message").addEventListener("input",updateWelcomePreview);
$("save-welcome").addEventListener("click",async()=>{
 if(!selectedGuild)return;$("save-status").textContent="Saving…";
 try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify(currentSettings())});$("save-status").textContent="Saved successfully.";}
 catch(error){$("save-status").textContent=error.message;}
});
$("test-welcome").addEventListener("click",async()=>{
 if(!selectedGuild)return;$("save-status").textContent="Sending test…";
 try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify(currentSettings())});await api(`/api/guilds/${selectedGuild.id}/test-welcome`,{method:"POST"});$("save-status").textContent="Test message sent.";}
 catch(error){$("save-status").textContent=error.message;}
});

$("save-automod").addEventListener("click",async()=>{
 if(!selectedGuild)return;
 $("automod-status").textContent="Saving…";
 const settings={
  automodEnabled:$("automod-enabled").checked,
  automodInvites:$("automod-invites").checked,
  automodLinks:$("automod-links").checked,
  automodSpam:$("automod-spam").checked,
  automodMentions:$("automod-mentions").checked,
  automodCaps:$("automod-caps").checked, automodRepeat:$("automod-repeat").checked, automodWords:$("automod-words").value.split(",").map(x=>x.trim()).filter(Boolean).slice(0,50)
 };
 try{
  await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify(settings)});
  $("automod-status").textContent="AutoMod settings saved.";
 }catch(error){$("automod-status").textContent=error.message;}
});

$("save-goodbye").addEventListener("click",async()=>{if(!selectedGuild)return;$("goodbye-status").textContent="Saving…";try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({goodbyeEnabled:$("goodbye-enabled").checked,goodbyeChannelId:$("goodbye-channel").value,goodbyeMessage:$("goodbye-message").value,goodbyeEmbed:$("goodbye-embed").checked})});$("goodbye-status").textContent="Goodbye settings saved.";}catch(e){$("goodbye-status").textContent=e.message;}});
$("save-autoroles").addEventListener("click",async()=>{if(!selectedGuild)return;$("autoroles-status").textContent="Saving…";try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({autorolesEnabled:$("autoroles-enabled").checked,autoroleIds:[...$("autoroles-roles").selectedOptions].map(o=>o.value)})});$("autoroles-status").textContent="Auto Roles settings saved.";}catch(e){$("autoroles-status").textContent=e.message;}});
function escapeHtml(value){return String(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
init();