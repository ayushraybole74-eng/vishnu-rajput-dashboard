const $ = id => document.getElementById(id);
let selectedGuild = null;
let guilds = [];
const moduleInfo = {
 general:["General Settings","Configure dashboard-wide server settings."],
 commands:["Commands","Configure bot commands and their permissions."],
 messages:["Messages","Configure message-related features."],
 branding:["Custom Branding","Configure custom bot branding."],
 social:["Social Notifications","Configure social notification feeds."],
 roleconnections:["Role Connections","Configure linked roles and role connections."],
 goodbye:["Goodbye messages","Configure a farewell channel, message, and embed when a member leaves."],
 autoroles:["Auto Roles","Choose roles that are assigned automatically when members join."],
 reactionroles:["Reaction Roles","Build message-based role menus for your community. This module is not active yet."],
 moderation:["Moderation","Configure moderation actions and staff permissions. The bot-side moderation tools are not active yet."],
 automod:["Auto Moderation","Configure advanced automatic message rules."],
 joinroles:["Join Roles","Configure roles automatically assigned to joining members."],
 logs:["Audit Logs","Choose where member, message, and moderation events should be recorded. Logging support is not active yet."],
 custom:["Custom Commands","Create custom replies and shortcuts for your server. Command execution support is not active yet."]
};
const AUTO_RULES=[["spam","Spam","Take actions when a user sends messages too fast."],["channelSpam","Channel spam","Take actions when a user sends messages across multiple channels too fast."],["repeated","Repeated messages","Take actions when a user sends the same message multiple times."],["characters","Characters","Take actions when a user sends messages with too many characters."],["mentions","Mentions","Take actions when a user mentions too many users in a short time."],["attachments","Attachments","Take actions when a user sends too many attachments in a short time."],["emojis","Emojis","Take actions when a user sends too many emojis in a short time."],["lines","Message lines","Take actions when a user sends too many message lines (large messages) in a short time."],["caps","Capitalization","Take actions when a user's message has too many capitalized letters."],["words","Words","Take actions when a user's message includes certain words."]];
function renderAutoModRules(saved){
 const host=$("automod-rules");
 host.innerHTML=AUTO_RULES.map(([key,name,desc])=>{
  const cfg=saved[key]||{};
  const enabled=cfg.enabled===true;
  const conditions=Array.isArray(cfg.conditions)?cfg.conditions:[];
  return `<article class="sapphire-rule-card ${enabled?"rule-enabled":""}" data-rule="${key}">
   <div class="sapphire-rule-top"><div><h3>${name}</h3><p>${desc}</p></div><div class="rule-top-right"><span class="rule-count">${conditions.length}/10</span><label class="switch rule-switch" title="Enable ${name}"><input type="checkbox" class="rule-enabled-toggle" data-rule="${key}" ${enabled?"checked":""}><span></span></label></div></div>
   <div class="sapphire-rule-actions"><button type="button" class="manage-rule-roles" data-rule="${key}">Manage roles</button><button type="button" class="add-rule-condition" data-rule="${key}">${key==="words"?"Add group":"Add condition"}</button></div>
   <div class="sapphire-rule-conditions">${conditions.length?conditions.map((c,i)=>`<div class="condition-row"><span>${escapeHtml(c.label||"Condition")}</span><span>${escapeHtml(c.action||"Delete message")}</span><button type="button" class="remove-condition" data-rule="${key}" data-index="${i}">×</button></div>`).join(""):'<b>No actions set</b><small>Start by adding a condition</small>'}</div>
  </article>`;
 }).join("");
 host.querySelectorAll(".rule-enabled-toggle").forEach(b=>b.addEventListener("change",()=>{const cfg=autoRuleState[b.dataset.rule]||{conditions:[],excludedRoleIds:[]};cfg.enabled=b.checked;autoRuleState[b.dataset.rule]=cfg;b.closest(".sapphire-rule-card").classList.toggle("rule-enabled",b.checked);}));
 host.querySelectorAll(".add-rule-condition").forEach(b=>b.addEventListener("click",()=>addRuleCondition(b.dataset.rule)));
 host.querySelectorAll(".remove-condition").forEach(b=>b.addEventListener("click",()=>{const cfg=autoRuleState[b.dataset.rule]||{enabled:true,conditions:[]};cfg.conditions.splice(Number(b.dataset.index),1);autoRuleState[b.dataset.rule]=cfg;renderAutoModRules(autoRuleState);}));
 host.querySelectorAll(".manage-rule-roles").forEach(b=>b.addEventListener("click",()=>{const cfg=autoRuleState[b.dataset.rule]||{enabled:true,conditions:[]};const current=(cfg.excludedRoleIds||[]).join(",");const value=prompt("Enter role IDs to exclude, separated by commas:",current);if(value===null)return;cfg.excludedRoleIds=value.split(",").map(x=>x.trim()).filter(Boolean);autoRuleState[b.dataset.rule]=cfg;renderAutoModRules(autoRuleState);}));
}
let autoRuleState={};
function addRuleCondition(key){
 const defaults={spam:["5 messages in 8 seconds",5],channelSpam:["3 different channels in 10 seconds",3],repeated:["3 repeated messages",3],characters:["Message longer than 1500 characters",1500],mentions:["More than 5 mentions",5],attachments:["More than 4 attachments",4],emojis:["More than 10 emojis",10],lines:["More than 8 lines",8],caps:["More than 75% capital letters",75],words:["blocked-word",1]};
 const [defaultLabel,defaultThreshold]=defaults[key]||["Condition",5];
 const label=prompt(key==="words"?"Enter a blocked word or phrase:":"Condition label:",defaultLabel);
 if(!label)return;
 const threshold=key==="words"?1:Number(prompt(key==="caps"?"Capital letter percentage (1-100):":"Threshold number:",String(defaultThreshold)));
 if(!Number.isFinite(threshold)||threshold<1||(key==="caps"&&threshold>100))return;
 const action=prompt("Action: delete, warn, or timeout","delete");
 if(!action)return;
 const cfg=autoRuleState[key]||{conditions:[],excludedRoleIds:[]};
 cfg.enabled=true;cfg.conditions=Array.isArray(cfg.conditions)?cfg.conditions:[];
 if(cfg.conditions.length>=10){alert("Maximum 10 conditions per rule.");return;}
 cfg.conditions.push({label:label.slice(0,100),threshold:Math.min(10000,threshold),action:["delete","warn","timeout"].includes(action.toLowerCase())?action.toLowerCase():"delete"});
 autoRuleState[key]=cfg;renderAutoModRules(autoRuleState);
}
document.querySelectorAll("[data-jtab]").forEach(b=>b.addEventListener("click",()=>{
 document.querySelectorAll("[data-jtab]").forEach(x=>x.classList.toggle("active",x===b));
 document.querySelectorAll("[data-jpanel]").forEach(p=>p.classList.toggle("hidden",p.dataset.jpanel!==b.dataset.jtab));
}));
$("save-joinroles").addEventListener("click",async()=>{
 if(!selectedGuild)return;$("joinroles-status").textContent="Saving…";
 try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({joinRoleIds:[...$("join-role-select").selectedOptions].map(o=>o.value),joinWaitScreening:$("join-wait-screening").checked,joinDelayEnabled:$("join-delay-enabled").checked,joinDelaySeconds:Number($("join-delay-seconds").value)||10})});$("joinroles-status").textContent="Join Roles settings saved.";}catch(e){$("joinroles-status").textContent=e.message;}
});

async function api(url, options={}) {
 const response=await fetch(url,{...options,credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json",...(options.headers||{})}});
 const data=await response.json().catch(()=>({}));
 if(!response.ok) throw new Error(data.error||"Request failed");
 return data;
}
function showPage(page) {
 $("overview-page").classList.toggle("hidden",page!=="overview");
 $("welcome-page").classList.toggle("hidden",page!=="welcome");
 $("coming-page").classList.toggle("hidden",["overview","welcome","goodbye","autoroles","automod","joinroles"].includes(page));
 $("automod-page").classList.toggle("hidden",page!=="automod");
 $("goodbye-page").classList.toggle("hidden",page!=="goodbye");
 $("autoroles-page").classList.toggle("hidden",page!=="autoroles");
 $("joinroles-page").classList.toggle("hidden",page!=="joinroles");
 const title=page==="welcome"?"Welcome":page==="automod"?"Auto Moderation":page==="joinroles"?"Join Roles":moduleInfo[page]?.[0]||"Overview";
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
function openServerSelect(){
 const modal=$("server-select-modal");
 modal.classList.remove("hidden");
 $("server-select-search").value="";
 renderServerSelectMenu(guilds);
 $("server-select-search").focus();
}
function closeServerSelect(){$("server-select-modal").classList.add("hidden");}
$("server-switch").addEventListener("click",openServerSelect);
document.querySelectorAll("[data-close-server-select]").forEach(el=>el.addEventListener("click",closeServerSelect));
$("server-select-refresh").addEventListener("click",loadGuilds);
$("server-select-search").addEventListener("input",()=>renderServerSelectMenu(guilds.filter(g=>String(g.name||"").toLowerCase().includes($("server-select-search").value.trim().toLowerCase()))));
document.addEventListener("keydown",event=>{if(event.key==="Escape")closeServerSelect();});
$("back").addEventListener("click",()=>{selectedGuild=null;showPage("overview");});
$("coming-back").addEventListener("click",()=>{selectedGuild=null;showPage("overview");});
$("automod-back").addEventListener("click",()=>{selectedGuild=null;showPage("overview");});
$("goodbye-back").addEventListener("click",()=>{selectedGuild=null;showPage("overview");});
$("autoroles-back").addEventListener("click",()=>{selectedGuild=null;showPage("overview");});
$("refresh").addEventListener("click",loadGuilds);
async function init(){
 try{
  const data=await api("/api/me");
  if(!data.user){document.body.classList.add("logged-out");document.body.classList.remove("logged-in");$("app-content").classList.add("hidden");$("login-panel").classList.remove("hidden");$("user-area").innerHTML='<a class="login" href="/auth/discord">Login with Discord</a>';return;}
  document.body.classList.remove("logged-out");document.body.classList.add("logged-in");
  $("login-panel").classList.add("hidden");
  $("app-content").classList.remove("hidden");
  $("user-area").innerHTML=`<div class="profile-chip">${data.user.avatar?`<img src="${data.user.avatar}" alt="">`:`<span class="profile-fallback">${escapeHtml(String(data.user.username||"U").slice(0,1).toUpperCase())}</span>`}<span class="profile-name">${escapeHtml(data.user.username)}</span></div><button class="profile-logout" id="logout" type="button" title="Logout">↪</button>`;
  $("logout").addEventListener("click",async()=>{await api("/auth/logout",{method:"POST"});location.reload();});
  await loadGuilds();
 }catch(error){$("login-panel").classList.remove("hidden");$("login-panel").insertAdjacentHTML("beforeend",`<p class="status">${escapeHtml(error.message)}</p>`);}
}
async function loadGuilds(){
 $("guild-grid").innerHTML='<div class="loading">Loading your servers…</div>';
 $("server-select-list").innerHTML='<div class="loading">Loading your servers…</div>';
 try{
  const result=await api("/api/guilds");guilds=Array.isArray(result)?result:(Array.isArray(result.guilds)?result.guilds:[]);$("server-count").textContent=guilds.filter(g=>g.canManage).length;
  if(!guilds.length){
   const message='Discord returned no servers for this login. Log out, then login again and approve the “guilds” permission.';
   $("guild-grid").innerHTML=`<div class="empty">${message}</div>`;
   $("server-select-list").innerHTML=`<div class="server-select-empty"><b>No servers returned by Discord</b><span>${message}</span><button type="button" class="ghost" id="retry-server-select">Try again</button></div>`;
   const retry=$("retry-server-select");if(retry)retry.addEventListener("click",loadGuilds);
   $("server-select-count").textContent="0 servers";
   return;
  }
  renderGuildCards(guilds);renderServerSelectMenu(guilds);
  const search=$("server-search"); if(search){search.value="";search.oninput=()=>renderGuildCards(guilds.filter(g=>String(g.name||"").toLowerCase().includes(search.value.trim().toLowerCase())));}
 }catch(error){
  const message=escapeHtml(error.message);
  $("guild-grid").innerHTML=`<div class="empty">Could not load servers: ${message}<br><button class="ghost" id="retry-guilds" type="button">Try again</button></div>`;
  $("server-select-list").innerHTML=`<div class="server-select-empty"><b>Could not load servers</b><span>${message}</span><button type="button" class="ghost" id="retry-server-select">Try again</button></div>`;
  const retry=$("retry-guilds");if(retry)retry.addEventListener("click",loadGuilds);
  const modalRetry=$("retry-server-select");if(modalRetry)modalRetry.addEventListener("click",loadGuilds);
  $("server-select-count").textContent="Server list unavailable";
 }
}
function renderServerSelectMenu(list){
 const host=$("server-select-list");
 if(!host)return;
 const count=$("server-select-count");
 if(count)count.textContent=`${list.length} server${list.length===1?"":"s"} found`;
 if(!list.length){
  host.innerHTML='<div class="server-select-empty"><b>No servers found</b><span>Try another search, refresh the list, or sign in again with Discord’s server-list permission.</span></div>';
  return;
 }
 host.innerHTML=list.map(g=>{
  const icon=g.icon?`https://cdn.discordapp.com/icons/${encodeURIComponent(g.id)}/${encodeURIComponent(g.icon)}.png?size=96`:"";
  const status=!g.canManage?"Manage Server permission required":(g.botPresent?"Bot connected":"Bot not added");
  const action=!g.canManage?'<span class="server-select-tag muted">No access</span>':('<button type="button" class="server-select-action">Select server <span>→</span></button>'+(!g.botPresent?'<button type="button" class="server-select-action add">Add bot <span>↗</span></button>':''));
  return `<article class="server-select-row ${g.canManage?"":"disabled"}" data-select-guild="${escapeHtml(g.id)}"><div class="server-select-icon">${icon?`<img src="${icon}" alt="">`:escapeHtml(String(g.name||"??").slice(0,2).toUpperCase())}</div><div class="server-select-info"><b>${escapeHtml(g.name||"Unnamed server")}</b><small><i class="${g.botPresent?"connected":""}"></i>${status}</small></div>${action}</article>`;
 }).join("");
 host.querySelectorAll(".server-select-action:not(.add)").forEach(button=>button.addEventListener("click",()=>{const id=button.closest("[data-select-guild]").dataset.selectGuild;closeServerSelect();openGuild(id);}));
 host.querySelectorAll(".server-select-action.add").forEach(button=>button.addEventListener("click",()=>{const id=button.closest("[data-select-guild]").dataset.selectGuild;location.href=`/auth/invite?guild_id=${encodeURIComponent(id)}`;}));
}
function renderGuildCards(list){
 const host=$("guild-grid");
 if(!list.length){host.innerHTML='<div class="empty">No servers match your search.</div>';return;}
 host.innerHTML=list.map(g=>{
   const icon=g.icon?`https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=96`:"";
   const status=!g.canManage?"NO MANAGE PERMISSION":(g.botPresent?"BOT CONNECTED":"BOT NOT ADDED");
   const action=!g.canManage?'<span class="guild-action muted">No access</span>':('<button class="guild-action manage-guild" type="button">Manage <span>→</span></button>'+(!g.botPresent?'<button class="guild-action add-guild" type="button">Add Bot <span>↗</span></button>':''));
   return `<article class="guild-card ${g.canManage?"":"guild-unavailable"}" data-guild-card="${g.id}"><div class="guild-icon">${icon?`<img src="${icon}" alt="">`:escapeHtml(g.name.slice(0,2).toUpperCase())}</div><div class="guild-info"><b>${escapeHtml(g.name)}</b><small>${status}</small></div>${action}</article>`;
  }).join("");
 host.querySelectorAll(".manage-guild").forEach(button=>button.addEventListener("click",()=>openGuild(button.closest("[data-guild-card]").dataset.guildCard)));
 host.querySelectorAll(".add-guild").forEach(button=>button.addEventListener("click",()=>{const id=button.closest("[data-guild-card]").dataset.guildCard;location.href=`/auth/invite?guild_id=${encodeURIComponent(id)}`;}));
}
async function openGuild(id){
 selectedGuild=guilds.find(g=>g.id===id);if(!selectedGuild)return;
 if(!selectedGuild.canManage){alert("You can see this server, but you need Manage Server or Administrator permission to configure it.");return;}
 $("top-server-name").textContent=selectedGuild.name;
 $("server-switch").querySelector(".server-copy b").textContent=selectedGuild.name;
 $("server-switch").querySelector(".server-avatar").textContent=selectedGuild.name.slice(0,2).toUpperCase();
 $("selected-name").textContent=selectedGuild.name;
 $("save-status").textContent="Loading server controls…";
 showPage("welcome");
 $("server-count").textContent=guilds.filter(g=>g.canManage).length;
 const base=selectedGuild.settings||{};
 $("welcome-enabled").checked=!!base.welcomeEnabled;
 $("welcome-message").value=base.welcomeMessage||"Welcome {user} to **{server}**! You are member #{count}.";
 $("welcome-embed").checked=base.welcomeEmbed!==false;
 $("automod-enabled").checked=!!base.automodEnabled;
 autoRuleState=base.automodRules||{};renderAutoModRules(autoRuleState);
 $("goodbye-enabled").checked=!!base.goodbyeEnabled;
 $("goodbye-message").value=base.goodbyeMessage||"Goodbye {user}. We hope to see you again!";
 $("goodbye-embed").checked=base.goodbyeEmbed!==false;
 $("autoroles-enabled").checked=!!base.autorolesEnabled;
 $("join-wait-screening").checked=base.joinWaitScreening!==false;
 $("join-delay-enabled").checked=!!base.joinDelayEnabled;
 $("join-delay-seconds").value=base.joinDelaySeconds||10;
 $("welcome-channel").innerHTML='<option value="">Choose a text channel</option>';
 $("goodbye-channel").innerHTML=$("welcome-channel").innerHTML;
 $("join-role-select").innerHTML="";
 $("autoroles-roles").innerHTML="";
 if(!selectedGuild.botPresent){
  $("save-status").textContent="Bot is not in this server yet. Add Vishnu Rajbot to load channels and roles; the control panel is still visible.";
  updateWelcomePreview();return;
 }
 try{
  const [settings,channels,roles]=await Promise.all([api(`/api/guilds/${id}/settings`),api(`/api/guilds/${id}/channels`),api(`/api/guilds/${id}/roles`)]);
  $("welcome-enabled").checked=!!settings.welcomeEnabled;
  $("welcome-message").value=settings.welcomeMessage||"Welcome {user} to **{server}**! You are member #{count}.";
  $("welcome-embed").checked=settings.welcomeEmbed!==false;
  $("automod-enabled").checked=!!settings.automodEnabled;
  autoRuleState=settings.automodRules||{};renderAutoModRules(autoRuleState);
  $("join-wait-screening").checked=settings.joinWaitScreening!==false;
  $("join-delay-enabled").checked=!!settings.joinDelayEnabled;
  $("join-delay-seconds").value=settings.joinDelaySeconds||10;
  $("welcome-channel").innerHTML='<option value="">Choose a text channel</option>'+channels.map(c=>`<option value="${c.id}"># ${escapeHtml(c.name)}</option>`).join("");
  $("welcome-channel").value=settings.welcomeChannelId||"";
  $("goodbye-enabled").checked=!!settings.goodbyeEnabled;
  $("goodbye-message").value=settings.goodbyeMessage||"Goodbye {user}. We hope to see you again!";
  $("goodbye-embed").checked=settings.goodbyeEmbed!==false;
  $("goodbye-channel").innerHTML=$("welcome-channel").innerHTML;
  $("goodbye-channel").value=settings.goodbyeChannelId||"";
  $("join-role-select").innerHTML=roles.map(r=>`<option value="${r.id}">${escapeHtml(r.name)}</option>`).join("");
  [...$("join-role-select").options].forEach(o=>o.selected=(settings.joinRoleIds||[]).includes(o.value));
  $("autoroles-enabled").checked=!!settings.autorolesEnabled;
  $("autoroles-roles").innerHTML=roles.map(r=>`<option value="${r.id}">${escapeHtml(r.name)}</option>`).join("");
  [...$("autoroles-roles").options].forEach(o=>o.selected=(settings.autoroleIds||[]).includes(o.value));
  $("save-status").textContent="";updateWelcomePreview();showPage("welcome");
 }catch(error){
  $("save-status").textContent="Controls opened, but server data could not load: "+error.message;
  updateWelcomePreview();showPage("welcome");console.error("Server controls load failed:",error);
 }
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
 if(!selectedGuild)return;$("automod-status").textContent="Saving…";
 const settings={automodEnabled:$("automod-enabled").checked,automodRules:autoRuleState};
 try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify(settings)});$("automod-status").textContent="Auto Moderation settings saved.";}catch(e){$("automod-status").textContent=e.message;}
});
$("save-goodbye").addEventListener("click",async()=>{if(!selectedGuild)return;$("goodbye-status").textContent="Saving…";try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({goodbyeEnabled:$("goodbye-enabled").checked,goodbyeChannelId:$("goodbye-channel").value,goodbyeMessage:$("goodbye-message").value,goodbyeEmbed:$("goodbye-embed").checked})});$("goodbye-status").textContent="Goodbye settings saved.";}catch(e){$("goodbye-status").textContent=e.message;}});
$("save-autoroles").addEventListener("click",async()=>{if(!selectedGuild)return;$("autoroles-status").textContent="Saving…";try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({autorolesEnabled:$("autoroles-enabled").checked,autoroleIds:[...$("autoroles-roles").selectedOptions].map(o=>o.value)})});$("autoroles-status").textContent="Auto Roles settings saved.";}catch(e){$("autoroles-status").textContent=e.message;}});
function escapeHtml(value){return String(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
init();