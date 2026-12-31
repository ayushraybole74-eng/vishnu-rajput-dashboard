const $ = id => document.getElementById(id);
let selectedGuild = null;
let welcomePreviewAvatarUrl="https://cdn.discordapp.com/embed/avatars/0.png";
let welcomePreviewUsername="New Member";
let guilds = [];
let joinRoleCatalog=[];
let selectedJoinRoleIds=new Set();
let autoRoleCatalog=[];
let selectedAutoRoleIds=new Set();
const moduleInfo = {
 general:["General Settings","Configure dashboard-wide server settings."],
 commands:["Commands","Configure bot commands and their permissions."],
 messages:["Messages","Configure message-related features."],
 branding:["Custom Branding","Configure custom bot branding."],
 social:["Social Notifications","Configure YouTube upload notifications."],
 roleconnections:["Role Connections","Configure linked roles and role connections."],
 goodbye:["Goodbye messages","Configure a farewell channel, message, and embed when a member leaves."],
 autoroles:["Auto Roles","Choose roles that are assigned automatically when members join."],
 reactionroles:["Reaction Roles","Build message-based role menus for your community. This module is not active yet."],
 moderation:["Moderation","Configure moderation actions and staff permissions. The bot-side moderation tools are not active yet."],
 automod:["Auto Moderation","Configure advanced automatic message rules."],
 joinroles:["Join Roles","Configure roles automatically assigned to joining members."],
 logs:["Audit Logs","Choose a channel and record important server activity."],
 leveling:["Leveling System","Configure XP, rank cards and level-up role rewards."],
 custom:["Custom Commands","Create custom replies and shortcuts for your server. Command execution support is not active yet."]
};
const AUTO_RULES=[["spam","Spam","Take actions when a user sends messages too fast."],["channelSpam","Channel spam","Take actions when a user sends messages across multiple channels too fast."],["repeated","Repeated messages","Take actions when a user sends the same message multiple times."],["characters","Characters","Take actions when a user sends messages with too many characters."],["mentions","Mentions","Take actions when a user mentions too many users in a short time."],["attachments","Attachments","Take actions when a user sends too many attachments in a short time."],["emojis","Emojis","Take actions when a user sends too many emojis in a short time."],["lines","Message lines","Take actions when a user sends too many message lines (large messages) in a short time."],["caps","Capitalization","Take actions when a user's message has too many capitalized letters."],["words","Words","Take actions when a user's message includes certain words."],["links","Links","Block URLs, website links and Discord invite links."]];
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
let activeAutoRuleKey=null;
function addRuleCondition(key){
 const defaults={spam:["5 messages in 8 seconds",5],channelSpam:["3 different channels in 10 seconds",3],repeated:["3 repeated messages",3],characters:["Message longer than 1500 characters",1500],mentions:["More than 5 mentions",5],attachments:["More than 4 attachments",4],emojis:["More than 10 emojis",10],lines:["More than 8 lines",8],caps:["More than 75% capital letters",75],words:["blocked-word",1],links:["Block all links (URLs and Discord invites)",1]};
 const [label,threshold]=defaults[key]||["Condition",5];
 activeAutoRuleKey=key;
 $("automod-modal-title").textContent="Add "+(AUTO_RULES.find(x=>x[0]===key)?.[1]||"")+" condition";
 $("automod-condition-label").value=label;
 $("automod-condition-threshold").value=threshold;
 $("automod-condition-threshold").disabled=key==="words"||key==="links";
 $("automod-condition-preview-text").textContent=buildAutoConditionPreview();
 $("automod-condition-modal").classList.remove("hidden");
}
function buildAutoConditionPreview(){
 const key=activeAutoRuleKey,label=$("automod-condition-label")?.value||"this condition",threshold=Number($("automod-condition-threshold")?.value)||1,action=$("automod-condition-action")?.value||"delete";
 const rule=AUTO_RULES.find(x=>x[0]===key)?.[1]||"Rule";
 const actionText=action==="timeout"?"timeout the member":action==="warn"?"send the member a warning":"delete the message";
 return rule+": when "+(key==="words"?"the message contains “"+label+"”":key==="links"?"the message contains a URL, website or Discord invite":"the threshold reaches "+threshold+" ("+label+")")+", "+actionText+".";
}
function closeAutoConditionModal(){$("automod-condition-modal").classList.add("hidden");activeAutoRuleKey=null;}
["automod-condition-label","automod-condition-threshold","automod-condition-action"].forEach(id=>$(id)?.addEventListener("input",()=>{$("automod-condition-preview-text").textContent=buildAutoConditionPreview();}));
$("automod-modal-close")?.addEventListener("click",closeAutoConditionModal);
$("automod-condition-cancel")?.addEventListener("click",closeAutoConditionModal);
$("automod-condition-save")?.addEventListener("click",()=>{
 const key=activeAutoRuleKey;if(!key)return;
 const label=$("automod-condition-label").value.trim(),threshold=key==="words"?1:Number($("automod-condition-threshold").value);
 if(!label||!Number.isFinite(threshold)||threshold<1||(key==="caps"&&threshold>100)){alert("Enter a valid condition and threshold.");return;}
 const cfg=autoRuleState[key]||{enabled:true,conditions:[],excludedRoleIds:[]};
 cfg.enabled=true;cfg.conditions=Array.isArray(cfg.conditions)?cfg.conditions:[];
 if(cfg.conditions.length>=10){alert("Maximum 10 conditions per rule.");return;}
 cfg.conditions.push({label:label.slice(0,100),threshold:Math.min(10000,threshold),action:$("automod-condition-action").value});
 autoRuleState[key]=cfg;renderAutoModRules(autoRuleState);closeAutoConditionModal();
});
document.querySelectorAll("[data-jtab]").forEach(b=>b.addEventListener("click",()=>{
 document.querySelectorAll("[data-jtab]").forEach(x=>x.classList.toggle("active",x===b));
 document.querySelectorAll("[data-jpanel]").forEach(p=>p.classList.toggle("hidden",p.dataset.jpanel!==b.dataset.jtab));
}));
$("save-joinroles").addEventListener("click",async()=>{
 if(!selectedGuild)return;$("joinroles-status").textContent="Saving…";
 try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({joinRoleIds:[...selectedJoinRoleIds],joinWaitScreening:$("join-wait-screening").checked,joinDelayEnabled:$("join-delay-enabled").checked,joinDelaySeconds:Number($("join-delay-seconds").value)||10})});$("joinroles-status").textContent="Join Roles settings saved.";}catch(e){$("joinroles-status").textContent=e.message;}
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
 $("coming-page").classList.toggle("hidden",["overview","welcome","goodbye","autoroles","automod","joinroles","botprofile","social","logs","leveling","leaderboard"].includes(page));
 $("automod-page").classList.toggle("hidden",page!=="automod");
 $("goodbye-page").classList.toggle("hidden",page!=="goodbye");
 $("autoroles-page").classList.toggle("hidden",page!=="autoroles");
 $("joinroles-page").classList.toggle("hidden",page!=="joinroles");
  $("botprofile-page").classList.toggle("hidden",page!=="botprofile");
  $("social-page").classList.toggle("hidden",page!=="social");$("logs-page")?.classList.toggle("hidden",page!=="logs");$("leveling-page")?.classList.toggle("hidden",page!=="leveling");$("leaderboard-page")?.classList.toggle("hidden",page!=="leaderboard");
 const title=page==="welcome"?"Welcome":page==="automod"?"Auto Moderation":page==="joinroles"?"Join Roles":page==="botprofile"?"Server Bot Profile":page==="social"?"Social Notifications":page==="logs"?"Audit Logs":page==="leveling"?"Leveling System":page==="leaderboard"?"Leaderboard":moduleInfo[page]?.[0]||"Overview";
 $("page-title").textContent=title;
 $("heading-title").textContent=title;
 if(page==="leaderboard")loadLeaderboardPage();
 if(moduleInfo[page]){$("coming-title").textContent=moduleInfo[page][0];$("coming-description").textContent=moduleInfo[page][1];}
 document.querySelectorAll(".nav[data-page]").forEach(n=>n.classList.toggle("active",n.dataset.page===page));
}
function showServerSelection(){
 selectedGuild=null;
 document.body.classList.add("server-selecting");
 document.body.classList.remove("dashboard-active");
 $("top-server-name").textContent="Select a server";
 $("page-title").textContent="Select a server";
 $("heading-title").textContent="Your Discord servers";
 document.querySelectorAll(".nav[data-page]").forEach(n=>n.classList.remove("active"));
}
document.querySelectorAll(".nav[data-page]").forEach(button=>button.addEventListener("click",()=>{
 const page=button.dataset.page;
 if(!document.body.classList.contains("logged-in")){document.body.classList.add("logged-out");$("login-panel").scrollIntoView({behavior:"smooth",block:"start"});return;}
 if(!selectedGuild){showServerSelection();return;}
 showPage(page);
}));
$("back").addEventListener("click",showServerSelection);
$("coming-back").addEventListener("click",showServerSelection);
$("automod-back").addEventListener("click",showServerSelection);
$("goodbye-back").addEventListener("click",showServerSelection);
$("autoroles-back").addEventListener("click",showServerSelection);
$("profile-back").addEventListener("click",showServerSelection);
$("social-back").addEventListener("click",showServerSelection);$("logs-back")?.addEventListener("click",showServerSelection);$("leveling-back")?.addEventListener("click",showServerSelection);
$("leaderboard-back")?.addEventListener("click",showServerSelection);
$("refresh").addEventListener("click",loadGuilds);
$("refresh-servers-select").addEventListener("click",loadGuilds);
function renderTopGuildMenu(){
 const host=$("top-guild-list");if(!host)return;
 if(!guilds.length){host.innerHTML='<div class="top-guild-empty">No servers found.</div>';return;}
 host.innerHTML=guilds.map(g=>{
  const icon=g.icon?'<img src="https://cdn.discordapp.com/icons/'+encodeURIComponent(g.id)+'/'+encodeURIComponent(g.icon)+'.png?size=64" alt="">':escapeHtml(String(g.name||"").slice(0,2).toUpperCase());
  const status=!g.canManage?"No access":(g.botPresent?"Bot connected":"Bot not added");
  return '<button type="button" class="top-guild-item '+(g.canManage?'':'disabled')+'" data-top-guild="'+escapeHtml(g.id)+'"><span class="top-guild-item-icon">'+icon+'</span><span class="top-guild-item-copy"><b>'+escapeHtml(g.name)+'</b><small>'+status+'</small></span>'+(selectedGuild&&selectedGuild.id===g.id?'<span class="top-guild-check">✓</span>':'')+'</button>';
 }).join("");
 host.querySelectorAll("[data-top-guild]").forEach(button=>button.addEventListener("click",()=>{
  const id=button.dataset.topGuild;$("top-guild-menu").classList.add("hidden");
  if(!selectedGuild){openGuild(id);return;}
  if(selectedGuild.id!==id)openGuild(id);
 }));
}
if($("top-guild-trigger"))$("top-guild-trigger").addEventListener("click",event=>{
 event.stopPropagation();$("top-guild-menu").classList.toggle("hidden");
});
document.addEventListener("click",event=>{
 const picker=$("top-guild-picker");
 if(picker&&!picker.contains(event.target))$("top-guild-menu").classList.add("hidden");
});
async function init(){
 try{
  const data=await api("/api/me");
  if(data.user){welcomePreviewAvatarUrl=data.user.avatar||"https://cdn.discordapp.com/embed/avatars/0.png";welcomePreviewUsername=data.user.username||"New Member";}
  if(!data.user){document.body.classList.add("logged-out");document.body.classList.remove("logged-in");$("app-content").classList.add("hidden");$("server-login-button").classList.remove("hidden");$("guild-grid").innerHTML='<div class="empty">Login with Discord to load your servers.</div>';return;}
  document.body.classList.remove("logged-out");document.body.classList.add("logged-in");
  showServerSelection();
  $("server-login-button").classList.add("hidden");
  $("app-content").classList.remove("hidden");
  $("user-area").innerHTML=`<div class="profile-chip">${data.user.avatar?`<img src="${data.user.avatar}" alt="">`:`<span class="profile-fallback">${escapeHtml(String(data.user.username||"U").slice(0,1).toUpperCase())}</span>`}<span class="profile-name">${escapeHtml(data.user.username)}</span></div><button class="profile-logout" id="logout" type="button" title="Logout">↪</button>`;
  $("logout").addEventListener("click",async()=>{await api("/auth/logout",{method:"POST"});location.reload();});
  await loadGuilds();
 }catch(error){console.error("Dashboard initialization failed:",error);document.body.classList.add("logged-out");document.body.classList.remove("logged-in");$("app-content").classList.add("hidden");const status=$("login-status");if(status)status.textContent="Dashboard connection failed. Refresh the page and try Discord login again.";}
}
async function loadGuilds(){
 const host=$("guild-grid");
 if(!host)return;
 host.innerHTML='<div class="loading">Loading your servers…</div>';
 try{
  const result=await api("/api/guilds");
  const returnedGuilds=Array.isArray(result)?result:(Array.isArray(result?.guilds)?result.guilds:[]);
  // Ignore malformed entries before any renderer reads guild.id.
  guilds=returnedGuilds.filter(g=>g&&typeof g==="object"&&g.id!=null).map(g=>({...g,id:String(g.id)}));
  const manageable=guilds.filter(g=>g.canManage);
  $("server-count").textContent=manageable.length;
  if(!guilds.length){
   host.innerHTML='<div class="empty">No Discord servers were returned. Log out and sign in again, making sure to approve the server-list permission.</div>';
   return;
  }
  renderGuildCards(guilds);renderTopGuildMenu();
 }catch(error){
  const message=escapeHtml(error.message);
  host.innerHTML=`<div class="empty">Could not load servers: ${message}<br><button class="ghost" id="retry-guilds" type="button">Try again</button></div>`;
  const retry=$("retry-guilds");if(retry)retry.addEventListener("click",loadGuilds);
 }
}
function renderGuildCards(list){
 const host=$("guild-grid");
 list=Array.isArray(list)?list.filter(g=>g&&typeof g==="object"&&g.id!=null):[];
 if(!list.length){host.innerHTML='<div class="empty">No servers match your search.</div>';return;}
 host.innerHTML=list.map(g=>{
   const serverName=String(g.name||"Unknown server");
   const icon=g.icon?`https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=96`:"";
   const status=!g.canManage?"NO MANAGE PERMISSION":(g.botPresent?"BOT CONNECTED":"BOT NOT ADDED");
   const action=!g.canManage?'<span class="guild-action muted">No access</span>':('<button class="guild-action manage-guild" type="button">Open Dashboard <span>→</span></button>'+(!g.botPresent?'<button class="guild-action add-guild" type="button">Add Bot <span>↗</span></button>':''));
   return `<article class="guild-card ${g.canManage?"":"guild-unavailable"}" data-guild-card="${g.id}"><div class="guild-icon">${icon?`<img src="${icon}" alt="">`:escapeHtml(serverName.slice(0,2).toUpperCase())}</div><div class="guild-info"><b>${escapeHtml(serverName)}</b><small>${status}</small></div>${action}</article>`;
  }).join("");
 host.querySelectorAll("[data-guild-card]").forEach(card=>card.addEventListener("click",event=>{
  if(event.target.closest(".add-guild"))return;
  if(!event.target.closest(".manage-guild")&&!card.classList.contains("guild-unavailable"))openGuild(card.dataset.guildCard);
 }));
 host.querySelectorAll(".manage-guild").forEach(button=>button.addEventListener("click",event=>{event.stopPropagation();openGuild(button.closest("[data-guild-card]").dataset.guildCard);}));
 host.querySelectorAll(".add-guild").forEach(button=>button.addEventListener("click",event=>{event.stopPropagation();const id=button.closest("[data-guild-card]").dataset.guildCard;location.href=`/auth/invite?guild_id=${encodeURIComponent(id)}`;}));
}
async function openGuild(id){
 try{
  await openGuildInternal(id);
 }catch(error){
  const status=document.getElementById("save-status");
  if(status)status.textContent="Dashboard loading error: "+(error&&error.message?error.message:String(error));
  console.error("openGuild failed before controls finished:",error);
 }
}
async function openGuildInternal(id){
 selectedGuild=guilds.find(g=>g&&String(g.id)===String(id));if(!selectedGuild)return;
 if(!selectedGuild.canManage){alert("You can see this server, but you need Manage Server or Administrator permission to configure it.");return;}
 document.body.classList.remove("server-selecting");
 document.body.classList.add("dashboard-active");
 $("top-server-name").textContent=selectedGuild.name;
 if($("top-guild-trigger-name"))$("top-guild-trigger-name").textContent=selectedGuild.name;
 renderTopGuildMenu();
 $("selected-name").textContent=selectedGuild.name;
  restoreWelcomeDraft(id);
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
 $("goodbye-embed").checked=base.goodbyeEmbed!==false;fillGoodbyeFields(base.goodbyeImageConfig||{});fillDMWelcome(base);fillLogs(base);fillLeveling(base);
 $("autoroles-enabled").checked=!!base.autorolesEnabled;
 $("join-wait-screening").checked=base.joinWaitScreening!==false;
 $("join-delay-enabled").checked=!!base.joinDelayEnabled;
 $("join-delay-seconds").value=base.joinDelaySeconds||10;
 $("welcome-channel").innerHTML='<option value="">Choose a text channel</option>';
 $("goodbye-channel").innerHTML=$("welcome-channel").innerHTML;
  $("youtube-destination").innerHTML=$("welcome-channel").innerHTML;
  if($("kick-destination"))$("kick-destination").innerHTML=$("welcome-channel").innerHTML;
 $("join-role-options").innerHTML="<p class=\"preview-note\">Loading server roles…</p>";
 const autoRoleHost=$("autorole-role-options");if(autoRoleHost)autoRoleHost.innerHTML="<p class=\"preview-note\">Loading server roles…</p>";
 if(!selectedGuild.botPresent){
  $("save-status").textContent="Bot is not in this server yet. Add Vishnu Rajbot to load channels and roles; the control panel is still visible.";
  updateWelcomePreview();return;
 }
 try{
  const requestWithDeadline=(url,ms)=>Promise.race([
   api(url,{signal:AbortSignal.timeout(ms)}),
   new Promise((_,reject)=>setTimeout(()=>reject(new Error("Request timed out after "+Math.round(ms/1000)+" seconds")),ms+1000))
  ]);
  const results=await Promise.allSettled([
   requestWithDeadline(`/api/guilds/${id}/settings`,12000),
   requestWithDeadline(`/api/guilds/${id}/channels`,40000),
   requestWithDeadline(`/api/guilds/${id}/roles`,12000)
  ]);
  const settings=results[0].status==="fulfilled"?results[0].value:{};
  const channelResult=results[1];
  const channelPayload=channelResult.status==="fulfilled"?channelResult.value:null;
  const channels=Array.isArray(channelPayload)?channelPayload:
    Array.isArray(channelPayload?.channels)?channelPayload.channels:
    Array.isArray(channelPayload?.data)?channelPayload.data:
    Array.isArray(channelPayload?.data?.channels)?channelPayload.data.channels:[];
  const roles=results[2].status==="fulfilled"?(Array.isArray(results[2].value)?results[2].value:(Array.isArray(results[2].value.roles)?results[2].value.roles:[])):[];
  levelRoleCatalog=roles.filter(r=>r&&r.id&&r.name);const rolePick=$("level-role-select");if(rolePick)rolePick.innerHTML='<option value="">Choose a role</option>'+levelRoleCatalog.map(r=>'<option value="'+escapeHtml(r.id)+'">'+escapeHtml(r.name)+'</option>').join("");
  fillLeveling(settings);const roleOpts=levelRoleCatalog.map(r=>'<option value="'+escapeHtml(r.id)+'">'+escapeHtml(r.name)+'</option>').join("");$("level-xp-exclude-roles").innerHTML=roleOpts;setMulti("level-xp-exclude-roles",settings.leveling?.excludeRoles||[]);
  if(channelResult.status==="rejected")console.error("Channel list failed:",channelResult.reason);
  $("welcome-enabled").checked=!!settings.welcomeEnabled;
  $("welcome-message").value=settings.welcomeMessage||"Welcome {user} to **{server}**! You are member #{count}.";
  $("welcome-embed").checked=settings.welcomeEmbed!==false;fillWelcomeEmbedFields(settings.welcomeEmbedConfig||{});
   restoreWelcomeDraft(id);updateWelcomePreview();
  const hasAutoModRules=settings.automodRules&&Object.keys(settings.automodRules).length>0;
  const recommendedAutoModRules={
   spam:{enabled:true,conditions:[{label:"5 messages in 8 seconds",threshold:5,action:"delete"}],excludedRoleIds:[]},
   repeated:{enabled:true,conditions:[{label:"3 repeated messages in 15 seconds",threshold:3,action:"delete"}],excludedRoleIds:[]},
   mentions:{enabled:true,conditions:[{label:"More than 5 user or role mentions",threshold:5,action:"delete"}],excludedRoleIds:[]},
   links:{enabled:true,conditions:[{label:"Block URLs and Discord invites",threshold:1,action:"delete"}],excludedRoleIds:[]},
   caps:{enabled:true,conditions:[{label:"More than 75% capital letters",threshold:75,action:"delete"}],excludedRoleIds:[]}
  };
  autoRuleState=hasAutoModRules?settings.automodRules:recommendedAutoModRules;
  $("automod-enabled").checked=hasAutoModRules?!!settings.automodEnabled:true;
  renderAutoModRules(autoRuleState);
  if(!hasAutoModRules){
   api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({automodEnabled:true,automodRules:autoRuleState})})
    .then(()=>$("save-status").textContent="Recommended Auto Moderation is enabled for this server.")
    .catch(error=>console.warn("Could not enable recommended AutoMod defaults:",error.message));
  }
  $("join-wait-screening").checked=settings.joinWaitScreening!==false;
  $("join-delay-enabled").checked=!!settings.joinDelayEnabled;
  $("join-delay-seconds").value=settings.joinDelaySeconds||10;
  $("welcome-channel").innerHTML='<option value="">Choose a text channel</option>';
   const channelOptions=channels
    .filter(c=>c&&c.id!=null&&typeof c.name==="string"&&c.name.trim())
    .map(c=>({id:String(c.id),name:c.name.trim()}));
   function fillChannelSelect(selectId,selectedId=""){
    const select=$(selectId);if(!select)return;
    select.options.length=0;
    const placeholder=document.createElement("option");
    placeholder.value="";
    placeholder.textContent="Choose a text channel";
    select.appendChild(placeholder);
    for(const channel of channelOptions){
      const option=document.createElement("option");
      option.value=channel.id;
      option.textContent="# "+channel.name;
      select.appendChild(option);
    }
    select.disabled=false;
    select.value=selectedId&&channelOptions.some(channel=>channel.id===String(selectedId))?String(selectedId):"";
   }
   fillChannelSelect("welcome-channel",settings.welcomeChannelId);
   fillChannelSelect("youtube-destination",settings.youtubeDestinationId);
   $("goodbye-enabled").checked=!!settings.goodbyeEnabled;
   $("goodbye-message").value=settings.goodbyeMessage||"Goodbye {user}. We hope to see you again!";
   $("goodbye-embed").checked=settings.goodbyeEmbed!==false;fillGoodbyeFields(settings.goodbyeImageConfig||{});fillDMWelcome(settings);fillLogs(settings);
   fillChannelSelect("goodbye-channel",settings.goodbyeChannelId);fillChannelSelect("logs-channel",settings.logsChannelId);fillChannelSelect("logs-bulk-channel","");updateLogAssigned();
   fillChannelSelect("level-channel",settings.leveling?.channelId||"");fillChannelSelect("level-xp-include-channels", "");fillChannelSelect("level-xp-exclude-channels", "");setMulti("level-xp-include-channels",settings.leveling?.includeChannels||[]);setMulti("level-xp-exclude-channels",settings.leveling?.excludeChannels||[]);fillChannelSelect("kick-destination",settings.kickDestinationId);
   $("youtube-enabled").checked=!!settings.youtubeEnabled;
   $("youtube-channel-url").value=settings.youtubeChannelUrl||"";
   $("youtube-destination").value=settings.youtubeDestinationId||"";
   $("youtube-message").value=settings.youtubeMessage||"📢 **{channel}** uploaded a new video!\n**{video.title}**\n{video.url}";
   updateYouTubePreview();
  $("kick-enabled").checked=!!settings.kickEnabled;$("kick-channel-url").value=settings.kickChannelUrl||"";$("kick-message").value=settings.kickMessage||"🔴 **{channel}** is live on Kick!\\n**{title}**\\n{url}";updateKickPreview();
   joinRoleCatalog=roles;selectedJoinRoleIds=new Set((settings.joinRoleIds||[]).map(String));renderJoinRoleOptions();
  autoRoleCatalog=roles;selectedAutoRoleIds=new Set((settings.autoroleIds||[]).map(String));renderAutoRoleOptions();
  $("autoroles-enabled").checked=!!settings.autorolesEnabled;
  const autoRoleStatus=$("autoroles-status");
  if(autoRoleStatus){
   autoRoleStatus.textContent=autoRoleCatalog.length
    ? "Loaded "+autoRoleCatalog.length+" roles. Select roles and save. The bot role must be above each selected role and have Manage Roles permission."
    : "No assignable roles were returned. Check the bot role permissions and hierarchy.";
  }
  const channelDiagnostic=channelPayload?.diagnostic; const failedRequests=results.map((r,i)=>r.status==="rejected"?["Settings","Channels","Roles"][i]+": "+r.reason.message:null).filter(Boolean); $("save-status").textContent=failedRequests.length?"Some server data failed to load — "+failedRequests.join(" | "):(channelOptions.length?"Loaded "+channelOptions.length+" text channels.":"No text channels returned. "+(channelDiagnostic?"Source: "+channelDiagnostic.source+" · Cache: "+channelDiagnostic.cacheSize+" · Fetch error: "+(channelDiagnostic.fetchError||"none"):"No diagnostic received."));updateWelcomePreview();showPage("welcome");
 }catch(error){
  $("save-status").textContent="Controls opened, but server data could not load: "+error.message;
  updateWelcomePreview();showPage("welcome");console.error("Server controls load failed:",error);
 }
}
function currentSettings(){return{welcomeEnabled:$("welcome-enabled").checked,welcomeChannelId:$("welcome-channel").value,welcomeMessage:$("welcome-message").value,welcomeEmbed:$("welcome-embed").checked,welcomeEmbedConfig:{author:$("welcome-author").value,authorIcon:$("welcome-author-icon").value,title:$("welcome-title").value,color:$("welcome-color").value,thumbnail:$("welcome-thumbnail").value,image:$("welcome-image").value,dynamicImageEnabled:$("welcome-dynamic-enabled").checked,dynamicImageBackground:$("welcome-dynamic-background").value,dynamicImageDesign:readDynamicDesign(),footer:$("welcome-footer").value,footerIcon:$("welcome-footer-icon").value,timestamp:$("welcome-timestamp").checked}};}
const WELCOME_VARIABLES=[
 ["${usermention}","Mention the joining member"],["${userid}","Member's Discord ID"],["${username}","Member's username"],["${userdisplayname}","Member's server display name"],["${usercreatedat}","Account creation date"],["${userjoinedtimestamp}","Join time as a Unix timestamp"],["${userjoinedat}","Join date and time"],["${useravatar}","Member avatar image URL"],["${guildname}","Server name"],["${guildid}","Server ID"],["${guildicon}","Server icon image URL"],["${guildmembercount}","Current server member count"],["${guildvanitycode}","Server vanity invite code"],["${guildowner}","Server owner's user ID"],["${guildcreatedat}","Server creation date"],["${guildboostcount}","Server boost count"],["${guildboostlevel}","Server boost level"],["${channelname}","Welcome channel name"],["${channelid}","Welcome channel ID"],["{user}","Legacy member mention"],["{server}","Legacy server name"],["{count}","Legacy member count"]
];
function renderWelcomeVariables(){
 const host=$("welcome-variable-list");if(!host)return;const query=($("welcome-variable-search")?.value||"").toLowerCase();
 host.innerHTML=WELCOME_VARIABLES.filter(([v,d])=>(v+" "+d).toLowerCase().includes(query)).map(([v,d])=>'<button type="button" class="welcome-variable" data-variable="'+v.replace(/"/g,"&quot;")+'"><code>'+v+'</code><small>'+d+'</small></button>').join("");
 host.querySelectorAll("[data-variable]").forEach(button=>button.addEventListener("click",()=>{const field=$("welcome-message"),value=button.dataset.variable,start=field.selectionStart,end=field.selectionEnd;field.value=field.value.slice(0,start)+value+field.value.slice(end);field.focus();field.setSelectionRange(start+value.length,start+value.length);updateWelcomePreview();}));
}
$("welcome-variable-search")?.addEventListener("input",renderWelcomeVariables);renderWelcomeVariables();
let customDynamicLayers=[];let selectedCustomLayerId=null;
function alignmentX(value){return value==="left"?22:value==="right"?78:50;}
function readVisualStyle(prefix){const v=k=>$(prefix+"-"+k)?.value;return {layout:v("layout")||"classic",fontFamily:v("font-family")||"Anton",avatarShape:v("avatar-shape")||"circle",avatarSize:Number(v("avatar-size")??164),fontSize:Number(v("font-size")??48),outputMode:v("output-mode")||"automatic",backgroundColor:v("background-color")||"#243c63",overlayColor:v("overlay-color")||"#080c1c",overlayOpacity:Number(v("overlay-opacity")??42),titleColor:v("title-color")||"#ffffff",usernameColor:v("username-color")||"#ffffff",messageColor:v("message-color")||"#ffffff",avatarRingColor:v("avatar-ring-color")||"#ffffff",headingText:v("heading-text")||""};}
function fillVisualStyle(prefix,d={}){const values={"layout":d.layout||"classic","font-family":d.fontFamily||"Anton","avatar-shape":d.avatarShape||"circle","avatar-size":String(d.avatarSize??164),"font-size":String(d.fontSize??48),"output-mode":d.outputMode||"automatic","background-color":d.backgroundColor||"#243c63","overlay-color":d.overlayColor||"#080c1c","overlay-opacity":String(d.overlayOpacity??42),"title-color":d.titleColor||"#ffffff","username-color":d.usernameColor||"#ffffff","message-color":d.messageColor||"#ffffff","avatar-ring-color":d.avatarRingColor||"#ffffff","heading-text":d.headingText||""};for(const [k,v] of Object.entries(values)){const el=$(prefix+"-"+k);if(el)el.value=v;}const r=$(prefix+"-overlay-opacity"),o=$(prefix+"-overlay-opacity-value");if(r&&o)o.textContent=r.value+"%";}
function readDynamicDesign(){const v=readVisualStyle("welcome-style");const x=id=>alignmentX($(id)?.value||"center");return {showAvatar:$("dynamic-show-avatar")?.checked!==false,showUsername:$("dynamic-show-username")?.checked!==false,showWelcomeText:$("dynamic-show-welcome-text")?.checked!==false,showMemberCount:$("dynamic-show-member-count")?.checked!==false,avatarX:x("dynamic-align-avatar"),avatarY:29,usernameX:x("dynamic-align-username"),usernameY:53,welcomeX:x("dynamic-align-welcome"),welcomeY:69,memberCountX:x("dynamic-align-member-count"),memberCountY:84,...v};}
function fillDynamicDesign(d={}){for(const [id,key] of [["dynamic-show-avatar","showAvatar"],["dynamic-show-username","showUsername"],["dynamic-show-welcome-text","showWelcomeText"],["dynamic-show-member-count","showMemberCount"]])if($(id))$(id).checked=d[key]!==false;for(const [id,key] of [["dynamic-align-avatar","avatarX"],["dynamic-align-username","usernameX"],["dynamic-align-welcome","welcomeX"],["dynamic-align-member-count","memberCountX"]])if($(id)){const x=Number(d[key]??50);$(id).value=x<36?"left":x>64?"right":"center";}fillVisualStyle("welcome-style",d);}
function updateDynamicEditorPreview(){
 const val=id=>$(id)?.value,show=id=>$(id)?.checked!==false,preview=$("dynamic-editor-preview");
 if(!preview)return;
 const bg=(val("welcome-dynamic-background")||"").trim(),ok=/^https?:\/\//i.test(bg);
 preview.style.backgroundImage=ok?"linear-gradient(90deg,#050a1940,#050a1940),url("+JSON.stringify(bg)+")":"linear-gradient(120deg,#243c63,#4267a6 55%,#17243a)";
 const sh=$("dynamic-editor-shape"),type=val("dynamic-shape-type")||"none",sz=Number(val("dynamic-shape-size"))||180;
 if(sh){sh.style.display=type==="none"?"none":"block";sh.style.width=sz/12+"%";sh.style.height=sz/12+"%";sh.style.left=(Number(val("dynamic-shape-x"))||15)+"%";sh.style.top=(Number(val("dynamic-shape-y"))||50)+"%";sh.style.background=val("dynamic-shape-color")||"#5865f2";sh.style.borderRadius=type==="circle"?"50%":type==="rounded"?"18px":"0";}
 const place=(id,key,dy)=>{const el=$(id);if(!el)return;el.style.display=show("dynamic-show-"+key)?"block":"none";el.style.left=(Number(val("dynamic-"+key+"-x"))||50)+"%";el.style.top=(Number(val("dynamic-"+key+"-y"))||dy)+"%";};
 place("dynamic-editor-avatar","avatar",34);
 const avatar=$("dynamic-editor-avatar");if(avatar){avatar.style.width=(Number(val("dynamic-avatar-size"))||164)/12+"%";avatar.style.borderRadius=val("dynamic-avatar-shape")==="circle"?"50%":val("dynamic-avatar-shape")==="rounded"?"18px":"0";}
 place("dynamic-editor-main","display-name",70);const main=$("dynamic-editor-main");if(main)main.style.fontSize=(Number(val("dynamic-display-name-size"))||48)/3+"px";
 place("dynamic-editor-username","username",82);const username=$("dynamic-editor-username");if(username)username.style.fontSize=(Number(val("dynamic-username-size"))||24)/3+"px";
 place("dynamic-editor-server-name","server-name",12);const serverName=$("dynamic-editor-server-name");if(serverName){serverName.textContent=selectedGuild?.name||"Your Server";serverName.style.fontSize=(Number(val("dynamic-server-name-size"))||30)/3+"px";}
 place("dynamic-editor-server-icon","server-icon",12);const serverIcon=$("dynamic-editor-server-icon");if(serverIcon)serverIcon.style.width=(Number(val("dynamic-server-icon-size"))||72)/12+"%";
 place("dynamic-editor-count","member-count",92);const count=$("dynamic-editor-count");if(count)count.style.fontSize=(Number(val("dynamic-member-count-size"))||22)/3+"px";
 const render=v=>String(v||"").replace(/\$\{userdisplayname\}/g,"New Member").replace(/\$\{username\}/g,"NewMember").replace(/\$\{guildname\}/g,selectedGuild?.name||"Your Server").replace(/\$\{guildmembercount\}/g,String(selectedGuild?.memberCount||1));
 if(main)main.textContent=render(val("dynamic-main-text")||"New Member");
 if(username)username.textContent=render("${username}");
 const subtitle=$("dynamic-editor-subtitle");if(subtitle)subtitle.textContent=render(val("dynamic-subtitle")||"Welcome to ${guildname}");
 if(count)count.textContent=render(val("dynamic-count-text")||"MEMBER #${guildmembercount}");
 ["dynamic-editor-main","dynamic-editor-username","dynamic-editor-server-name","dynamic-editor-subtitle","dynamic-editor-count"].forEach(id=>{const el=$(id);if(!el)return;el.style.color=val("dynamic-text-color")||"#fff";el.style.textAlign=val("dynamic-text-align")||"center";el.style.fontFamily=val("dynamic-font-family")||"sans-serif";});
 if(typeof renderCustomLayerPreview==="function")renderCustomLayerPreview();
}
 
function selectedCustomLayer(){return customDynamicLayers.find(x=>x.id===selectedCustomLayerId)||null;}
function renderCustomLayerEditor(){
 const list=$("custom-layer-list"),editor=$("custom-layer-editor");if(!list||!editor)return;
 list.innerHTML=customDynamicLayers.length?customDynamicLayers.map(x=>'<button type="button" class="custom-layer-item '+(x.id===selectedCustomLayerId?'active':'')+'" data-layer-id="'+escapeHtml(x.id)+'"><span><b>'+escapeHtml(x.type.toUpperCase())+'</b> · '+escapeHtml((x.content||x.shape||"Shape").slice(0,34))+'</span><small>'+(x.visible?'Visible':'Hidden')+'</small></button>').join(''):'<p class="preview-note">No custom elements yet. Add your first element above.</p>';
 const layer=selectedCustomLayer();editor.classList.toggle("hidden",!layer);if(!layer)return;
 $("custom-layer-content").value=layer.content;$("custom-layer-color").value=layer.color;$("custom-layer-size").value=layer.size;$("custom-layer-x").value=layer.x;$("custom-layer-y").value=layer.y;$("custom-layer-shape").value=layer.shape;
 $("custom-layer-content").placeholder=layer.type==="image"?"Paste a static PNG, JPG or WEBP image URL":layer.type==="shape"?"Optional label":"Enter your text";
 $("custom-layer-content").parentElement.querySelector("label").textContent=layer.type==="image"?"STATIC IMAGE URL":layer.type==="shape"?"OPTIONAL LABEL":"TEXT";
 $("custom-layer-shape").closest(".field").style.display=layer.type==="shape"?"block":"none";
 $("custom-layer-color").closest(".field").style.display=layer.type==="image"?"none":"block";
 $("custom-layer-toggle").textContent=layer.visible?"Hide layer":"Show layer";
}
function renderCustomLayerPreview(){
 const host=$("custom-layer-preview-host");if(!host)return;host.innerHTML="";
 for(const layer of customDynamicLayers){let node;
  if(layer.type==="image"){node=document.createElement("img");node.src=layer.content;node.alt="Custom image layer";}
  else {node=document.createElement(layer.type==="shape"?"div":"span");if(layer.type==="shape"){node.className="custom-layer-preview custom-shape";node.style.borderRadius=layer.shape==="circle"?"50%":layer.shape==="rounded"?"14px":"0";node.style.width=(layer.size/12)+"%";node.style.height=(layer.size/12)+"%";node.style.background=layer.color;}else{node.textContent=previewCustomVariables(layer.content);node.style.fontSize=(layer.size/3)+"px";node.style.color=layer.color;node.style.fontWeight="800";node.style.whiteSpace="pre-wrap";}}
  node.classList.add("custom-layer-preview");if(!layer.visible)node.classList.add("hidden-layer");if(layer.id===selectedCustomLayerId)node.classList.add("selected");
  node.dataset.customLayerId=layer.id;node.style.left=layer.x+"%";node.style.top=layer.y+"%";if(layer.type==="image"){node.style.width=(layer.size/12)+"%";node.style.height="auto";}
  host.appendChild(node);
 }
}
function previewCustomVariables(s){return String(s||"").replace(/\$\{userdisplayname\}/g,"New Member").replace(/\$\{username\}/g,"NewMember").replace(/\$\{guildname\}/g,selectedGuild?.name||"Your Server").replace(/\$\{guildmembercount\}/g,String(selectedGuild?.memberCount||1));}
function addCustomLayer(type){if(customDynamicLayers.length>=30){$("dynamic-image-status").textContent="Maximum 30 custom layers reached.";return;}const layer={id:"custom-"+Date.now()+"-"+Math.random().toString(36).slice(2,6),type,content:type==="text"?"New text":type==="image"?"https://": "",color:"#ffffff",size:type==="shape"?180:type==="image"?120:42,x:50,y:50,shape:"rounded",visible:true};customDynamicLayers.push(layer);selectedCustomLayerId=layer.id;renderCustomLayerEditor();updateDynamicEditorPreview();$("custom-layer-content")?.focus();}
function updateSelectedCustomLayer(){const layer=selectedCustomLayer();if(!layer)return;layer.content=$("custom-layer-content").value.slice(0,500);layer.color=$("custom-layer-color").value;layer.size=Math.max(8,Math.min(500,Number($("custom-layer-size").value)||42));layer.x=Math.max(0,Math.min(100,Number($("custom-layer-x").value)||0));layer.y=Math.max(0,Math.min(100,Number($("custom-layer-y").value)||0));layer.shape=$("custom-layer-shape").value;renderCustomLayerEditor();updateDynamicEditorPreview();}
$("add-custom-text")?.addEventListener("click",()=>addCustomLayer("text"));
$("add-custom-image")?.addEventListener("click",()=>addCustomLayer("image"));
$("add-custom-shape")?.addEventListener("click",()=>addCustomLayer("shape"));
$("custom-layer-list")?.addEventListener("click",e=>{const item=e.target.closest("[data-layer-id]");if(item){selectedCustomLayerId=item.dataset.layerId;renderCustomLayerEditor();renderCustomLayerPreview();}});
["custom-layer-content","custom-layer-color","custom-layer-size","custom-layer-x","custom-layer-y","custom-layer-shape"].forEach(id=>$(id)?.addEventListener("input",updateSelectedCustomLayer));
$("custom-layer-toggle")?.addEventListener("click",()=>{const l=selectedCustomLayer();if(l){l.visible=!l.visible;renderCustomLayerEditor();updateDynamicEditorPreview();}});
$("custom-layer-delete")?.addEventListener("click",()=>{customDynamicLayers=customDynamicLayers.filter(x=>x.id!==selectedCustomLayerId);selectedCustomLayerId=customDynamicLayers[0]?.id||null;renderCustomLayerEditor();updateDynamicEditorPreview();});
(function enableCustomLayerDragging(){const stage=$("dynamic-editor-preview");if(!stage)return;let active=null,activeNode=null;stage.addEventListener("pointerdown",e=>{const node=e.target.closest("[data-custom-layer-id]");if(!node)return;selectedCustomLayerId=node.dataset.customLayerId;active=selectedCustomLayer();activeNode=node;if(!active)return;renderCustomLayerEditor();node.setPointerCapture?.(e.pointerId);e.preventDefault();});stage.addEventListener("pointermove",e=>{if(!active||!activeNode)return;const r=stage.getBoundingClientRect();let x=Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y=Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100));const sx=Math.abs(x-50)<=4,sy=Math.abs(y-50)<=4;if(sx)x=50;if(sy)y=50;stage.classList.toggle("snap-center-x",sx);stage.classList.toggle("snap-center-y",sy);active.x=Math.round(x);active.y=Math.round(y);activeNode.style.left=active.x+"%";activeNode.style.top=active.y+"%";$("custom-layer-x").value=active.x;$("custom-layer-y").value=active.y;});const stop=()=>{if(!active)return;active=null;activeNode=null;stage.classList.remove("snap-center-x","snap-center-y");renderCustomLayerEditor();renderCustomLayerPreview();saveWelcomeDraft?.();};stage.addEventListener("pointerup",stop);stage.addEventListener("pointercancel",stop);})();

function renderKoyaStyleImagePreview(prefix,kind){
 const clampPreview=(v,min,max,fallback)=>Math.max(min,Math.min(max,Number.isFinite(Number(v))?Number(v):fallback));
 const panel=$(prefix+"-dynamic-preview");if(!panel)return;
 const enabled=!!$(prefix+"-dynamic-enabled")?.checked;
 panel.classList.toggle("hidden",!enabled);if(!enabled)return;
 const bg=($(prefix+"-dynamic-background")?.value||"").trim(),safeBg=/^https?:/i.test(bg);
 const d=kind==="welcome"?readDynamicDesign():readGoodbyeDesign();
 const opacity=Math.max(0,Math.min(100,Number(d.overlayOpacity??42)))/100,overlay=d.overlayColor||"#080c1c";
 panel.style.aspectRatio="16 / 9";panel.style.minHeight="0";panel.style.width="100%";panel.style.padding="0";panel.style.containerType="inline-size";
 panel.style.backgroundColor=d.backgroundColor||"#243c63";
 panel.style.backgroundImage=safeBg
  ?"linear-gradient("+overlayHexToRgba(overlay,opacity)+","+overlayHexToRgba(overlay,Math.max(0,opacity*.38))+"),url("+JSON.stringify(bg)+")"
  :"linear-gradient(120deg,"+(d.backgroundColor||"#243c63")+",#4267a6 55%,#17243a)";
 panel.style.backgroundSize="cover";panel.style.backgroundPosition="center";
 const content=panel.querySelector(".dynamic-preview-content");
 if(content){content.style.position="absolute";content.style.inset="0";content.style.width="100%";content.style.height="100%";content.style.display="block";content.style.margin="0";content.style.padding="0";}
 const avatar=panel.querySelector(".dynamic-preview-avatar"),username=panel.querySelector(".dynamic-preview-name"),heading=panel.querySelector(".dynamic-preview-welcome"),count=panel.querySelector(".dynamic-preview-count");
 const layout=d.layout||"classic";
 // Koya-style compact compositions. Layout buttons control the actual positions;
 // per-element alignment dropdowns must not override the selected layout.
 const positions=layout==="left"
  ?{avatar:[23,50],username:[62,43],welcome:[62,53],count:[62,63]}
  :layout==="right"
   ?{avatar:[77,50],username:[38,43],welcome:[38,53],count:[38,63]}
   :layout==="text"
    ?{avatar:[50,34],username:[50,81],welcome:[50,69],count:[50,91]}
    :{avatar:[50,34],username:[50,81],welcome:[50,69],count:[50,91]};
 const place=(el,key,show,savedKey=key)=>{
  if(!el)return;
  const [layoutX,layoutY]=positions[key];
  const x=layoutX;
  const y=layoutY;
  const safeX=Math.max(12,Math.min(88,x));
  el.style.display=show===false?"none":"block";
  el.style.position="absolute";el.style.left=safeX+"%";el.style.top=Math.max(8,Math.min(92,y))+"%";
  el.style.transform="translate(-50%,-50%)";el.style.boxSizing="border-box";
  el.style.maxWidth=(safeX<36||safeX>64?"42%":"88%");
  el.style.width="max-content";el.style.whiteSpace="normal";el.style.overflowWrap="anywhere";
  el.style.textAlign=safeX<36?"left":safeX>64?"right":"center";
 };
 place(avatar,"avatar",d.showAvatar);
 place(username,"username",d.showUsername);
 place(heading,"welcome",d.showWelcomeText);
 place(count,"count",d.showMemberCount,"memberCount");
 if(avatar){
  const avatarSizeCqw=clampPreview(d.avatarSize,60,220,164)/10;
  avatar.src=welcomePreviewAvatarUrl;avatar.style.width=avatarSizeCqw+"cqw";
  avatar.style.height="auto";avatar.style.aspectRatio="1";avatar.style.objectFit="cover";avatar.style.display="block";avatar.style.boxSizing="border-box";
  avatar.style.borderRadius=d.avatarShape==="square"?"0":d.avatarShape==="rounded"?"20%":"50%";
  avatar.style.border=(avatarSizeCqw*.045)+"cqw solid "+(d.avatarRingColor||"#ffffff");avatar.style.boxShadow="0 .21cqw .94cqw rgba(0,0,0,.45)";
 }
 const baseTextColor=d.textColor||d.fontColor||"#ffffff";
 const fontScale=clampPreview(d.fontSize,18,90,48)/48;
 if(username){username.textContent=welcomePreviewUsername||"NewMember";username.style.fontFamily=d.fontFamily||"Anton";username.style.fontWeight="900";username.style.fontSize=(clampPreview(d.usernameSize,12,72,50.4)*fontScale/12)+"cqw";username.style.lineHeight="1";username.style.letterSpacing=".015em";username.style.textTransform="uppercase";username.style.textShadow="0 .16cqw .42cqw rgba(0,0,0,.55)";username.style.color=d.usernameColor||baseTextColor;}
 if(heading){heading.textContent=d.headingText||(kind==="welcome"?"WELCOME TO THE SERVER":"GOODBYE FROM THE SERVER");heading.style.fontFamily=d.fontFamily||"Anton";heading.style.fontWeight="900";heading.style.fontSize=(clampPreview(d.welcomeSize,12,64,64.8)*fontScale/12)+"cqw";heading.style.lineHeight="1";heading.style.letterSpacing=".005em";heading.style.textTransform="uppercase";heading.style.textShadow="0 .16cqw .52cqw rgba(0,0,0,.6)";heading.style.color=d.titleColor||d.messageColor||baseTextColor;}
 if(count){count.textContent=kind==="welcome"?"MEMBER #"+(selectedGuild?.memberCount||1):"MEMBER LEFT";count.style.fontFamily=d.fontFamily||"Anton";count.style.fontWeight="800";count.style.fontSize=(clampPreview(d.memberCountSize,10,48,33.6)*fontScale/12)+"cqw";count.style.lineHeight="1";count.style.letterSpacing=".04em";count.style.textTransform="uppercase";count.style.textShadow="0 .1cqw .42cqw rgba(0,0,0,.55)";count.style.color=d.messageColor||baseTextColor;}
}
function overlayHexToRgba(hex,alpha){const m=/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex||"");return m?"rgba("+parseInt(m[1],16)+","+parseInt(m[2],16)+","+parseInt(m[3],16)+","+alpha+")":"rgba(8,12,28,"+alpha+")";}
function updateDynamicImagePreview(){renderKoyaStyleImagePreview("welcome","welcome");}
function updateGoodbyeImagePreview(){renderKoyaStyleImagePreview("goodbye","goodbye");}
function bindGalleryImageFallbacks(root,category){
 if(!root)return;
 const claimedFallbacks=new Set();
 root.querySelectorAll('img[data-gallery-image]').forEach(img=>{
  const item=LEVEL_GALLERY.find(x=>x.id===img.dataset.galleryImage);if(!item)return;
  // In the All view, keep fallback images within each card's own category.
  const fallbackCategory=category==="all"?item.cat:category;
  const pool=LEVEL_GALLERY.filter(x=>x.cat===fallbackCategory&&x.url&&x.url.startsWith("https://"));
  const tried=new Set([img.getAttribute('src')||img.src]);
  let shardAttempts=0;
  const showImage=()=>{img.style.display='';const art=img.closest('.shared-gallery-art,.level-image-tile');if(art)art.classList.remove('gallery-image-fallback');};
  img.addEventListener('load',showImage);
  img.addEventListener('error',()=>{
   // Alpha Coders uses numbered image CDN hosts. Retry the same original file first.
   const current=img.getAttribute('src')||img.src;
   if(current.startsWith("https://images")&&current.includes(".alphacoders.com/")&&shardAttempts<10){
    const path=current.substring(current.indexOf(".com/")+5);
    const hosts=[...Array.from({length:9},(_,i)=>'https://images'+(i+1)+'.alphacoders.com/'),'https://images.alphacoders.com/'];
    while(shardAttempts<hosts.length){
     const candidate=hosts[shardAttempts++]+path;
     if(!tried.has(candidate)){tried.add(candidate);img.src=candidate;return;}
    }
   }
   // If the source itself is unavailable, use a different real image from this
   // same gallery category. Each fallback is claimed once so cards don't repeat.
   const next=pool.find(x=>x.id!==item.id&&!tried.has(x.url)&&!claimedFallbacks.has(x.url));
   if(next){
    claimedFallbacks.add(next.url);tried.add(next.url);
    img.dataset.resolvedFallback='true';
    img.src=next.url;
    return;
   }
   img.style.display='none';
   const thumb=img.closest('.koya-gallery-thumb');
   if(thumb)thumb.innerHTML='<span class="koya-gallery-preview-failed">Preview unavailable</span>';
   const art=img.closest('.shared-gallery-art,.level-image-tile');
   if(art)art.classList.add('gallery-image-fallback');
  });
 });
}
const GALLERY_CATEGORY_LABELS={fantasy:"Fantasy",cute:"Cute",seasons:"Seasons","city-night":"City and night",space:"Space",games:"Video games",movies:"Movies and series",discord:"Discord",landscapes:"Landscapes",anime:"Anime",gradients:"Gradients"};
function openKoyaImagePicker({inputId,previewFn,onSelect,excludeNaruto=false,title="Choose an image"}={}){
 const old=document.querySelector(".koya-gallery-backdrop");if(old)old.remove();
 const input=$(inputId);if(!input)return;
 const categoryOrder=["fantasy","cute","seasons","city-night","space","games","movies","discord","landscapes","anime","gradients"];
 const cats=categoryOrder; // Keep every gallery category visible, including categories still being populated.
 const firstCat="all";
 const categoryTabs=["all",...cats];
 const backdrop=document.createElement("div");backdrop.className="koya-gallery-backdrop";
 backdrop.innerHTML='<section class="koya-gallery-dialog" role="dialog" aria-modal="true" aria-label="'+escapeHtml(title)+'"><header class="koya-gallery-header"><div><b>'+escapeHtml(title)+'</b><small>Choose a background image</small></div><button type="button" class="koya-gallery-close" aria-label="Close image gallery">×</button></header><nav class="koya-gallery-categories" aria-label="Image categories"></nav><nav class="koya-gallery-subcategories" aria-label="City image filters" hidden></nav><div class="koya-gallery-tools"><input class="koya-gallery-search" type="search" placeholder="Search images…"><span class="koya-gallery-count"></span></div><div class="koya-gallery-results"></div></section>';
 document.body.appendChild(backdrop);
 const dialog=backdrop.querySelector(".koya-gallery-dialog"),nav=backdrop.querySelector(".koya-gallery-categories"),subnav=backdrop.querySelector(".koya-gallery-subcategories"),grid=backdrop.querySelector(".koya-gallery-results"),search=backdrop.querySelector(".koya-gallery-search"),count=backdrop.querySelector(".koya-gallery-count");
 let activeCat=firstCat,activeSubcat="all";
 const close=()=>{document.removeEventListener("keydown",onKey);backdrop.remove();};
 const onKey=e=>{if(e.key==="Escape")close();};
 document.addEventListener("keydown",onKey);
 backdrop.addEventListener("click",e=>{if(e.target===backdrop)close();});
 backdrop.querySelector(".koya-gallery-close").addEventListener("click",close);
 nav.innerHTML=categoryTabs.map(cat=>{
  const total=cat==="all"?LEVEL_GALLERY.filter(x=>x.url).length:LEVEL_GALLERY.filter(x=>x.cat===cat&&x.url).length;
  const label=cat==="all"?"All images":(GALLERY_CATEGORY_LABELS[cat]||cat);
  return '<button type="button" data-koya-cat="'+cat+'">'+escapeHtml(label)+' <span>'+total+'</span></button>';
 }).join("");
 const renderSubcategories=()=>{
  const cityItems=LEVEL_GALLERY.filter(x=>x.cat==="city-night"&&x.url);
  subnav.hidden=activeCat!=="city-night";
  if(subnav.hidden){subnav.innerHTML="";activeSubcat="all";return;}
  const options=[["all","All city"],["day","Day city"],["night","Night city"]];
  subnav.innerHTML=options.map(([key,label])=>{const total=key==="all"?cityItems.length:cityItems.filter(x=>x.subcat===key).length;return '<button type="button" data-koya-subcat="'+key+'">'+label+' <span>'+total+'</span></button>';}).join("");
  subnav.querySelectorAll("[data-koya-subcat]").forEach(btn=>{btn.classList.toggle("selected",btn.dataset.koyaSubcat===activeSubcat);btn.addEventListener("click",()=>{activeSubcat=btn.dataset.koyaSubcat;renderSubcategories();render();});});
 };
 const render=()=>{
  const query=(search.value||"").trim().toLowerCase(),seen=new Set();
  const items=LEVEL_GALLERY.filter(x=>(activeCat==="all"||x.cat===activeCat)&&(activeCat!=="city-night"||activeSubcat==="all"||x.subcat===activeSubcat)&&x.url&&!seen.has(x.url)&&seen.add(x.url)&&(!query||(x.name+" "+x.url+" "+(GALLERY_CATEGORY_LABELS[x.cat]||x.cat)).toLowerCase().includes(query)));
  count.textContent=items.length+" images"+(query?" found":"");
  grid.innerHTML=items.map(x=>'<button type="button" class="koya-gallery-item'+(input.value.trim()===x.url?' selected':'')+'" data-koya-image="'+escapeHtml(x.id)+'" title="'+escapeHtml(x.name)+'"><span class="koya-gallery-thumb"><img data-gallery-image="'+escapeHtml(x.id)+'" src="'+x.url+'" alt="'+escapeHtml(x.name)+'" loading="lazy"></span><span class="koya-gallery-item-name">'+escapeHtml(x.name)+'</span></button>').join("")||'<p class="koya-gallery-empty">No images found in this category.</p>';
  bindGalleryImageFallbacks(grid,activeCat);
  grid.querySelectorAll("[data-koya-image]").forEach(btn=>btn.addEventListener("click",()=>{
   const item=LEVEL_GALLERY.find(x=>x.id===btn.dataset.koyaImage);if(!item)return;
   const image=btn.querySelector("img"),url=image?.getAttribute("src")||item.url;
   input.value=url;
   
   if(typeof onSelect==="function")onSelect(item,url);
   if(typeof previewFn==="function")previewFn();
   updateDynamicImagePreview();updateGoodbyeImagePreview();
   const launcher=document.querySelector('[data-koya-picker-for="'+inputId+'"]');
   if(launcher){launcher.dataset.selectedUrl=url;const preview=launcher.querySelector(".koya-gallery-launcher-preview");if(preview)preview.innerHTML='<img src="'+url+'" alt="Selected background">';}
   close();
  }));
 };
 nav.querySelectorAll("[data-koya-cat]").forEach(btn=>btn.addEventListener("click",()=>{activeCat=btn.dataset.koyaCat;activeSubcat="all";nav.querySelectorAll("button").forEach(x=>x.classList.toggle("selected",x===btn));search.value="";renderSubcategories();render();}));
 nav.querySelector('[data-koya-cat="'+activeCat+'"]')?.classList.add("selected");
 renderSubcategories();
 search.addEventListener("input",render);
 render();
}
function renderGalleryLauncher(host,inputId,previewFn,onSelect,excludeNaruto=false){
 if(!host)return;
 const input=$(inputId),url=(input?.value||"").trim();
 host.innerHTML='<button type="button" class="koya-gallery-launcher-button" data-koya-picker-for="'+inputId+'"><span class="koya-gallery-launcher-preview">'+(url?'<img src="'+url+'" alt="Selected background">':'<span class="koya-gallery-placeholder">▧</span>')+'</span><span class="koya-gallery-launcher-copy"><b>Select Image</b><small>Open image gallery</small></span><span class="koya-gallery-launcher-arrow">⌄</span></button>';
 host.querySelector("button").addEventListener("click",()=>openKoyaImagePicker({inputId,previewFn,onSelect,excludeNaruto,title:inputId==="level-background-image"?"Choose Level Up image":inputId==="welcome-dynamic-background"?"Choose Welcome background":inputId==="goodbye-dynamic-background"?"Choose Goodbye background":"Choose background image"}));
}
function renderSharedImagePicker(hostId,inputId,previewFn){
 renderGalleryLauncher($(hostId),inputId,previewFn);
}

function fillWelcomeEmbedFields(config={}) {
 renderSharedImagePicker('welcome-image-gallery','welcome-dynamic-background',updateDynamicImagePreview);
 const values={
  "welcome-author":config.author||"",
  "welcome-author-icon":config.authorIcon||"",
  "welcome-title":config.title||"",
  "welcome-color":/^#[0-9a-fA-F]{6}$/.test(config.color||"")?config.color:"#5865F2",
  "welcome-thumbnail":config.thumbnail||"",
  "welcome-image":config.image||"",
  "welcome-footer":config.footer||"",
  "welcome-footer-icon":config.footerIcon||""
 };
 for(const [id,value] of Object.entries(values)){const field=$(id);if(field)field.value=value;}
 const timestamp=$("welcome-timestamp");if(timestamp)timestamp.checked=config.timestamp!==false;
 const dynEnabled=$("welcome-dynamic-enabled");if(dynEnabled)dynEnabled.checked=!!config.dynamicImageEnabled;
 const dynBg=$("welcome-dynamic-background");if(dynBg)dynBg.value=config.dynamicImageBackground||"";
 fillDynamicDesign(config.dynamicImageDesign||{});updateDynamicImagePreview();
 renderSharedImagePicker("welcome-image-gallery","welcome-dynamic-background",updateDynamicImagePreview);
 updateWelcomePreview();
}
function updateWelcomePreview(){
 const raw=$("welcome-message").value||"Your welcome message will appear here.";
 const serverName=selectedGuild?.name||"Your Server";
 const sample={usermention:"@NewMember",userid:"123456789012345678",username:"NewMember",userdisplayname:"New Member",usercreatedat:"Jan 1, 2024",userjoinedtimestamp:String(Math.floor(Date.now()/1000)),userjoinedat:"just now",useravatar:"https://cdn.discordapp.com/embed/avatars/0.png",guildname:serverName,guildid:selectedGuild?.id||"123456789012345678",guildicon:"https://cdn.discordapp.com/embed/avatars/0.png",guildmembercount:String(selectedGuild?.memberCount||1),guildvanitycode:"",guildowner:"[server owner ID]",guildcreatedat:"[server creation date]",guildboostcount:"0",guildboostlevel:"0",channelname:"welcome",channelid:"123456789012345678",user:"@NewMember",server:serverName,count:String(selectedGuild?.memberCount||1)};
 const render=value=>String(value||"").replace(/\$\{([a-zA-Z]+)\}|\{([a-zA-Z]+)\}/g,(match,a,b)=>sample[a||b]??match);
 const embedOn=$("welcome-embed")?.checked!==false;
 const embed=$("welcome-preview-embed"),plain=$("welcome-preview-plain");
 embed?.classList.toggle("hidden",!embedOn);plain?.classList.toggle("hidden",embedOn);
 if(plain)plain.textContent=render(raw);
 $("welcome-preview-text").textContent=render(raw);
 const author=render($("welcome-author")?.value),authorRow=$("welcome-preview-author-row"),authorText=$("welcome-preview-author"),authorIcon=$("welcome-preview-author-icon");
 if(author){authorText.textContent=author;authorRow.classList.remove("hidden");}else{authorText.textContent="";authorRow.classList.add("hidden");}
 const setPreviewImage=(id,value)=>{const el=$(id),url=render(value);if(el&&/^https?:\/\//i.test(url)){el.src=url;el.classList.remove("hidden");}else if(el){el.removeAttribute("src");el.classList.add("hidden");}};
 setPreviewImage("welcome-preview-author-icon",$("welcome-author-icon")?.value);
 setPreviewImage("welcome-preview-thumbnail",$("welcome-thumbnail")?.value);
 setPreviewImage("welcome-preview-image",$("welcome-image")?.value);
 setPreviewImage("welcome-preview-footer-icon",$("welcome-footer-icon")?.value);
 const title=render($("welcome-title")?.value);$("welcome-preview-title").textContent=title;$("welcome-preview-title").classList.toggle("hidden",!title);
 $("welcome-preview-footer").textContent=render($("welcome-footer")?.value)||"Vishnu Rajbot • Welcome";
 $("welcome-preview-timestamp").classList.toggle("hidden",$("welcome-timestamp")?.checked===false);
 const color=$("welcome-color")?.value||"#5865F2";if(embed)embed.style.setProperty("--preview-embed-color",/^#[0-9a-fA-F]{6}$/.test(color)?color:"#5865F2");
 updateDynamicImagePreview();
}
function saveWelcomeDraft(){if(!selectedGuild)return;try{localStorage.setItem("vr-welcome-draft-"+selectedGuild.id,JSON.stringify({message:$("welcome-message").value,config:currentSettings().welcomeEmbedConfig,embed:$("welcome-embed").checked,enabled:$("welcome-enabled").checked,channel:$("welcome-channel").value}));}catch{}}
function restoreWelcomeDraft(guildId){try{const raw=localStorage.getItem("vr-welcome-draft-"+guildId);if(!raw)return;const draft=JSON.parse(raw);if(typeof draft.message==="string")$("welcome-message").value=draft.message;if(draft.config)fillWelcomeEmbedFields(draft.config);if(typeof draft.embed==="boolean")$("welcome-embed").checked=draft.embed;if(typeof draft.enabled==="boolean")$("welcome-enabled").checked=draft.enabled;}catch{}}
$("welcome-message").addEventListener("input",()=>{updateWelcomePreview();saveWelcomeDraft();});
["dynamic-show-avatar","dynamic-show-username","dynamic-show-welcome-text","dynamic-show-member-count","dynamic-align-avatar","dynamic-align-username","dynamic-align-welcome","dynamic-align-member-count","goodbye-dynamic-enabled","goodbye-dynamic-background","goodbye-show-avatar","goodbye-show-username","goodbye-show-welcome-text","goodbye-show-member-count","goodbye-align-avatar","goodbye-align-username","goodbye-align-welcome","goodbye-align-member-count"].forEach(id=>{const el=$(id);if(el){el.addEventListener("input",()=>{updateDynamicImagePreview();updateGoodbyeImagePreview();});el.addEventListener("change",()=>{updateDynamicImagePreview();updateGoodbyeImagePreview();});}});
$("welcome-image")?.addEventListener("input",updateWelcomePreview);
["dynamic-main-text","dynamic-subtitle","dynamic-count-text","dynamic-font-family","dynamic-font-size","dynamic-text-color","dynamic-text-align","dynamic-avatar-shape","dynamic-avatar-size","dynamic-shape-type","dynamic-shape-color","dynamic-shape-size","dynamic-avatar-x","dynamic-avatar-y","dynamic-text-x","dynamic-text-y","dynamic-shape-x","dynamic-shape-y","welcome-dynamic-background","welcome-dynamic-enabled","dynamic-embed-author","dynamic-author-icon","dynamic-embed-title","dynamic-embed-color","dynamic-thumbnail-url","dynamic-footer-text","dynamic-footer-icon","dynamic-show-avatar","dynamic-show-username","dynamic-show-welcome-text","dynamic-show-member-count","dynamic-avatar-size","dynamic-avatar-x","dynamic-avatar-y","dynamic-show-display-name","dynamic-display-name-size","dynamic-display-name-x","dynamic-display-name-y","dynamic-show-username","dynamic-username-size","dynamic-username-x","dynamic-username-y","dynamic-show-server-name","dynamic-server-name-size","dynamic-server-name-x","dynamic-server-name-y","dynamic-show-server-icon","dynamic-server-icon-size","dynamic-server-icon-x","dynamic-server-icon-y","dynamic-show-member-count","dynamic-member-count-size","dynamic-member-count-x","dynamic-member-count-y" ].forEach(id=>{const el=$(id);if(el){el.addEventListener("input",()=>{updateDynamicEditorPreview();updateWelcomePreview();saveWelcomeDraft();});el.addEventListener("change",()=>{updateDynamicEditorPreview();updateWelcomePreview();saveWelcomeDraft();});}});
["welcome-author","welcome-author-icon","welcome-title","welcome-thumbnail","welcome-image","welcome-dynamic-background","welcome-dynamic-enabled","welcome-footer","welcome-footer-icon","welcome-color","welcome-timestamp"].forEach(id=>$(id)?.addEventListener("input",saveWelcomeDraft));
$("welcome-enabled").addEventListener("change",saveWelcomeDraft);
$("welcome-channel").addEventListener("change",saveWelcomeDraft);
["dynamic-font-family","dynamic-avatar-size","dynamic-avatar-x","dynamic-avatar-y","dynamic-username-size","dynamic-username-x","dynamic-username-y","dynamic-welcome-size","dynamic-welcome-x","dynamic-welcome-y","dynamic-member-count-size","dynamic-member-count-x","dynamic-member-count-y"].forEach(id=>{const el=$(id);if(el){el.addEventListener("input",()=>{updateDynamicImagePreview();saveWelcomeDraft();});el.addEventListener("change",()=>{updateDynamicImagePreview();saveWelcomeDraft();});}});
["welcome-author","welcome-author-icon","welcome-title","welcome-thumbnail","welcome-image","welcome-dynamic-background","welcome-dynamic-enabled","welcome-footer","welcome-footer-icon","welcome-color","welcome-timestamp"].forEach(id=>{ $(id)?.addEventListener("input",updateWelcomePreview); $(id)?.addEventListener("change",updateWelcomePreview); });
function readImageFile(input){
 const file=input.files&&input.files[0]; if(!file)return Promise.resolve(undefined);
 if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>4*1024*1024)throw new Error("Choose a PNG, JPG, WEBP or GIF image under 4 MB.");
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("Could not read image."));reader.readAsDataURL(file);});
}
$("save-bot-profile").addEventListener("click",async()=>{
 if(!selectedGuild)return;
 const status=$("bot-profile-status");status.textContent="Saving…";
 try{
  const [avatar,banner]=await Promise.all([readImageFile($("bot-profile-avatar")),readImageFile($("bot-profile-banner"))]);
  const body={nick:$("bot-profile-nick").value,bio:$("bot-profile-bio").value};
  if(avatar!==undefined)body.avatar=avatar;if(banner!==undefined)body.banner=banner;
  await api(`/api/guilds/${selectedGuild.id}/profile`,{method:"POST",body:JSON.stringify(body)});
  $("bot-profile-avatar").value="";$("bot-profile-banner").value="";
  status.textContent="Server bot profile updated.";
 }catch(e){status.textContent=e.message;}
});
async function searchYouTubeChannels(){
 const query=$("youtube-channel-search").value.trim(),host=$("youtube-channel-results");
 if(!query){host.innerHTML='<div class="youtube-search-message">Enter a channel name to search.</div>';return;}
 host.innerHTML='<div class="youtube-search-message">Searching YouTube…</div>';
 try{
  const result=await api("/api/youtube/search?q="+encodeURIComponent(query));
  if(!result.channels||!result.channels.length){host.innerHTML='<div class="youtube-search-message">No channels found. Try another name or paste the channel link below.</div>';return;}
  host.innerHTML=result.channels.map(channel=>'<button type="button" class="youtube-channel-result" data-channel-id="'+escapeHtml(channel.id)+'" data-channel-url="'+escapeHtml(channel.url)+'" data-channel-name="'+escapeHtml(channel.name)+'">'+(channel.thumbnail?'<img src="'+escapeHtml(channel.thumbnail)+'" alt="">':'<span class="youtube-result-fallback">▶</span>')+'<span><b>'+escapeHtml(channel.name)+'</b><small>'+escapeHtml(channel.url)+'</small></span><strong>Select</strong></button>').join("");
  host.querySelectorAll(".youtube-channel-result").forEach(button=>button.addEventListener("click",()=>{
   $("youtube-channel-url").value=button.dataset.channelUrl;
   $("youtube-channel-search").value=button.dataset.channelName;
   host.innerHTML='<div class="youtube-search-selected">Selected: '+escapeHtml(button.dataset.channelName)+'</div>';
   updateYouTubePreview();
  }));
 }catch(error){host.innerHTML='<div class="youtube-search-message">Search failed: '+escapeHtml(error.message)+'</div>';}
}
if($("youtube-channel-search-btn"))$("youtube-channel-search-btn").addEventListener("click",searchYouTubeChannels);
if($("youtube-channel-search"))$("youtube-channel-search").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();searchYouTubeChannels();}});
function updateYouTubePreview(){
 const channelPart=$("youtube-channel-url").value.trim().split("/").filter(Boolean).pop()||"YouTube Channel";
 const channelName=channelPart.startsWith("@")?channelPart.slice(1):(channelPart.startsWith("UC")?"YouTube Channel":channelPart);
 const selected=$("youtube-destination").selectedOptions[0];
 const destName=selected&&selected.value?selected.textContent.trim():"# notifications";
 const destId=$("youtube-destination").value;
 const channelLink=selectedGuild&&destId?"https://discord.com/channels/"+selectedGuild.id+"/"+destId:"";
 const raw=$("youtube-message").value||"Your upload notification message will appear here.";
 const rendered=raw.replaceAll("{channel}",channelName).replaceAll("{video.title}","New video title").replaceAll("{video.url}","https://www.youtube.com/watch?v=example");
 $("youtube-preview-text").textContent=rendered;
 $("youtube-preview-title").textContent="New video title";
 $("youtube-preview-url").href="https://www.youtube.com/watch?v=example";
 $("youtube-preview-url").textContent="youtube.com/watch?v=example";
 $("youtube-preview-channel").textContent=destName;
 $("youtube-destination-link").href=channelLink||"#";
 $("youtube-destination-link").textContent=channelLink||"Choose a channel to see its direct link.";
}
$("youtube-message").addEventListener("input",updateYouTubePreview);
$("youtube-channel-url").addEventListener("input",updateYouTubePreview);
$("youtube-destination").addEventListener("change",updateYouTubePreview);
$("save-youtube").addEventListener("click",async()=>{
 if(!selectedGuild)return;
 const status=$("youtube-status");status.textContent="Saving…";
 try{
  await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({
   youtubeEnabled:$("youtube-enabled").checked,
   youtubeChannelUrl:$("youtube-channel-url").value.trim(),
   youtubeDestinationId:$("youtube-destination").value,
   youtubeMessage:$("youtube-message").value
  })});
  status.textContent="YouTube notification settings saved.";
 }catch(e){status.textContent=e.message;}
});

$("test-youtube")?.addEventListener("click",async()=>{if(!selectedGuild)return;const status=$("youtube-status");status.textContent="Sending preview…";try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({youtubeEnabled:$("youtube-enabled").checked,youtubeChannelUrl:$("youtube-channel-url").value.trim(),youtubeDestinationId:$("youtube-destination").value,youtubeMessage:$("youtube-message").value})});await api(`/api/guilds/${selectedGuild.id}/test-youtube`,{method:"POST"});status.textContent="YouTube preview sent.";}catch(e){status.textContent=e.message;}});

$("reset-welcome").addEventListener("click",()=>{
 $("welcome-message").value="Welcome \${usermention} to **\${guildname}**! You are member #\${guildmembercount}.";
 $("welcome-embed").checked=true;
 fillWelcomeEmbedFields({author:"",authorIcon:"",title:"",color:"#5865F2",thumbnail:"",image:"",footer:"",footerIcon:"",timestamp:true});
 updateWelcomePreview();saveWelcomeDraft();
 $("save-status").textContent="Welcome editor reset. Save changes to apply it.";
});
$("save-welcome").addEventListener("click",async()=>{
 if(!selectedGuild)return;$("save-status").textContent="Saving…";
 try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify(currentSettings())});try{localStorage.removeItem("vr-welcome-draft-"+selectedGuild.id);}catch{}$("save-status").textContent="Saved successfully.";}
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
$("save-goodbye").addEventListener("click",async()=>{if(!selectedGuild)return;$("goodbye-status").textContent="Saving…";try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({goodbyeEnabled:$("goodbye-enabled").checked,goodbyeChannelId:$("goodbye-channel").value,goodbyeMessage:$("goodbye-message").value,goodbyeEmbed:$("goodbye-embed").checked,goodbyeImageConfig:{image:$("goodbye-image").value,thumbnail:$("goodbye-thumbnail").value,color:$("goodbye-color").value,footer:$("goodbye-footer").value,footerIcon:$("goodbye-footer-icon").value,timestamp:true,dynamicImageEnabled:$("goodbye-dynamic-enabled").checked,dynamicImageBackground:$("goodbye-dynamic-background").value,dynamicImageDesign:readGoodbyeDesign()}})});$("goodbye-status").textContent="Goodbye settings saved.";}catch(e){$("goodbye-status").textContent=e.message;}});

$("test-goodbye")?.addEventListener("click",async()=>{
 if(!selectedGuild)return;
 const status=$("goodbye-status");status.textContent="Sending test…";
 try{
  await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({
   goodbyeEnabled:$("goodbye-enabled").checked,
   goodbyeChannelId:$("goodbye-channel").value,
   goodbyeMessage:$("goodbye-message").value,
   goodbyeEmbed:$("goodbye-embed").checked,
   goodbyeImageConfig:{
    image:$("goodbye-image").value,thumbnail:$("goodbye-thumbnail").value,
    color:$("goodbye-color").value,footer:$("goodbye-footer").value,
    footerIcon:$("goodbye-footer-icon").value,timestamp:true,
    dynamicImageEnabled:$("goodbye-dynamic-enabled").checked,
    dynamicImageBackground:$("goodbye-dynamic-background").value,
    dynamicImageDesign:readGoodbyeDesign()
   }
  })});
  await api(`/api/guilds/${selectedGuild.id}/test-goodbye`,{method:"POST"});
  status.textContent="Goodbye test sent.";
 }catch(e){status.textContent=e.message;}
});

$("save-autoroles").addEventListener("click",async()=>{if(!selectedGuild)return;$("autoroles-status").textContent="Saving…";try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({autorolesEnabled:$("autoroles-enabled").checked,autoroleIds:[...selectedAutoRoleIds]})});$("autoroles-status").textContent="Auto Roles settings saved.";}catch(e){$("autoroles-status").textContent=e.message;}});

function readGoodbyeDesign(){const v=readVisualStyle("goodbye-style");const x=id=>alignmentX($(id)?.value||"center");return {showAvatar:$("goodbye-show-avatar")?.checked!==false,showUsername:$("goodbye-show-username")?.checked!==false,showWelcomeText:$("goodbye-show-welcome-text")?.checked!==false,showMemberCount:$("goodbye-show-member-count")?.checked!==false,avatarX:x("goodbye-align-avatar"),avatarY:29,usernameX:x("goodbye-align-username"),usernameY:53,welcomeX:x("goodbye-align-welcome"),welcomeY:69,memberCountX:x("goodbye-align-member-count"),memberCountY:84,...v};}
function fillGoodbyeFields(config={}){renderSharedImagePicker('goodbye-image-gallery','goodbye-dynamic-background',updateGoodbyeImagePreview);const map={"goodbye-image":config.image||"","goodbye-thumbnail":config.thumbnail||"","goodbye-color":config.color||"#5865F2","goodbye-footer":config.footer||"","goodbye-footer-icon":config.footerIcon||"","goodbye-dynamic-background":config.dynamicImageBackground||""};for(const [id,value] of Object.entries(map))if($(id))$(id).value=value;$("goodbye-dynamic-enabled").checked=!!config.dynamicImageEnabled;const d=config.dynamicImageDesign||{};for(const [id,key] of [["goodbye-show-avatar","showAvatar"],["goodbye-show-username","showUsername"],["goodbye-show-welcome-text","showWelcomeText"],["goodbye-show-member-count","showMemberCount"]])$(id).checked=d[key]!==false;for(const [id,key] of [["goodbye-align-avatar","avatarX"],["goodbye-align-username","usernameX"],["goodbye-align-welcome","welcomeX"],["goodbye-align-member-count","memberCountX"]]){const x=Number(d[key]??50);$(id).value=x<36?"left":x>64?"right":"center";}fillVisualStyle("goodbye-style",d);renderSharedImagePicker("goodbye-image-gallery","goodbye-dynamic-background",updateGoodbyeImagePreview);updateGoodbyePreview();updateGoodbyeImagePreview();}

const fontSearchInput=$("welcome-style-font-search"),fontSelect=$("welcome-style-font-family");
if(fontSearchInput&&fontSelect){
 const filterFontOptions=()=>{const query=fontSearchInput.value.trim().toLowerCase();for(const group of fontSelect.querySelectorAll("optgroup")){let visible=0;for(const option of group.querySelectorAll("option")){const match=!query||option.textContent.toLowerCase().includes(query);option.hidden=!match;if(match)visible++;}group.hidden=visible===0;}};
 fontSearchInput.addEventListener("input",filterFontOptions);
 fontSearchInput.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();const first=[...fontSelect.options].find(option=>!option.hidden);if(first){fontSelect.value=first.value;fontSelect.dispatchEvent(new Event("input",{bubbles:true}));fontSelect.dispatchEvent(new Event("change",{bubbles:true}));}}});
}
document.querySelectorAll(".video-style-editor input,.video-style-editor select").forEach(el=>el.addEventListener("input",()=>{const prefix=el.id.startsWith("welcome-style-")?"welcome-style":"goodbye-style",out=$(prefix+"-overlay-opacity-value");if(out&&el.id.endsWith("overlay-opacity"))out.textContent=el.value+"%";if(el.id==="welcome-style-avatar-size")$("welcome-style-avatar-size-value").textContent=el.value+" px";if(el.id==="welcome-style-font-size")$("welcome-style-font-size-value").textContent=el.value;if(prefix==="welcome-style"){updateDynamicImagePreview();saveWelcomeDraft();}else updateGoodbyeImagePreview();}));
document.querySelectorAll("[data-koya-layout-for]").forEach(group=>{
 const select=$(group.dataset.koyaLayoutFor);if(!select)return;
 const sync=()=>group.querySelectorAll("[data-koya-layout]").forEach(button=>button.classList.toggle("active",button.dataset.koyaLayout===select.value));
 group.querySelectorAll("[data-koya-layout]").forEach(button=>button.addEventListener("click",()=>{
  select.value=button.dataset.koyaLayout;
  select.dispatchEvent(new Event("input",{bubbles:true}));
  select.dispatchEvent(new Event("change",{bubbles:true}));
  sync();
 }));
 select.addEventListener("change",sync);sync();
});

function updateGoodbyePreview(){
 const render=s=>String(s||"").replace(/\$\{username\}/g,"NewMember").replace(/\$\{userdisplayname\}/g,"New Member").replace(/\$\{usermention\}/g,"@NewMember").replace(/\$\{guildname\}/g,selectedGuild?.name||"Your Server").replace(/\$\{guildmembercount\}/g,String(selectedGuild?.memberCount||1)).replace(/\{user\}/g,"@NewMember").replace(/\{server\}/g,selectedGuild?.name||"Your Server").replace(/\{count\}/g,String(selectedGuild?.memberCount||1));
 if($("goodbye-preview-text"))$("goodbye-preview-text").textContent=render($("goodbye-message")?.value);
 const goodbyeEmbed=$("goodbye-embed")?.checked!==false;document.querySelector("#goodbye-page .preview-embed")?.classList.toggle("hidden",!goodbyeEmbed);$("goodbye-preview-plain")?.classList.toggle("hidden",goodbyeEmbed);if($("goodbye-preview-plain"))$("goodbye-preview-plain").textContent=render($("goodbye-message")?.value);
 for(const [id,source] of [["goodbye-preview-image","goodbye-image"],["goodbye-preview-thumb","goodbye-thumbnail"]]){const el=$(id);if(!el)continue;const url=render($(source)?.value||""),ok=/^https?:\/\//i.test(url);el.classList.toggle("hidden",!ok);if(ok&&el.src!==url)el.src=url;}
 if($("goodbye-preview-footer"))$("goodbye-preview-footer").textContent=render($("goodbye-footer")?.value||selectedGuild?.name||"Your Server");
 updateGoodbyeImagePreview();
}
function fillDMWelcome(settings={}){
 $("dm-welcome-enabled").checked=!!settings.dmWelcomeEnabled;
 $("dm-welcome-message").value=settings.dmWelcomeMessage||"Welcome to ${guildname}, ${username}!";
 const cfg=settings.dmWelcomeEmbedConfig||{};
 $("dm-welcome-embed").checked=settings.dmWelcomeEmbed!==false;
 $("dm-welcome-title").value=cfg.title||"";$("dm-welcome-color").value=cfg.color||"#5865F2";
 $("dm-welcome-image").value=cfg.image||"";$("dm-welcome-thumbnail").value=cfg.thumbnail||"";$("dm-welcome-footer").value=cfg.footer||"";const d=cfg.dynamicImageDesign||{};$("dm-welcome-dynamic-enabled").checked=cfg.dynamicImageEnabled===true;$("dm-welcome-dynamic-background").value=cfg.dynamicImageBackground||"";$("dm-welcome-layout").value=d.layout||"classic";$("dm-welcome-font").value=d.fontFamily||"gg sans";$("dm-welcome-heading").value=d.headingText||"WELCOME TO THE SERVER";$("dm-welcome-show-avatar").checked=d.showAvatar!==false;$("dm-welcome-show-username").checked=d.showUsername!==false;$("dm-welcome-show-heading").checked=d.showWelcomeText!==false;$("dm-welcome-show-count").checked=d.showMemberCount!==false;
 updateDMPreview();
}
function updateDMPreview(){
 const render=s=>String(s||"").replace(/\$\{username\}/g,"NewMember").replace(/\$\{userdisplayname\}/g,"New Member").replace(/\$\{usermention\}/g,"@NewMember").replace(/\$\{guildname\}/g,selectedGuild?.name||"Your Server").replace(/\$\{guildmembercount\}/g,String(selectedGuild?.memberCount||1)).replace(/\{user\}/g,"@NewMember").replace(/\{server\}/g,selectedGuild?.name||"Your Server");
 $("dm-preview-text").textContent=render($("dm-welcome-message").value);
 const dmEmbed=$("dm-welcome-embed").checked;document.querySelector(".dm-preview-wrap .preview-embed")?.classList.toggle("hidden",!dmEmbed);$("dm-preview-plain")?.classList.toggle("hidden",dmEmbed);if($("dm-preview-plain"))$("dm-preview-plain").textContent=render($("dm-welcome-message").value);
 $("dm-preview-title").textContent=render($("dm-welcome-title").value||"Welcome");
 $("dm-preview-footer").textContent=render($("dm-welcome-footer").value||selectedGuild?.name||"Your Server");
 for(const [id,source] of [["dm-preview-image","dm-welcome-image"],["dm-preview-thumb","dm-welcome-thumbnail"]]){const el=$(id),url=render($(source).value||""),ok=/^https?:\/\//i.test(url);el.classList.toggle("hidden",!ok);if(ok&&el.src!==url)el.src=url;}
}

let levelRewardRows=[],levelRoleCatalog=[],selectedLevelTemplate="aurora";
const LEVEL_GALLERY=[
  {
    "id": "anime-naruto",
    "name": "Naruto — Team Seven",
    "cat": "anime",
    "url": "https://static.zerochan.net/NARUTO.full.4368451.jpg"
  },
  {
    "id": "anime-boruto",
    "name": "Boruto — Rasengan",
    "cat": "anime",
    "url": "https://wallpaperaccess.com/full/3272460.jpg"
  },
  {
    "id": "anime-jjk",
    "name": "Jujutsu Kaisen — Characters",
    "cat": "anime",
    "url": "https://akos.nc/cdn/shop/collections/4875617.webp?v=1711429424"
  },
  {
    "id": "anime-opm",
    "name": "One Punch Man — Heroes",
    "cat": "anime",
    "url": "https://img.uhdpaper.com/wallpaper/one-punch-man-heroes-vs-monster-association-706%405%40j-pc-4k.jpg"
  },
  {
    "id": "anime-dragonball",
    "name": "Dragon Ball — Goku",
    "cat": "anime",
    "url": "https://images3.alphacoders.com/772/thumb-1920-772409.jpg"
  },
  {
    "id": "anime-onepiece",
    "name": "One Piece — Straw Hats",
    "cat": "anime",
    "url": "https://images2.alphacoders.com/131/1319777.jpeg"
  },
  {
    "id": "anime-aot",
    "name": "Attack on Titan — Survey Corps",
    "cat": "anime",
    "url": "https://occ-0-1723-92.1.nflxso.net/dnm/api/v6/E8vDc_W8CLv7-yMQu8KMEC7Rrr8/AAAABV7KTvf7v1H31m58m_QQpxrHIGSEBOXffye6Vaa6oMAKvNOPxXiw6zMfzmyErZbsVz6nZpN_wD1i738vwsV5Npdo-lTk.jpg?r=10"
  },
  {
    "id": "cute-animals-01",
    "name": "Cute Animals — Kitten and Puppy",
    "cat": "cute",
    "url": "https://www.pngmagic.com/product_images/cute-baby-animals-desktop-wallpaper_SFN.jpg"
  },
  {
    "id": "cute-animals-02",
    "name": "Cute Animals — Friends",
    "cat": "cute",
    "url": "https://wallpaper-house.com/data/out/5/wallpaper2you_58884.jpg"
  },
  {
    "id": "movies-harrypotter",
    "name": "Harry Potter — Wizarding World",
    "cat": "movies",
    "url": "https://images.alphacoders.com/111/thumb-1920-1112564.jpg"
  },
  {
    "id": "space-galaxy-01",
    "name": "Space — Galaxy and Planets",
    "cat": "space",
    "url": "https://www.aceshowbiz.com/images/still/ce5_the_new_frontier_of_co01.jpg"
  },
  {
    "id": "landscape-lake-01",
    "name": "Landscape — Alpine Lake",
    "cat": "landscapes",
    "url": "https://wallpaperset.com/w/full/a/c/c/11150.jpg"
  },
  {
    "id": "games-horizon-01",
    "name": "Video Games — Horizon Zero Dawn",
    "cat": "games",
    "url": "https://wallpaper.forfun.com/fetch/56/5685bdb3aefa22466d1c6818cedb4cce.jpeg"
  },
  {
    "id": "seasons-four-01",
    "name": "Seasons — Four Seasons",
    "cat": "seasons",
    "url": "https://wallpaperaccess.com/full/445409.jpg"
  },
  {
    "id": "fantasy-dragon-01",
    "name": "Fantasy — Dragon and Castle",
    "cat": "fantasy",
    "url": "https://fantasy.mrugala.net/Ciruelo%20Cabral/Ciruelo%20Cabral%20-%20Jilocasin.jpg"
  },
  {
    "id": "city-night-01",
    "name": "City and night — Night City",
    "cat": "city-night",
    "url": "https://s2.best-wallpaper.net/wallpaper/1600x900/1710/Night-city-view-skyscrapers-river-lights_1600x900.jpg",
    "subcat": "night"
  },
  {
    "id": "city-day-01",
    "name": "City and night — Day City",
    "cat": "city-night",
    "url": "https://images.squarespace-cdn.com/content/v1/697bcffc7a95d90eb487e7db/1774045178275-DMMJ3GBPYMKM32BLVABP/view-of-nyc.jpeg?format=2500w",
    "subcat": "day"
  },
  {
    "id": "space-nasa-ngc6357",
    "name": "Space — NASA NGC 6357 Nebula",
    "cat": "space",
    "url": "https://assets.science.nasa.gov/dynamicimage/assets/science/astro/universe/homepage-updates/NGC-6357.jpg?crop=faces%2Cfocalpoint&fit=clip&format=jpeg&w=2560"
  },
  {
    "id": "city-night-skyline-02",
    "name": "City and night — Illuminated Skyline",
    "cat": "city-night",
    "subcat": "night",
    "url": "https://img2.wallspic.com/attachments/originals/8/3/1/3/73138-house-cityscape-skyscraper-metropolis-capital_city-3840x2160.jpg"
  },
  {
    "id": "city-day-skyline-02",
    "name": "City and night — Daytime Skyline",
    "cat": "city-night",
    "subcat": "day",
    "url": "https://img2.wallspic.com/previews/3/7/0/6/86073/86073-cityscape-skyline-skyscraper-new_york_city-capital_city-x750.jpg"
  },
  {
    "id": "discord-purple-logo-01",
    "name": "Discord — Purple Community Background",
    "cat": "discord",
    "url": "https://www.astrocade.com/_next/image?q=75&url=https%3A%2F%2Fres.cloudinary.com%2Fdvxbn0z8p%2Fimage%2Fupload%2Fc_fill%2Cw_1600%2Ch_1200%2Cf_webp%2Cq_auto%2Fv1777961440%2Fjoin-astrocade-community_iwya0l.png&w=1080"
  },
  {
    "id": "landscape-alpine-lake-02",
    "name": "Landscapes — Mountain Lake Reflection",
    "cat": "landscapes",
    "url": "https://me.ekapija.com/thumbs169/susicko_jezero_durmitor_2_220825_tw1024.jpg"
  },
  {
    "id": "gradient-blue-pink-01",
    "name": "Gradients — Blue and Pink Soft Waves",
    "cat": "gradients",
    "url": "https://images.unsplash.com/photo-1758843405103-41fcaaee080c?fm=jpg&ixid=M3wxMjA3fDB8MHxwaG90by1yZWxhdGVkfDExfHx8ZW58MHx8fHx8&ixlib=rb-4.1.0&q=60&w=3000"
  },
  {
    "id": "movies-film-poster-wall-01",
    "name": "Movies and series — Film Poster Wall",
    "cat": "movies",
    "url": "https://wallpaperbat.com/img/125814121-movie-poster-background-wallpaper.jpg"
  },
  {
    "id": "anime-crossover-real-01",
    "name": "Anime — Shonen Heroes Crossover",
    "cat": "anime",
    "url": "https://w0.peakpx.com/wallpaper/694/620/HD-wallpaper-anime-crossover-ichigo-kurosaki-goku-naruto-uzumaki-monkey-d-luffy-natsu-dragneel-gintoki-sakata-shinya-kogami-ken-kaneki-saitama-one-punch-man.jpg"
  },
  {
    "id": "landscape-mountain-lake-03",
    "name": "Landscapes — Mountain Lake Reflection",
    "cat": "landscapes",
    "url": "https://wallpaper.forfun.com/fetch/0d/0d513a321d9451b35f82a2e6f496eef3.jpeg"
  },
  {
    "id": "city-shanghai-evening-03",
    "name": "City and night — Shanghai Skyline",
    "cat": "city-night",
    "subcat": "night",
    "url": "https://images7.alphacoders.com/966/966799.jpg"
  },
  {
    "id": "discord-community-banner-02",
    "name": "Discord — Community Banner",
    "cat": "discord",
    "url": "https://t.ctcdn.com.br/pJYJKYKscnkTrURwmhzseuxGoVg%3D/1200x675/smart/i450957.jpeg"
  },
  {
    "id": "gradient-blue-purple-02",
    "name": "Gradients — Blue Purple Soft Gradient",
    "cat": "gradients",
    "url": "https://applescoop.org/image/wallpapers/iphone/blue-purple-soft-gradient-ios-06-10-2024-1728272655-hd-wallpaper.jpg"
  },
  {
    "id": "movies-tv-poster-collage-02",
    "name": "Movies and series — TV Poster Collage",
    "cat": "movies",
    "url": "https://www.teahub.io/photos/full/220-2205714_get-the-latest-movies-data-src-kodi-tv.jpg"
  },
  {
    "id": "cute-kitten-puppy-03",
    "name": "Cute Animals — Kitten and Puppy",
    "cat": "cute",
    "url": "https://wallpapers4screen.com/Uploads/19-6-2016/31671/kitten-and-puppy-cute-animals-cats-dogs-cat-and-dog.jpg"
  },
  {
    "id": "discord-logo-geometric-03",
    "name": "Discord — Logo Geometric Background",
    "cat": "discord",
    "url": "https://cdn.mos.cms.futurecdn.net/my8AUCgUhKERqBBwdPQuXG-1920-80.jpg"
  },
  {
    "id": "landscape-alpine-reflection-04",
    "name": "Landscapes — Alpine Mountain Reflection",
    "cat": "landscapes",
    "url": "https://static.wixstatic.com/media/11062b_2acbd6eaea3d43b98b40d28b8838464e~mv2.jpg/v1/fill/w_866%2Ch_620%2Cal_c%2Cq_85%2Cusm_0.66_1.00_0.01%2Cenc_avif%2Cquality_auto/11062b_2acbd6eaea3d43b98b40d28b8838464e~mv2.jpg"
  },
  {
    "id": "games-ori-wisps-02",
    "name": "Video Games — Ori and the Will of the Wisps",
    "cat": "games",
    "url": "https://xboxwire.thesourcemediaassets.com/sites/2/2020/03/Ori-and-the-Will-of-the-Wisps_Horiz_RGB_Key-Art_XboxWire.jpg"
  },
  {
    "id": "city-night-waterfront-04",
    "name": "City and night — Nighttime Urban Reflection",
    "cat": "city-night",
    "subcat": "night",
    "url": "https://images.unsplash.com/photo-1602940659697-ec0ffdafb09d?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixlib=rb-4.1.0&q=80&w=1080"
  },
  {
    "id": "cute-kitten-puppy-friends-04",
    "name": "Cute Animals — Puppy and Kitten",
    "cat": "cute",
    "url": "https://m.netinfo.bg/media/images/32666/32666401/orig-orig-kotka.jpg"
  },
  {
    "id": "landscape-mountain-lake-05",
    "name": "Landscapes — Forest Mountain Lake",
    "cat": "landscapes",
    "url": "https://imagini.ha-ha.ro/imagini/natura/splendoarea_naturii.jpg"
  },
  {
    "id": "games-baldurs-gate-03",
    "name": "Video Games — Baldur’s Gate III Key Art",
    "cat": "games",
    "url": "https://imgheybox.max-c.com/bbs/2023/10/16/4a59eddcc52806ca5cc12fe9716cc5b5/thumb.jpeg"
  },
  {
    "id": "space-ngc3603-mit-03",
    "name": "Space — NGC 3603 Stellar Nursery",
    "cat": "space",
    "url": "https://news.mit.edu/sites/default/files/images/201908/MIT-Elemental-Reaction.jpg"
  },
  {
    "id": "landscape-dolomites-lake-06",
    "name": "Landscapes — Dolomites Mountain Lake",
    "cat": "landscapes",
    "url": "https://wallpapercrafter.com/desktop1/629211-sky-mountain-lake-dolomites-dolomite-mountains.jpg"
  },
  {
    "id": "games-minecraft-official-04",
    "name": "Video Games — Minecraft Official Artwork",
    "cat": "games",
    "url": "https://www.nintendo.com/eu/media/images/10_share_images/games_15/nintendo_switch_4/2x1_NSwitch_Minecraft_image1600w.jpg"
  },
  {
    "id": "city-day-nyc-panorama-07",
    "name": "City and night — New York Daytime Skyline",
    "cat": "city-night",
    "subcat": "day",
    "url": "https://cdn.mos.cms.futurecdn.net/SKXNcUXTMsRK4nwhwdzKmM-1200-80.jpg"
  },
  {
    "id": "movies-tv-wallpaperflare-04",
    "name": "Movies and series — TV Series Poster Collage",
    "cat": "movies",
    "url": "https://www.wallpaperflare.com/static/1017/842/358/tv-banshee-breaking-bad-vikings-wallpaper.jpg"
  },
  {
    "id": "cute-puppy-kitten-realistic-05",
    "name": "Cute Animals — Puppy and Kitten at Golden Hour",
    "cat": "cute",
    "url": "https://wallpapershome.com/images/wallpapers/friends-3840x2160-cat-dog-puppy-kitty-green-grass-sunny-day-cute-pet-721.jpg"
  },
  {
    "id": "space-spiral-galaxy-realistic-04",
    "name": "Space — Spiral Galaxy and Planet",
    "cat": "space",
    "url": "https://fondosmil.co/fondo/8553.jpg"
  },
  {
    "id": "city-rain-neon-realistic-08",
    "name": "City and night — Neon Reflections in Rain",
    "cat": "city-night",
    "subcat": "night",
    "url": "https://res.cloudinary.com/shipit-cdn/images/c_scale%2Cw_448%2Ch_252%2Cdpr_2/f_auto%2Cq_auto/v1741778499/wordpress/cons-1_11847284b13/cons-1_11847284b13.jpeg?_i=AA"
  },
  {
    "id": "landscape-alpine-sunrise-realistic-07",
    "name": "Landscapes — Alpine Lake at Sunrise",
    "cat": "landscapes",
    "url": "https://www.ridgeandrow.co/storage/329/a14f2586-542b-402a-a0dc-d1cb93da8f49/gemini_generated_image_d2tdaud2tdaud2td69b821e7a774e.png?w=800"
  },
  {
    "id": "fantasy-misty-castle-realistic-02",
    "name": "Fantasy — Misty Mountain Castle",
    "cat": "fantasy",
    "url": "https://flux-ai.io/home/tools/canny-depth.webp"
  },
  {
    "id": "cute-pets-rabbit-puppy-06",
    "name": "Cute Animals — Rabbit and Puppy Portrait",
    "cat": "cute",
    "url": "https://images.rawpixel.com/image_800/cHJpdmF0ZS9sci9pbWFnZXMvd2Vic2l0ZS8yMDI1LTA0L3NyLWltYWdlLTA3MDQyNS1rbmEwMi1zLTM4MF8xLmpwZw.jpg"
  },
  {
    "id": "city-night-neon-rain-09",
    "name": "City and night — Neon City in the Rain",
    "cat": "city-night",
    "subcat": "night",
    "url": "https://cdn.wallpapersafari.com/26/76/NRqx3Fz.jpg"
  },
  {
    "id": "seasons-four-seasons-real-02",
    "name": "Seasons — Four Seasonal Landscapes",
    "cat": "seasons",
    "url": "https://bobr.ams3.digitaloceanspaces.com/generated/cf8cb897-f677-4439-ab84-a8b068e2e3e7.jpg"
  },
  {
    "id": "fantasy-dragon-castle-03",
    "name": "Fantasy — Dragon Above a Mountain Castle",
    "cat": "fantasy",
    "url": "https://dl-file.cyberlink.com/web/content/fantasy_castle_dragon_forest_after_17a3110403.jpg"
  },
  {
    "id": "landscape-alpine-morning-08",
    "name": "Landscapes — Alpine Morning Reflection",
    "cat": "landscapes",
    "url": "https://www.canada-spirit.com/images/destinations/tadoussac/whale-watching-guide/hero.jpg"
  },
  {
    "id": "discord-indigo-gradient-04",
    "name": "Discord — Indigo Blue Logo Background",
    "cat": "discord",
    "url": "https://eu-images.contentstack.com/v3/assets/blt740a130ae3c5d529/bltabce0d09823f586b/680a308b0c433e4cdfeae4ef/Discord_Header_2.png?auto=webp&disable=upscale&format=jpg&quality=95&width=1280"
  },
  {
    "id": "city-night-neon-rainscape-10",
    "name": "City and night — Neon City Rainscape",
    "cat": "city-night",
    "subcat": "night",
    "url": "https://cdn.wallpapersafari.com/4/16/g1KOrjT.jpg"
  },
  {
    "id": "games-dragons-dogma-ii-05",
    "name": "Video Games — Dragon’s Dogma II Key Art",
    "cat": "games",
    "url": "https://prcdn.freetls.fastly.net/release_image/13450/3762/13450-3762-463da53b818d252ca6bbaaf821a26ff1-3840x2160.jpg?auto=webp&fit=bounds&format=jpeg&height=1350&quality=85%2C65&width=1950"
  },
  {
    "id": "anime-shonen-crossover-02",
    "name": "Anime — Shonen Manga Powerhouses",
    "cat": "anime",
    "url": "https://m.media-amazon.com/images/M/MV5BNjQxMmEyM2YtMDZjOC00MzIyLTkwZTEtZjc5NTI4N2U5M2ZjXkEyXkFqcGc%40._V1_.jpg"
  },
  {
    "id": "space-webb-nebula-06",
    "name": "Space — James Webb Nebula Observation",
    "cat": "space",
    "url": "https://science.nasa.gov/wp-content/uploads/2023/06/webb-flickr-52212049510-bb98d2eab6-5k-jpg.webp"
  },
  {
    "id": "landscape-alpine-lake-sunrise-09",
    "name": "Landscapes — Alpine Lake at Sunrise",
    "cat": "landscapes",
    "url": "https://travels77.com/assets/hero-landing-1slsjnGu.jpg"
  },
  {
    "id": "fantasy-dragon-gothic-castle-04",
    "name": "Fantasy — Dragon and Gothic Castle",
    "cat": "fantasy",
    "url": "https://img1.wsimg.com/isteam/ip/ed9c11a6-5a75-4431-96b5-ac48021bc933/OIG4%20%281%29.jpeg"
  },
  {
    "id": "cute-puppy-kitten-photo-real-07",
    "name": "Cute Animals — Puppy and Kitten Together",
    "cat": "cute",
    "url": "https://lovebynotesassets.com/blog/all/cute-pet-names-for-boyfriend-2.jpg"
  },
  {
    "id": "gradient-purple-blue-smooth-03",
    "name": "Gradients — Purple to Blue Smooth Blend",
    "cat": "gradients",
    "url": "https://images5.alphacoders.com/418/418889.jpg"
  },
  {
    "id": "space-cosmic-nebula-panorama-07",
    "name": "Space — Cosmic Nebula Panorama",
    "cat": "space",
    "url": "https://www.online.ua/static/content/thumbs/1600x900/2/2f/man5xh---c16x9x50px50p--29658d4dd777d8c88032d5625e6882f2.jpg"
  },
  {
    "id": "seasons-four-landscape-collage-03",
    "name": "Seasons — Winter Spring Summer Autumn",
    "cat": "seasons",
    "url": "https://beautpic.klev.club/uploads/posts/2025-05/2380/zima_i_leto_91_8217e5ab.jpg"
  },
  {
    "id": "movies-marvel-phase-two-collage-05",
    "name": "Movies and series — Marvel Cinematic Universe Posters",
    "cat": "movies",
    "url": "https://images.squarespace-cdn.com/content/v1/5a5ab8f18c56a834f20c3838/1523676994601-NEUJHS3WP33DDD2IQAZ9/e36%2B%281%29.jpg"
  },
  {
    "id": "anime-gojo-purple-technique-08",
    "name": "Anime — Satoru Gojo Purple Technique",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/satoru-gojo-wallpaper-3840x2743-9540.jpg"
  },
  {
    "id": "anime-luffy-smile-blue-sky-09",
    "name": "Anime — Monkey D. Luffy Blue Sky",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/monkey-d-luffy-hd-wallpaper-2710x2169-12093.jpg"
  },
  {
    "id": "anime-sukuna-cursed-mark-10",
    "name": "Anime — Sukuna Cursed Mark",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/sukuna-8002x4502-19195.png"
  },
  {
    "id": "anime-luffy-red-minimal-11",
    "name": "Anime — Luffy Red Minimal Wallpaper",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/monkey-d-luffy-6942x3905-7772.png"
  },
  {
    "id": "anime-gojo-soft-light-12",
    "name": "Anime — Satoru Gojo Soft Light",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/satoru-gojo-4k-3840x2160-10440.jpg"
  },
  {
    "id": "anime-kakashi-hatake-portrait-13",
    "name": "Anime — Kakashi Hatake Portrait",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/kakashi-hatake-4k-4500x4500-10339.jpg"
  },
  {
    "id": "cute-raccoon-pexels-01",
    "name": "Cute Animals — Curious Raccoon",
    "cat": "cute",
    "url": "https://images.pexels.com/photos/10767665/pexels-photo-10767665.jpeg?cs=srgb&dl=pexels-alexasfotos-10767665.jpg&fm=jpg"
  },
  {
    "id": "cute-baby-lemur-pexels-02",
    "name": "Cute Animals — Baby Ring-Tailed Lemur",
    "cat": "cute",
    "url": "https://images.pexels.com/photos/21935213/pexels-photo-21935213.jpeg?cs=srgb&dl=pexels-molnartamasphotography-21935213.jpg&fm=jpg"
  },
  {
    "id": "cute-meerkat-pexels-03",
    "name": "Cute Animals — Meerkat Close-Up",
    "cat": "cute",
    "url": "https://images.pexels.com/photos/31793882/pexels-photo-31793882.jpeg?cs=srgb&dl=pexels-guvo59-31793882.jpg&fm=jpg"
  },
  {
    "id": "cute-white-rabbit-pexels-04",
    "name": "Cute Animals — White Baby Rabbit",
    "cat": "cute",
    "url": "https://images.pexels.com/photos/21198651/pexels-photo-21198651.jpeg?cs=srgb&dl=pexels-ferhat-sezek-530112540-21198651.jpg&fm=jpg"
  },
  {
    "id": "cute-koala-pexels-05",
    "name": "Cute Animals — Koala on Tree",
    "cat": "cute",
    "url": "https://images.pexels.com/photos/15279140/pexels-photo-15279140.jpeg?cs=srgb&dl=pexels-tkirkgoz-15279140.jpg&fm=jpg"
  },
  {
    "id": "cute-orange-kitten-pexels-06",
    "name": "Cute Animals — Orange Kitten",
    "cat": "cute",
    "url": "https://images.pexels.com/photos/34786786/pexels-photo-34786786.jpeg?cs=srgb&dl=pexels-akhil-saji-2152011731-34786786.jpg&fm=jpg"
  },
  {
    "id": "landscape-forested-coast-10",
    "name": "Landscapes — Forested Coastal Cliffs",
    "cat": "landscapes",
    "url": "https://www.tapeciarnia.pl/tapety/normalne/165437_morze_zalesione_gory_wybrzeze.jpg"
  },
  {
    "id": "gradient-pink-blue-wallpaper-04",
    "name": "Gradients — Pink Blue and Teal Blend",
    "cat": "gradients",
    "url": "https://images.wallpaperscraft.com/image/single/gradient_multicolored_color_153151_1920x1080.jpg"
  },
  {
    "id": "city-hong-kong-night-11",
    "name": "City and Night — Hong Kong Skyline at Night",
    "cat": "city-night",
    "url": "https://images.unsplash.com/photo-1720432274369-959bc41b7706?fm=jpg&ixid=M3wxMjA3fDB8MHxwaG90by1yZWxhdGVkfDEwfHx8ZW58MHx8fHx8&ixlib=rb-4.1.0&q=60&w=3000"
  },
  {
    "id": "landscape-turquoise-alpine-lake-11",
    "name": "Landscapes — Turquoise Alpine Lake",
    "cat": "landscapes",
    "url": "https://gcs.tripi.vn/public-tripi/tripi-feed/img/480769BFK/anh-mo-ta.png"
  },
  {
    "id": "anime-pain-nagato-akatsuki-16",
    "name": "Anime — Pain Nagato Akatsuki",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/pain-nagato-wallpaper-5120x2880-35858.jpg"
  },
  {
    "id": "anime-naruto-shippuden-game-17",
    "name": "Anime — Naruto Shippuden Character Collage",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/naruto-shippuden-video-game-3840x2160-34707.jpg"
  },
  {
    "id": "anime-naruto-rasengan-18",
    "name": "Anime — Naruto Rasengan",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/naruto-uzumaki-3840x2160-32469.png"
  },
  {
    "id": "anime-young-old-naruto-19",
    "name": "Anime — Young and Adult Naruto",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/young-naruto-vs-old-naruto-3840x2160-29913.jpg"
  },
  {
    "id": "anime-naruto-family-kurama-20",
    "name": "Anime — Naruto Family and Kurama",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/naruto-uzumaki-family-5120x2880-29327.jpg"
  },
  {
    "id": "anime-sasuke-itachi-blue-21",
    "name": "Anime — Sasuke and Itachi Uchiha",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/sasuke-uchiha-5120x2880-29321.jpg"
  },
  {
    "id": "anime-kakashi-ninja-dogs-22",
    "name": "Anime — Kakashi and Ninja Dogs",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/kakashi-hatake-5120x2880-29146.jpg"
  },
  {
    "id": "anime-shisui-uchiha-23",
    "name": "Anime — Shisui Uchiha",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/shisui-uchiha-3840x2160-24518.jpg"
  },
  {
    "id": "anime-hinata-naruto-team-24",
    "name": "Anime — Naruto Cast Group Artwork",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/hinata-hyuga-4000x2841-21658.jpg"
  },
  {
    "id": "anime-boruto-sarada-family-25",
    "name": "Anime — Boruto and Sarada Family",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/naruto-uzumaki-3840x2755-21654.jpg"
  },
  {
    "id": "anime-jiraiya-chibi-26",
    "name": "Anime — Jiraiya",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/jiraiya-3840x2160-16314.jpg"
  },
  {
    "id": "anime-naruto-golden-chakra-27",
    "name": "Anime — Naruto Golden Chakra",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/naruto-uzumaki-3840x2160-15697.jpg"
  },
  {
    "id": "anime-sakura-haruno-28",
    "name": "Anime — Sakura Haruno",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/sakura-haruno-5120x6469-15472.jpg"
  },
  {
    "id": "anime-sasori-akatsuki-29",
    "name": "Anime — Sasori of the Red Sand",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/sasori-4000x5600-15460.jpg"
  },
  {
    "id": "anime-naruto-red-moon-30",
    "name": "Anime — Naruto Red Moon Artwork",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/naruto-uzumaki-4k-wallpaper-4000x5600-15447.jpg"
  },
  {
    "id": "anime-yahiko-pain-31",
    "name": "Anime — Yahiko Pain",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/yahiko-pain-5120x2880-11912.png"
  },
  {
    "id": "anime-kakashi-dark-sharingan-32",
    "name": "Anime — Kakashi Dark Sharingan",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/kakashi-hatake-wallpaper-5120x2880-11764.jpg"
  },
  {
    "id": "anime-boruto-uzumaki-33",
    "name": "Anime — Boruto Uzumaki",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/boruto-uzumaki-3840x2160-11725.png"
  },
  {
    "id": "anime-minato-namikaze-34",
    "name": "Anime — Minato Namikaze",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/minato-namikaze-3840x2160-11000.png"
  },
  {
    "id": "anime-itachi-red-crows-35",
    "name": "Anime — Itachi Uchiha and Crows",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/itachi-uchiha-wallpaper-3840x2160-9422.jpg"
  },
  {
    "id": "anime-boruto-dark-katana-36",
    "name": "Anime — Boruto Dark Katana Artwork",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/boruto-uzumaki-wallpaper-3840x2160-9417.png"
  },
  {
    "id": "anime-sasuke-purple-silhouette-37",
    "name": "Anime — Sasuke Uchiha Purple Silhouette",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/sasuke-uchiha-5120x2880-8859.png"
  },
  {
    "id": "anime-sasuke-rinnegan-38",
    "name": "Anime — Sasuke Rinnegan",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/sasuke-rinnegan-3840x2160-8351.jpg"
  },
  {
    "id": "anime-kakashi-minimal-39",
    "name": "Anime — Kakashi Minimal Artwork",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/kakashi-hatake-3840x2160-8185.png"
  },
  {
    "id": "anime-naruto-minato-silhouette-40",
    "name": "Anime — Naruto and Minato Silhouette",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/naruto-uzumaki-7680x4320-8096.jpg"
  },
  {
    "id": "anime-itachi-akatsuki-red-41",
    "name": "Anime — Itachi Akatsuki Red Background",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/itachi-uchiha-5334x3000-7749.jpg"
  },
  {
    "id": "anime-boruto-kurama-dark-42",
    "name": "Anime — Boruto and Kurama Dark Artwork",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/boruto-wallpaper-5760x3240-7387.png"
  },
  {
    "id": "anime-kakashi-sharingan-symbol-43",
    "name": "Anime — Kakashi Sharingan Portrait",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/kakashi-hatake-wallpaper-7680x4320-6651.png"
  },
  {
    "id": "anime-sasuke-uchiha-dark-44",
    "name": "Anime — Sasuke Uchiha Dark Portrait",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/sasuke-uchiha-4000x2366-6498.jpg"
  },
  {
    "id": "anime-kakashi-blue-chakra-45",
    "name": "Anime — Kakashi Blue Chakra",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/kakashi-hatake-5120x2880-6484.jpg"
  },
  {
    "id": "anime-itachi-silhouette-46",
    "name": "Anime — Itachi Uchiha Silhouette",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/itachi-uchiha-wallpaper-3840x2160-6478.jpg"
  },
  {
    "id": "anime-naruto-sunset-silhouette-47",
    "name": "Anime — Naruto Sunset Silhouette",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/naruto-3840x2160-5056.png"
  },
  {
    "id": "anime-itachi-black-red-48",
    "name": "Anime — Itachi Black and Red Artwork",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/itachi-uchiha-wallpaper-3840x2160-4942.png"
  },
  {
    "id": "anime-itachi-minimal-red-49",
    "name": "Anime — Itachi Minimal Red Artwork",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/itachi-uchiha-5800x3197-4962.png"
  },
  {
    "id": "anime-itachi-portrait-50",
    "name": "Anime — Itachi Uchiha Portrait",
    "cat": "anime",
    "url": "https://wallpapercg.com/download/itachi-uchiha-8000x4500-4944.png"
  },
  {
    "id": "cute-puppy-kitten-14",
    "name": "Cute Animals — Puppy and Kitten Forest Friends",
    "cat": "cute",
    "url": "https://w0.peakpx.com/wallpaper/200/840/HD-wallpaper-british-gray-cat-kitten-and-puppy-mastiff-cute-animals-friends-cat-and-dog.jpg"
  },
  {
    "id": "cute-panda-family-15",
    "name": "Cute Animals — Panda Parent and Cub",
    "cat": "cute",
    "url": "https://back.femininbio.com/attachments/2020/11/20/landscape/w1200/26024-176202-1.jpg"
  },
  {
    "id": "cute-fox-cub-16",
    "name": "Cute Animals — Fluffy Red Fox Cub",
    "cat": "cute",
    "url": "https://images.pexels.com/photos/145939/pexels-photo-145939.jpeg"
  },
  {
    "id": "game-valorant-agents-06",
    "name": "Video Games — Valorant Agent Lineup",
    "cat": "games",
    "url": "https://wallpaperswide.com/download/valorant-wallpaper-2880x1620.jpg"
  },
  {
    "id": "game-fortnite-legends-07",
    "name": "Video Games — Fortnite Legends United",
    "cat": "games",
    "url": "https://images.alphacoders.com/131/thumb-1920-1319324.jpeg"
  },
  {
    "id": "game-minecraft-sunset-08",
    "name": "Video Games — Minecraft Valley at Sunset",
    "cat": "games",
    "url": "https://asset.laby.net/0d7ea9267c7c594783e024b1f90a8d14/boy.png"
  },
  {
    "id": "game-genshin-impact-09",
    "name": "Video Games — Genshin Impact Promotional Art",
    "cat": "games",
    "url": "https://www.bleepstatic.com/content/hl-images/2022/08/25/genshin-impact.jpg"
  },
  {
    "id": "space-goodfon-nebula-07",
    "name": "Space — Planet in a Colorful Nebula",
    "cat": "space",
    "url": "https://img.goodfon.com/wallpaper/nbig/6/67/space-stars-nebula-universe-planet-dust-red-blue.webp"
  },
  {
    "id": "space-galaxy-spiral-08",
    "name": "Space — Spiral Galaxy and Planets",
    "cat": "space",
    "url": "https://images.squarespace-cdn.com/content/v1/696956d952d35309d6111fd8/bf228a3b-1eeb-4745-bdb5-96b2ebb29804/ChatGPT%2BImage%2BJan%2B17%2C%2B2026%2C%2B06_41_32%2BAM.png"
  },
  {
    "id": "space-deep-universe-09",
    "name": "Space — Deep Space and Earth",
    "cat": "space",
    "url": "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=2400&q=85"
  },
  {
    "id": "landscape-alpine-waterfall-12",
    "name": "Landscapes — Alpine Waterfall Lake",
    "cat": "landscapes",
    "url": "https://images.rawpixel.com/image_social_landscape/cHJpdmF0ZS92aWRlb3MvaW1hZ2VzL3dlYnNpdGVfdmlkZW9zLzIwMjYtMDUvMjAwNDI2LXRudC1zMi0wMjYuanBn.jpg"
  },
  {
    "id": "landscape-changbai-13",
    "name": "Landscapes — Changbai Emerald Lake",
    "cat": "landscapes",
    "url": "https://www.gojilin.gov.cn/changbaishan/att/20220708/1657267472940053867.png"
  },
  {
    "id": "landscape-alpine-retreat-14",
    "name": "Landscapes — Alpine Wilderness Retreat",
    "cat": "landscapes",
    "url": "https://storage.googleapis.com/48877118-7272-4a4d-b302-0465d8aa4548/115b2d4d-8eda-468f-be5c-414ed8820ae4/d11f1f0b-a1b8-4941-97ea-54dca9f3e3ba.jpg"
  },
  {
    "id": "city-tokyo-tower-night-12",
    "name": "City and Night — Tokyo Tower at Night",
    "cat": "city-night",
    "url": "https://images3.alphacoders.com/924/thumb-1920-924601.jpg"
  },
  {
    "id": "city-hong-kong-neon-13",
    "name": "City and Night — Hong Kong Neon Skyline",
    "cat": "city-night",
    "url": "https://images7.alphacoders.com/352/352797.jpg"
  },
  {
    "id": "seasons-four-season-collage-04",
    "name": "Seasons — Four Season Landscape Collage",
    "cat": "seasons",
    "url": "https://wallpapercave.com/wp/wp4340424.jpg"
  },
  {
    "id": "fantasy-dragon-castle-06",
    "name": "Fantasy — Dragon and Enchanted Castle",
    "cat": "fantasy",
    "url": "https://img10.arthub.ai/files/492e91a9-7929-4f6d-9bef-5e23cb2cff41.png"
  },
  {
    "id": "movies-streaming-franchises-06",
    "name": "Movies and Series — Epic Streaming Series Crossover",
    "cat": "movies",
    "url": "https://static.wixstatic.com/media/cce71a_b7d017701ad64754a002704b8c000f38~mv2.png/v1/fill/w_1659%2Ch_948%2Cal_c/cce71a_b7d017701ad64754a002704b8c000f38~mv2.png"
  },
  {
    "id": "discord-purple-logo-waves-05",
    "name": "Discord — Purple Logo Waves",
    "cat": "discord",
    "url": "https://cdn.dfg.com.br/itemimages/998146772-qualquer-decoracao-efeito-de-perfil-e-nitro-do-discord-mais-KPKC.webp"
  },
  {
    "id": "landscape-alpine-reflection-15",
    "name": "Landscapes — Alpine Lake Reflection",
    "cat": "landscapes",
    "url": "https://backiee.com/static/wallpapers/1920x1080/148854.jpg"
  },
  {
    "id": "cute-wildlife-cubs-18",
    "name": "Cute Animals — Tiger Koala and Lion Cubs",
    "cat": "cute",
    "url": "https://assets2.chatbotsplace.com/images/0_0-4010.webp"
  },
  {
    "id": "city-new-york-waterfront-14",
    "name": "City and Night — New York Waterfront Skyline",
    "cat": "city-night",
    "url": "https://cdn.wallpapersafari.com/99/23/MrRYV0.jpg"
  },
  {
    "id": "space-spiral-galaxy-10",
    "name": "Space — Spiral Galaxy in Deep Space",
    "cat": "space",
    "url": "https://hdqwalls.com/wallpapers/4k-galaxy-space-i9.jpg"
  },
  {
    "id": "movies-harry-potter-saga-07",
    "name": "Movies and Series — Harry Potter Film Saga",
    "cat": "movies",
    "url": "https://zefirka.club/uploads/posts/2022-10/1664666739_4-zefirka-club-p-garri-potter-zastavki-4.jpg"
  },
  {
    "id": "gradient-radiant-pastel-05",
    "name": "Gradients — Radiant Pink Blue Pastel",
    "cat": "gradients",
    "url": "https://images.alphacoders.com/102/thumb-1920-1026345.jpg"
  },
  {
    "id": "space-saturn-purple-rings-11",
    "name": "Space — Saturn with Purple Rings",
    "cat": "space",
    "url": "https://wallpaper.forfun.com/fetch/f7/f7591de7cdbb835b5389ea138177fd84.jpeg"
  },
  {
    "id": "cute-seal-pup-snow-19",
    "name": "Cute Animals — White Seal Pup on Snow",
    "cat": "cute",
    "url": "https://img.wallpapic.com/i4185-711-15/medium/animales-pequenos-foca-nieve-fondo-de-pantalla.jpg"
  },
  {
    "id": "cute-red-squirrel-autumn-20",
    "name": "Cute Animals — Red Squirrel in Autumn",
    "cat": "cute",
    "url": "https://images3.alphacoders.com/110/thumb-1920-1107366.jpg"
  },
  {
    "id": "cute-baby-panda-21",
    "name": "Cute Animals — Baby Panda on Tree Branch",
    "cat": "cute",
    "url": "https://www.sqorebda3.com/vb/attachments/27756/"
  },
  {
    "id": "cute-puppy-white-floor-22",
    "name": "Cute Animals — Brown and White Puppy",
    "cat": "cute",
    "url": "https://wallpapers.com/images/hd/puppy-dog-on-white-wooden-floor-u8rfnwgfbpv7tgw2.jpg"
  },
  {
    "id": "cute-baby-koala-23",
    "name": "Cute Animals — Baby Koala Portrait",
    "cat": "cute",
    "url": "https://pethelpful.com/.image/c_fill%2Cw_1200%2Ch_900%2Cg_xy_center%2Cx_720%2Cy_312/NDowMDAwMDAwMDAwMjA3MTgw/a-close-up-of-a-baby-koala.jpg"
  },
  {
    "id": "cute-furry-rabbit-24",
    "name": "Cute Animals — Fluffy White and Tan Rabbit",
    "cat": "cute",
    "url": "https://s2.best-wallpaper.net/wallpaper/2880x1800/2008/Cute-furry-rabbit-look-pet_2880x1800.jpg"
  },
  {
    "id": "cute-baby-otter-25",
    "name": "Cute Animals — Baby Otter Portrait",
    "cat": "cute",
    "url": "https://wallpapers.com/images/hd/cute-baby-otter-picture-h19aik40flus1k94.jpg"
  },
  {
    "id": "cute-tabby-kitten-26",
    "name": "Cute Animals — Tabby Kitten on White Blanket",
    "cat": "cute",
    "url": "https://wallpapers.com/images/hd/cute-kitten-sitting-straight-l70nrdhpwvnqbhyc.jpg"
  },
  {
    "id": "cute-bengal-tiger-cub-27",
    "name": "Cute Animals — Bengal Tiger Cub",
    "cat": "cute",
    "url": "https://getwallpapers.com/wallpaper/full/c/7/7/1156837-full-size-cute-baby-tiger-wallpaper-1920x1200-for-iphone-6.jpg"
  },
  {
    "id": "cute-red-panda-cub-28",
    "name": "Cute Animals — Baby Red Panda",
    "cat": "cute",
    "url": "https://www.technocrazed.com/wp-content/uploads/2013/10/Cute-baby-animals-50.jpg"
  },
  {
    "id": "landscape-desert-dunes-16",
    "name": "Landscapes — Golden Desert Dunes",
    "cat": "landscapes",
    "url": "https://images.wallpapersden.com/image/download/hd-desert-photography-2022_bWplbW6UmZqaraWkpJRoZ2ZqrWZtZW4.jpg"
  },
  {
    "id": "landscape-snowy-mountain-peaks-17",
    "name": "Landscapes — Snowy Mountain Peaks",
    "cat": "landscapes",
    "url": "https://www.10wallpaper.com/wallpaper/1920x1440/1202/snowy_mountain_peaks-Beautiful_mountain_scenery_picture_1920x1440.jpg"
  },
  {
    "id": "landscape-tropical-palm-beach-18",
    "name": "Landscapes — Tropical Palm Beach",
    "cat": "landscapes",
    "url": "https://wallpaper.dog/large/17170798.jpg"
  },
  {
    "id": "landscape-coastal-cliffs-ocean-19",
    "name": "Landscapes — Coastal Cliffs Over Ocean",
    "cat": "landscapes",
    "url": "https://images7.alphacoders.com/937/937974.jpg"
  },
  {
    "id": "landscape-rainforest-waterfall-20",
    "name": "Landscapes — Rainforest Waterfall",
    "cat": "landscapes",
    "url": "https://www.zastavki.com/pictures/originals/2014/Nature___Waterfalls____Waterfall_in_the_rainforest_071165_.jpg"
  },
  {
    "id": "landscape-autumn-forest-sunlight-21",
    "name": "Landscapes — Autumn Forest Sunlight",
    "cat": "landscapes",
    "url": "https://www.papierpeintpanoramique.fr/media/catalog/product/cache/296967dd00486cb8867f6b6fbb192224/w/0/w05292-small.jpg"
  },
  {
    "id": "city-night-waterfront-skyline-15",
    "name": "City and Night — Waterfront Skyline at Night",
    "cat": "city-night",
    "url": "https://img2.wallspic.com/crops/5/9/7/2/72795/72795-skyline-urban_area-capital_city-skyscraper-night-3840x2160.jpg"
  },
  {
    "id": "gradient-pink-purple-cyan-06",
    "name": "Gradients — Pink Purple and Cyan Waves",
    "cat": "gradients",
    "url": "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?fit=crop&h=1000&w=800"
  },
  {
    "id": "cute-deer-fawn-pair-29",
    "name": "Cute Animals — Two Deer Fawns in a Meadow",
    "cat": "cute",
    "url": "https://picfiles.alphacoders.com/101/10112.jpg"
  },
  {
    "id": "landscape-mountain-waterfall-lake-22",
    "name": "Landscapes — Mountain Waterfall and Lake",
    "cat": "landscapes",
    "url": "https://wallpapershome.com/images/wallpapers/lake-wallpaper-3840x2160-mountains-forest-1143.jpg"
  },
  {
    "id": "fantasy-dragon-citadel-07",
    "name": "Fantasy — Dragon Over Mountain Citadel",
    "cat": "fantasy",
    "url": "https://fantasygen.net/images/art/dragon-castle.png"
  },
  {
    "id": "city-shanghai-dusk-night-16",
    "name": "City and Night — Shanghai Skyline at Dusk",
    "cat": "city-night",
    "url": "https://rare-gallery.com/uploads/posts/4502774-shanghai-night-mist-china-cityscape-building-clouds-nightscape-reflection-river-sky-city.jpg"
  },
  {
    "id": "seasons-four-trees-landscape-05",
    "name": "Seasons — Four Trees Across the Seasons",
    "cat": "seasons",
    "url": "https://p2.trrsf.com/image/fget/cf/1548/0/images.terra.com/2023/02/02/379722957-estacoes-shutterstock.jpg"
  },
  {
    "id": "games-battleborn-heroes-10",
    "name": "Video Games — Battleborn Character Team",
    "cat": "games",
    "url": "https://images.hdqwalls.com/download/battleborn-characters-2560x1440.jpg"
  },
  {
    "id": "space-galaxy-planets-stars",
    "name": "Galaxy — Planets and Stars",
    "cat": "space",
    "url": "https://www.publicdomainpictures.net/pictures/690000/velka/galaxy-planets-stars.png"
  },
  {
    "id": "discord-purple-gaming-setup",
    "name": "Discord — Purple Gaming Setup",
    "cat": "discord",
    "url": "https://www.adslzone.net/app/uploads-adslzone.net/2020/04/Alternativas-a-Discord.jpg"
  },
  {
    "id": "gradient-cyan-pink-wave",
    "name": "Gradients — Cyan and Pink Waves",
    "cat": "gradients",
    "url": "https://d4bkhhmrfehmf.cloudfront.net/media/b32b7984-b83b-4eaf-b393-c9b90eefe94a/9Zed1HrdDJvgMKWxzdvrz.png"
  },
  {
    "id": "landscape-yoho-waterfall-lake",
    "name": "Landscapes — Yoho Waterfall and Lake",
    "cat": "landscapes",
    "url": "https://www.worldplacesexplained.com/r2/og/places/yoho-national-park-full.webp"
  },
  {
    "id": "cute-woodland-baby-animals",
    "name": "Cute Animals — Woodland Baby Animals",
    "cat": "cute",
    "url": "https://puzzlefree.game/img/media/gallery/derived/w1024/2026/05/woodland-playtime-baby-animals-in-spring-meadow-d087285.webp"
  },
  {
    "id": "cute-baby-fox-cub-photo",
    "name": "Cute Animals — Baby Fox Cub",
    "cat": "cute",
    "url": "https://www.dickvanduijn.com/cdn/shop/files/DSC_3303-bewerkt-bewerkt-bewerkt-bewerkt-bewerkt-3_1.jpg?v=1686124427"
  },
  {
    "id": "space-rainbow-nebula-4k",
    "name": "Space — Rainbow Nebula",
    "cat": "space",
    "url": "https://images.hdqwalls.com/download/rainbow-nebula-2x-3840x2160.jpg"
  },
  {
    "id": "landscape-alpine-lake-mountain-reflection",
    "name": "Landscapes — Alpine Lake Mountain Reflection",
    "cat": "landscapes",
    "url": "https://images.wallpaperscraft.ru/image/single/gory_les_ozero_164679_1920x1080.jpg"
  },
  {
    "id": "space-spiral-galaxy-wallpaper",
    "name": "Space — Vibrant Spiral Galaxy",
    "cat": "space",
    "url": "https://wallpaper.dog/large/20537021.jpg"
  },
  {
    "id": "fantasy-enchanted-dragon-unicorn-forest",
    "name": "Fantasy — Enchanted Dragon and Unicorn Forest",
    "cat": "fantasy",
    "url": "https://img-v3.deepdreamgenerator.com/3048499/hctuhz_4854739b3354322266ebf8fa06200d3a52ec3d6c.jpg"
  },
  {
    "id": "games-classic-video-game-characters-collage",
    "name": "Video Games — Classic Characters Collage",
    "cat": "games",
    "url": "https://www.viniloscasa.com/42783-thickbox/papel-pintado-o-fotomural-personajes-videojuegos.jpg"
  },
  {
    "id": "gradients-purple-blue-glowing-curves",
    "name": "Gradients — Purple Blue Glowing Curves",
    "cat": "gradients",
    "url": "https://images.unsplash.com/photo-1758843420234-e1b6fb0b4f5b?fm=jpg&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&ixlib=rb-4.1.0&q=60&w=3000"
  },
  {
    "id": "landscape-alpine-lake-pine-forest",
    "name": "Landscapes — Alpine Lake and Pine Forest",
    "cat": "landscapes",
    "url": "https://images7.alphacoders.com/108/thumb-1920-1080598.jpg"
  },
  {
    "id": "space-colorful-spiral-galaxy-clouds",
    "name": "Space — Colorful Spiral Galaxy",
    "cat": "space",
    "url": "https://likeapic.com/files/2107/spiral-galaxy-in-colorful-space-clouds_1200x630.jpg"
  },
  {
    "id": "seasons-four-season-forest-waterfall",
    "name": "Seasons — Four Seasons Forest Waterfall",
    "cat": "seasons",
    "url": "https://assets.rentprompts.com/unnamed%20%2810%29-89a2d0d28664.webp"
  },
  {
    "id": "gradients-red-purple-cyan-wave",
    "name": "Gradients — Red Purple Cyan Wave",
    "cat": "gradients",
    "url": "https://storage.notes.laratranslate.com/2026/5/27/b7ef9c23-8961-4aff-9c06-74f360db11d5/11584ab4-787e-40af-9bf5-0d1289b63b23.png"
  },
  {
    "id": "city-night-neon-glow-urban-nightscape",
    "name": "City and Night — Neon Glow Urban Nightscape",
    "cat": "city-night",
    "url": "https://backiee.com/static/wallpapers/1000x563/367230.jpg"
  },
  {
    "id": "fantasy-dragons-moonlit-citadel",
    "name": "Fantasy — Dragons at Moonlit Citadel",
    "cat": "fantasy",
    "url": "https://pub-4377bbf5114e456daa763ab809a89490.r2.dev/blog-images/1766948544979-9qcyfw.png"
  },
  {
    "id": "landscape-alpine-mountain-lake-panorama",
    "name": "Landscapes — Alpine Mountain Lake Panorama",
    "cat": "landscapes",
    "url": "https://wallpaperswide.com/download/mountain_lake_panorama_2-wallpaper-1280x720.jpg"
  },
  {
    "id": "cute-fawns-springtime-meadow",
    "name": "Cute Animals — Fawns in Springtime Meadow",
    "cat": "cute",
    "url": "https://cdn.wallpapersafari.com/54/11/2WGNIR.jpg"
  },
  {
    "id": "cute-panda-cub-on-tree-branch",
    "name": "Cute Animals — Panda Cub on a Tree Branch",
    "cat": "cute",
    "url": "https://c4.wallpaperflare.com/wallpaper/952/469/181/animal-panda-baby-animal-wildlife-hd-wallpaper-preview.jpg"
  },
  {
    "id": "cute-fox-mother-and-cub-meadow",
    "name": "Cute Animals — Fox Mother and Cub",
    "cat": "cute",
    "url": "https://c4.wallpaperflare.com/wallpaper/954/960/967/animal-fox-baby-animal-cub-wallpaper-preview.jpg"
  },
  {
    "id": "cute-pets-garden-gathering",
    "name": "Cute Animals — Pets in a Flower Garden",
    "cat": "cute",
    "url": "https://stat.ameba.jp/user_images/20260119/18/chri-yuki/a1/43/j/o1080072015742566914.jpg"
  },
  {
    "id": "seasons-four-season-woodland-panorama",
    "name": "Seasons — Four Season Woodland Panorama",
    "cat": "seasons",
    "url": "https://wallpapers4screen.com/Uploads/9-3-2026/103535/thumb2-four-seasons-4k-spring-summer-autumn.jpg"
  },
  {
    "id": "seasons-river-four-season-landscape",
    "name": "Seasons — River Through Four Seasons",
    "cat": "seasons",
    "url": "https://lifehata.com.ua/images/news/news/yavleniya-prirody-big.jpg"
  },
  {
    "id": "gradient-glossy-teal-orange-pink-waves",
    "name": "Gradients — Glossy Teal Orange and Pink Waves",
    "cat": "gradients",
    "url": "https://www.thinnest.ai/blog_bg_01.png"
  },
  {
    "id": "city-night-neon-pink-blue-waterfront",
    "name": "City and Night — Neon Pink and Blue Waterfront",
    "cat": "city-night",
    "url": "https://www.bwt.com/de/-/media/bwt/de/images/messen/ish_landingpage_1680x900px.jpg?h=900&hash=468BF597EF09EDF1B4BDE396973577FF&la=de&rev=bc5022b311d74e63aed94a7149e144af&w=1680"
  },
  {
    "id": "movies-classic-film-poster-mosaic",
    "name": "Movies and Series — Classic Film Poster Mosaic",
    "cat": "movies",
    "url": "https://wallpapertag.com/wallpaper/full/1/f/5/570296-new-asterix-wallpaper-1920x1080-for-ipad-pro.jpg"
  },
  {
    "id": "fantasy-fire-and-ice-dragons-castle",
    "name": "Fantasy — Fire and Ice Dragons at Castle",
    "cat": "fantasy",
    "url": "https://www.tropetrove.com/storage/news/top-10-fantasy-series-that-feature-dragons/top-10-dragons.png"
  },
  {
    "id": "fantasy-aurora-dragons-castle",
    "name": "Fantasy — Dragons Above an Aurora Castle",
    "cat": "fantasy",
    "url": "https://static.displate.com/1200x857/displate/2024-06-13/796ab0f84e0c9cb9d9afb9b613116128_ad9c3f4c73bca48f478e55283ec908f5.jpg"
  },
  {
    "id": "fantasy-enchanted-castle-forest",
    "name": "Fantasy — Enchanted Castle and Forest Creatures",
    "cat": "fantasy",
    "url": "https://cdn.wallpapersafari.com/61/55/T8cXqAm.webp"
  },
  {
    "id": "games-horizon-zero-dawn-forest",
    "name": "Video Games — Horizon Zero Dawn Forest",
    "cat": "games",
    "url": "https://images.hdqwalls.com/wallpapers/horizon-zero-dawn-4k-game-on.jpg"
  },
  {
    "id": "city-night-cyberpunk-neon-metropolis",
    "name": "City and Night — Cyberpunk Neon Metropolis",
    "cat": "city-night",
    "url": "https://wallpaperbat.com/img/61413238-cyberpunk-neon-city-2077-game-car-hd.jpg"
  },
  {
    "id": "gradient-blue-pink-red-flowing-waves",
    "name": "Gradients — Blue Pink and Red Flowing Waves",
    "cat": "gradients",
    "url": "https://cdn.pixground.com/storage/v1/render/image/public/wallpapers/7ce9c239-012c-4b86-a145-21e8edf7be29/p88gFI7XEr.jpg?height=1080&quality=85&resize=contain&width=1280"
  },
  {
    "id": "movies-mixed-film-and-series-collage",
    "name": "Movies and Series — Mixed Film and Series Collage",
    "cat": "movies",
    "url": "https://i.etsystatic.com/22803874/r/il/06af37/5827218886/il_fullxfull.5827218886_aj3p.jpg"
  },
  {
    "id": "fantasy-dragon-castle-waterfall-realm",
    "name": "Fantasy — Dragon Castle Waterfall Realm",
    "cat": "fantasy",
    "url": "https://miro.medium.com/0%2A6Dua0SFI6ZHjqta8"
  },
  {
    "id": "cute-baby-rabbit-wooden-log",
    "name": "Baby Rabbit on a Wooden Log",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/7/3/0/468477-cute-baby-animal-wallpaper-1920x1080-for-tablet.jpg"
  },
  {
    "id": "cute-rabbit-chicks",
    "name": "Rabbit and Chicks Together",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/6/1/8/468478-cute-baby-animal-wallpaper-2560x1440-for-windows-7.jpg"
  },
  {
    "id": "cute-orange-kittens-cuddling",
    "name": "Orange Kittens Cuddling",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/9/c/d/468479-amazing-cute-baby-animal-wallpaper-1920x1200-for-windows.jpg"
  },
  {
    "id": "cute-baby-seal-snow",
    "name": "Baby Seal in Snow",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/3/8/3/468480-download-free-cute-baby-animal-wallpaper-1920x1080.jpg"
  },
  {
    "id": "cute-white-bunny-grass",
    "name": "White Bunny in Grass",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/c/7/9/468481-free-download-cute-baby-animal-wallpaper-1920x1080-iphone.jpg"
  },
  {
    "id": "cute-baby-squirrel",
    "name": "Baby Squirrel",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/2/4/c/468482-vertical-cute-baby-animal-wallpaper-1920x1080.jpg"
  },
  {
    "id": "cute-baby-elephant",
    "name": "Baby Elephant in Meadow",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/3/7/0/468483-cute-baby-animal-wallpaper-2560x1600-for-meizu.jpg"
  },
  {
    "id": "cute-baby-possum-flowers",
    "name": "Baby Possum Among Flowers",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/1/d/9/468484-cool-cute-baby-animal-wallpaper-1920x1200-high-resolution.jpg"
  },
  {
    "id": "cute-baby-monkey",
    "name": "Baby Monkey Portrait",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/e/b/3/468485-new-cute-baby-animal-wallpaper-1920x1200.jpg"
  },
  {
    "id": "cute-kitten-green-grass",
    "name": "Kitten in Green Grass",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/c/1/5/468486-cute-baby-animal-wallpaper-1920x1080-for-ipad-2.jpg"
  },
  {
    "id": "cute-puppy-butterfly",
    "name": "Puppy and Butterfly",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/8/8/c/468487-beautiful-cute-baby-animal-wallpaper-1920x1280-photo.jpg"
  },
  {
    "id": "cute-cheetah-cubs",
    "name": "Cheetah Cubs",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/4/8/b/468488-most-popular-cute-baby-animal-wallpaper-1920x1440.jpg"
  },
  {
    "id": "cute-labrador-puppies",
    "name": "Labrador Puppies in Grass",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/f/1/6/468489-amazing-cute-baby-animal-wallpaper-1920x1200.jpg"
  },
  {
    "id": "cute-white-dog-paws",
    "name": "White Puppy with Paws Up",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/2/7/6/468490-top-cute-baby-animal-wallpaper-1920x1080.jpg"
  },
  {
    "id": "cute-pug-puppy",
    "name": "Sleepy Pug Puppy",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/e/b/d/468491-download-cute-baby-animal-wallpaper-1920x1080-for-phone.jpg"
  },
  {
    "id": "cute-giraffe-calf",
    "name": "Young Giraffe",
    "cat": "cute",
    "url": "https://wallpapertag.com/wallpaper/full/3/0/7/468492-widescreen-cute-baby-animal-wallpaper-1920x1080-for-ipad-pro.jpg"
  },
  {
    "id": "fantasy-yosemite-misty-citadel",
    "name": "Misty Mountain Citadel",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/1/7/6/945647-free-fantasy-hd-wallpapers-2560x1600-ios.jpg"
  },
  {
    "id": "fantasy-flying-airships-castle",
    "name": "Flying Airships Over Castle",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/5/9/0/945650-gorgerous-fantasy-hd-wallpapers-1920x1200-cell-phone.jpg"
  },
  {
    "id": "fantasy-dragon-and-girl-forest",
    "name": "Dragon and Girl in Forest",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/0/a/1/945653-most-popular-fantasy-hd-wallpapers-2560x1600-for-tablet.jpg"
  },
  {
    "id": "fantasy-enchanted-forest-deer",
    "name": "Enchanted Forest Deer",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/a/a/0/945658-free-fantasy-hd-wallpapers-1920x1080-download-free.jpg"
  },
  {
    "id": "fantasy-jungle-waterfall-castle",
    "name": "Jungle Waterfall Castle",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/a/5/6/945662-free-download-fantasy-hd-wallpapers-1920x1080-ipad-retina.jpg"
  },
  {
    "id": "fantasy-final-fantasy-heroes",
    "name": "Fantasy Game Heroes",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/1/c/0/945780-fantasy-hd-wallpapers-3554x1999-for-meizu.jpg"
  },
  {
    "id": "fantasy-golden-valley",
    "name": "Golden Fantasy Valley",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/c/f/5/945787-gorgerous-fantasy-hd-wallpapers-3840x2160-for-meizu.jpg"
  },
  {
    "id": "fantasy-forest-ruins-waterfall",
    "name": "Forest Ruins Waterfall",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/c/b/0/945795-large-fantasy-hd-wallpapers-1920x1200-smartphone.jpg"
  },
  {
    "id": "fantasy-jungle-moonlight",
    "name": "Moonlit Jungle Waterfall",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/9/7/4/945830-fantasy-hd-wallpapers-1920x1080-cell-phone.jpg"
  },
  {
    "id": "fantasy-futuristic-sky-city",
    "name": "Futuristic Sky City",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/6/5/2/945834-large-fantasy-hd-wallpapers-1920x1080.jpg"
  },
  {
    "id": "fantasy-magic-library",
    "name": "Enchanted Magic Library",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/2/4/6/945837-gorgerous-fantasy-hd-wallpapers-1920x1080-for-android-50.jpg"
  },
  {
    "id": "fantasy-dragon-island",
    "name": "Dragon Island Castle",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/4/3/3/945842-free-download-fantasy-hd-wallpapers-1920x1080-for-macbook.jpg"
  },
  {
    "id": "fantasy-forest-dreamscape",
    "name": "Forest Dreamscape",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/8/e/4/945846-fantasy-hd-wallpapers-1920x1200-for-ipad-pro.jpg"
  },
  {
    "id": "fantasy-mystic-campfire",
    "name": "Mystic Forest Campfire",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/b/9/7/945849-fantasy-hd-wallpapers-1920x1080-1080p.jpg"
  },
  {
    "id": "fantasy-ocean-storm-battle",
    "name": "Fantasy Ocean Storm",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/7/4/4/945853-vertical-fantasy-hd-wallpapers-1920x1080-for-samsung-galaxy.jpg"
  },
  {
    "id": "fantasy-floating-waterfall-world",
    "name": "Floating Waterfall World",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/c/5/f/945857-gorgerous-fantasy-hd-wallpapers-1920x1080.jpg"
  },
  {
    "id": "fantasy-mountain-sea-cliffs",
    "name": "Fantasy Mountain Sea Cliffs",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/1/b/4/945860-fantasy-hd-wallpapers-1920x1080-screen.jpg"
  },
  {
    "id": "fantasy-underwater-mermaid-kingdom",
    "name": "Underwater Mermaid Kingdom",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/a/0/4/945875-fantasy-hd-wallpapers-1920x1080-for-pc.jpg"
  },
  {
    "id": "fantasy-floating-castle-night",
    "name": "Floating Castle at Night",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/7/9/a/945879-download-fantasy-hd-wallpapers-2880x1800-phone.jpg"
  },
  {
    "id": "fantasy-forest-castle-sanctuary",
    "name": "Forest Castle Sanctuary",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/c/e/0/945888-widescreen-fantasy-hd-wallpapers-1920x1200-htc.jpg"
  },
  {
    "id": "fantasy-white-waterfall-palace",
    "name": "White Waterfall Palace",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/1/c/f/945930-vertical-fantasy-hd-wallpapers-1920x1200.jpg"
  },
  {
    "id": "fantasy-treehouse-river-village",
    "name": "Treehouse River Village",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/7/f/3/945983-download-free-fantasy-hd-wallpapers-1920x1080-photos.jpg"
  },
  {
    "id": "fantasy-gothic-cathedral",
    "name": "Gothic Fantasy Cathedral",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/5/a/c/945990-free-download-fantasy-hd-wallpapers-1920x1200-4k.jpg"
  },
  {
    "id": "fantasy-ancient-ruined-city",
    "name": "Ancient Ruined City",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/0/8/2/945993-fantasy-hd-wallpapers-1920x1080-for-4k-monitor.jpg"
  },
  {
    "id": "city-paris-at-dusk",
    "name": "Paris at Dusk",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/4/c/7/744877-most-popular-cityscape-desktop-wallpaper-1920x1200.jpg"
  },
  {
    "id": "city-new-york-daylight",
    "name": "New York Skyline Daylight",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/5/5/2/744882-widescreen-cityscape-desktop-wallpaper-2560x1600-for-ipad.jpg"
  },
  {
    "id": "city-new-york-night",
    "name": "New York City Night",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/c/8/e/744887-cityscape-desktop-wallpaper-1920x1080-for-4k.jpg"
  },
  {
    "id": "city-yokohama-purple-dusk",
    "name": "Yokohama Purple Dusk",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/8/0/8/744890-cityscape-desktop-wallpaper-1920x1080-hd.jpg"
  },
  {
    "id": "city-russian-cathedral-night",
    "name": "Cathedral City at Night",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/d/1/8/744894-free-download-cityscape-desktop-wallpaper-1920x1080.jpg"
  },
  {
    "id": "city-hong-kong-harbour",
    "name": "Hong Kong Harbour",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/b/c/9/744903-cool-cityscape-desktop-wallpaper-2048x1152.jpg"
  },
  {
    "id": "city-hong-kong-skyline",
    "name": "Hong Kong Skyline",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/d/e/1/744908-download-free-cityscape-desktop-wallpaper-1920x1080-for-desktop.jpg"
  },
  {
    "id": "city-empire-state-blue-hour",
    "name": "Empire State Blue Hour",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/c/8/8/744915-popular-cityscape-desktop-wallpaper-1920x1200.jpg"
  },
  {
    "id": "city-brooklyn-bridge-purple",
    "name": "Brooklyn Bridge Purple Night",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/f/9/1/744921-widescreen-cityscape-desktop-wallpaper-1920x1200-for-android-40.jpg"
  },
  {
    "id": "city-san-francisco-pink-sunset",
    "name": "San Francisco Pink Sunset",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/5/3/d/744924-beautiful-cityscape-desktop-wallpaper-1920x1080-for-mac.jpg"
  },
  {
    "id": "city-tokyo-tower-night",
    "name": "Tokyo Tower at Night",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/7/4/c/744929-cityscape-desktop-wallpaper-1920x1200-computer.jpg"
  },
  {
    "id": "city-chicago-aerial",
    "name": "Chicago Aerial Cityscape",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/f/f/b/744934-cityscape-desktop-wallpaper-1920x1080-for-windows-10.jpg"
  },
  {
    "id": "city-new-york-monochrome",
    "name": "New York Monochrome Skyline",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/0/b/3/744946-top-cityscape-desktop-wallpaper-1920x1200.jpg"
  },
  {
    "id": "city-kuala-lumpur-towers",
    "name": "Kuala Lumpur Twin Towers",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/c/c/3/744949-most-popular-cityscape-desktop-wallpaper-1920x1080-for-iphone-5s.jpg"
  },
  {
    "id": "city-night-manhattan-lights",
    "name": "Manhattan Night Lights",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/0/4/7/744952-download-cityscape-desktop-wallpaper-1920x1080-retina.jpg"
  },
  {
    "id": "city-new-york-deep-blue",
    "name": "New York Deep Blue Night",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/a/3/d/744954-widescreen-cityscape-desktop-wallpaper-1920x1080-for-iphone-5.jpg"
  },
  {
    "id": "city-new-york-golden-hour",
    "name": "New York Golden Hour",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/c/6/2/744960-cityscape-desktop-wallpaper-3840x2160-ios.jpg"
  },
  {
    "id": "city-night-skyscraper-rooftop",
    "name": "Night Skyscraper Rooftop",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/7/c/3/744971-best-cityscape-desktop-wallpaper-1920x1080-1080p.jpg"
  },
  {
    "id": "city-los-angeles-night",
    "name": "Los Angeles Night Skyline",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/3/b/5/745004-gorgerous-cityscape-desktop-wallpaper-1920x1200-photos.jpg"
  },
  {
    "id": "city-miami-night",
    "name": "Miami Night Skyline",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/6/f/0/745009-cool-cityscape-desktop-wallpaper-1920x1080-for-iphone-5s.jpg"
  },
  {
    "id": "city-santorini-evening",
    "name": "Santorini Evening",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/0/7/9/745031-cityscape-desktop-wallpaper-1920x1080-for-phones.jpg"
  },
  {
    "id": "city-new-york-purple-hour",
    "name": "New York Purple Hour",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/6/9/2/745029-cityscape-desktop-wallpaper-2048x1152-for-xiaomi.jpg"
  },
  {
    "id": "city-moscow-skyline-dusk",
    "name": "Moscow Skyline Dusk",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/0/5/a/745024-cityscape-desktop-wallpaper-1920x1080-lockscreen.jpg"
  },
  {
    "id": "city-night-moscow-river",
    "name": "Moscow River Night",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/7/2/1/745063-cityscape-desktop-wallpaper-1920x1080-download-free.jpg"
  },
  {
    "id": "city-night-modern-towers",
    "name": "Modern Towers at Night",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/b/1/f/745073-cityscape-desktop-wallpaper-2048x1280-windows-xp.jpg"
  },
  {
    "id": "fantasy-moonlit-meditation-spirit",
    "name": "Moonlit Fantasy Spirit",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/6/2/7/945894-fantasy-hd-wallpapers-1920x1080-windows-7.jpg"
  },
  {
    "id": "fantasy-enchanted-tree-homes",
    "name": "Enchanted Tree Homes",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/0/b/8/945908-fantasy-hd-wallpapers-1920x1080-cell-phone.jpg"
  },
  {
    "id": "fantasy-sky-heroine",
    "name": "Fantasy Heroine in Sky",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/5/0/9/945912-fantasy-hd-wallpapers-1920x1080-windows-xp.jpg"
  },
  {
    "id": "fantasy-spacecraft-clouds",
    "name": "Fantasy Spacecraft in Clouds",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/7/6/c/945914-fantasy-hd-wallpapers-1920x1080-for-hd-1080p.jpg"
  },
  {
    "id": "fantasy-stormy-ruined-city",
    "name": "Stormy Ruined City",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/4/9/0/945917-top-fantasy-hd-wallpapers-1920x1080-phone.jpg"
  },
  {
    "id": "fantasy-medieval-castle-town",
    "name": "Medieval Castle Town",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/d/d/3/945924-beautiful-fantasy-hd-wallpapers-2481x1600-laptop.jpg"
  },
  {
    "id": "fantasy-dark-forest-ruins",
    "name": "Dark Forest Ruins",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/1/0/4/945926-new-fantasy-hd-wallpapers-1920x1080-for-mac.jpg"
  },
  {
    "id": "fantasy-ruined-subway-city",
    "name": "Ruined Underground City",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/d/d/d/946001-popular-fantasy-hd-wallpapers-1920x1080-ios.jpg"
  },
  {
    "id": "fantasy-forest-waterfall-grove",
    "name": "Forest Waterfall Grove",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/1/d/e/946003-fantasy-hd-wallpapers-2560x1440-for-ipad-pro.jpg"
  },
  {
    "id": "fantasy-aquatic-city",
    "name": "Aquatic Fantasy City",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/2/4/8/946006-fantasy-hd-wallpapers-1920x1080-for-mobile.jpg"
  },
  {
    "id": "fantasy-dragon-rider",
    "name": "Dragon Rider",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/d/6/b/946010-fantasy-hd-wallpapers-1920x1080-photos.jpg"
  },
  {
    "id": "fantasy-island-castle",
    "name": "Island Castle",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/2/2/a/946015-top-fantasy-hd-wallpapers-2880x1800-image.jpg"
  },
  {
    "id": "fantasy-desert-canyon-rider",
    "name": "Desert Canyon Rider",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/4/0/b/946022-gorgerous-fantasy-hd-wallpapers-1920x1080-photos.jpg"
  },
  {
    "id": "fantasy-forest-archer",
    "name": "Forest Archer",
    "cat": "fantasy",
    "url": "https://wallpapertag.com/wallpaper/full/1/f/4/946023-new-fantasy-hd-wallpapers-1920x1080-full-hd.jpg"
  },
  {
    "id": "city-chicago-night",
    "name": "Chicago Night Skyline",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/e/c/0/745037-gorgerous-cityscape-desktop-wallpaper-1920x1080-ios.jpg"
  },
  {
    "id": "city-new-york-black-white",
    "name": "New York Black and White",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/a/5/b/745042-cityscape-desktop-wallpaper-1920x1200-pictures.jpg"
  },
  {
    "id": "city-detroit-night",
    "name": "Detroit Night Skyline",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/6/0/1/745049-gorgerous-cityscape-desktop-wallpaper-1920x1080.jpg"
  },
  {
    "id": "city-los-angeles-night-glow",
    "name": "Los Angeles Night Glow",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/9/f/5/745054-amazing-cityscape-desktop-wallpaper-2560x1600.jpg"
  },
  {
    "id": "city-new-york-sunset-aerial",
    "name": "New York Sunset Aerial",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/5/3/7/745088-cityscape-desktop-wallpaper-3840x2160-download-free.jpg"
  },
  {
    "id": "city-las-vegas-strip",
    "name": "Las Vegas Strip at Night",
    "cat": "city-night",
    "url": "https://wallpapertag.com/wallpaper/full/8/3/1/745158-cityscape-desktop-wallpaper-2000x1303-for-samsung.jpg"
  },
  {
    "id": "movies-popular-film-tv-poster-mosaic-01",
    "name": "Popular Movies and Series Poster Mosaic",
    "cat": "movies",
    "url": "https://images.squarespace-cdn.com/content/v1/610c0b8e6021504c9c302cdb/28959310-c340-4493-8e4e-40c12e06ecc8/North%2BAmerica%2Bpage%2Btitles.png?format=1000w"
  },
  {
    "id": "movies-classic-modern-poster-grid-01",
    "name": "Classic and Modern Movie Poster Grid",
    "cat": "movies",
    "url": "https://wallpaperflare.com/massive-grid-of-classic-and-modern-movie-posters-arranged-in-a-dense-collage-wallpaper-jcdbf"
  },
  {
    "id": "games-iconic-heroes-crossover-01",
    "name": "Iconic Video Game Heroes Crossover",
    "cat": "games",
    "url": "https://wallpapercrafter.com/desktop3/907707-Noctis-Final-Fantasy-XV-Kratos-God-of-War-Halo.jpg"
  },
  {
    "id": "games-assassins-creed-character-collage-01",
    "name": "Video Game Character Collage",
    "cat": "games",
    "url": "https://www.wallpaperflare.com/static/806/957/81/gordon-man-dante-ezio-auditore-da-firenze-samus-aran-wallpaper.jpg"
  },
  {
    "id": "space-cosmic-nebula-01",
    "name": "Cosmic Nebula",
    "cat": "space",
    "url": "https://wallpapers.com/images/hd/cosmic-4k-9c9o1lqn9n9bt2pf.jpg"
  },
  {
    "id": "landscapes-alpine-mountain-lake-01",
    "name": "Alpine Mountain Lake Reflection",
    "cat": "landscapes",
    "url": "https://images7.alphacoders.com/108/1080598.jpg"
  },
  {
    "id": "games-character-roster-crossover-02",
    "name": "Video Game Characters Roster",
    "cat": "games",
    "url": "https://wallpaperaccess.com/full/774728.jpg"
  },
  {
    "id": "seasons-four-season-panels-02",
    "name": "Four Seasons Nature Panels",
    "cat": "seasons",
    "url": "https://miro.medium.com/1%2AhvHhWKqQOYgu5Bvc4wfXYQ.jpeg"
  },
  {
    "id": "seasons-winter-snow-mountains-02",
    "name": "Winter Snow Mountain Landscape",
    "cat": "seasons",
    "url": "https://wallpaper-house.com/data/out/8/wallpaper2you_288540.jpg"
  },
  {
    "id": "movies-movie-tv-poster-wall-02",
    "name": "Movie and TV Poster Wall",
    "cat": "movies",
    "url": "https://i.pinimg.com/1200x/51/62/84/516284904599747f8aae5319fee0a1a0.jpg"
  },
  {
    "id": "discord-purple-community-logo-wallpaper-02",
    "name": "Discord Community Logo Wallpaper",
    "cat": "discord",
    "url": "https://assets.cdn.filesafe.space/H12yHzS5PDSz1dtmxbxH/media/6356faa02e16795749337b3e.jpeg"
  },
  {
    "id": "discord-purple-neon-logo-wallpaper-03",
    "name": "Purple Neon Discord Logo",
    "cat": "discord",
    "url": "https://wallpapers.com/images/hd/discord-logo-r7hdrvrk0v1xgsr1.jpg"
  },
  {
    "id": "movies-wikimedia-movie-poster-collage-03",
    "name": "Movie Poster Collage",
    "cat": "movies",
    "url": "https://upload.wikimedia.org/wikipedia/commons/7/73/Movie_poster_collage.png"
  },
  {
    "id": "space-public-domain-nebula-milky-way-05",
    "name": "Galaxy Nebula Stars and Milky Way",
    "cat": "space",
    "url": "https://www.publicdomainpictures.net/pictures/430000/velka/galaxis-nebula-sterne-weltraum-1641701178HeV.jpg"
  },
  {
    "id": "movies-wallpaperflare-poster-mosaic-02",
    "name": "Classic and Modern Movie Poster Mosaic",
    "cat": "movies",
    "url": "https://c4.wallpaperflare.com/wallpaper/529/3/massive-grid-of-classic-and-modern-movie-posters-arranged-in-a-dense-collage-wallpaper-preview.jpg"
  },
  {
    "id": "games-final-fantasy-zack-cloud-02",
    "name": "Final Fantasy VII — Zack and Cloud",
    "cat": "games",
    "url": "https://r4.wallpaperflare.com/wallpaper/929/429/298/zack-fair-cloud-strife-final-fantasy-vii-video-game-characters-hd-wallpaper-b8662dd870a03c88804cf1ee48c2240a.jpg"
  },
  {
    "id": "movies-streaming-hits-collage-03",
    "name": "Streaming Hits Movie and Series Collage",
    "cat": "movies",
    "url": "https://images.perthnow.com.au/publication/C-17802878/e2c9eb1049b6522c43fbba2b4b2ccb1080d86390-16x9-x0y286w2896h1629.jpg"
  },
  {
    "id": "games-video-game-characters-wallpaper-03",
    "name": "Video Game Characters Wallpaper",
    "cat": "games",
    "url": "https://cdn.wallpapersafari.com/54/27/nluZwYK.jpg"
  },
  {
    "id": "games-video-game-character-collage-04",
    "name": "Video Game Character Collage",
    "cat": "games",
    "url": "https://images2.alphacoders.com/141/thumb-1920-141972.jpg"
  },
  {
    "id": "discord-community-network-purple-05",
    "name": "Discord Community Network",
    "cat": "discord",
    "url": "https://eu-images.contentstack.com/v3/assets/blt740a130ae3c5d529/blt6fbdb1e9ed7829fb/6ab3fadacc9371b224931b5d/New_Project%2844%29.png?auto=webp&disable=upscale&quality=80&width=1400"
  },
  {
    "id": "movies-tv-series-poster-collage-04",
    "name": "TV Series Poster Collage",
    "cat": "movies",
    "url": "https://wallpapercrafter.com/desktop1/676637-Bates-Motel-Breaking-Bad-Dexter-Friedrich-Nietzsche.jpg"
  },
  {
    "id": "seasons-four-seasons-nature-art-05",
    "name": "Four Seasons in a Single Frame",
    "cat": "seasons",
    "url": "https://www.kompozisyontv.com.tr/uploads/img_3438636082.webp"
  },
  {
    "id": "movies-tv-series-character-poster-collage",
    "name": "TV Series Character Poster Collage",
    "cat": "movies",
    "url": "https://pbs.twimg.com/media/G-v0AUWbQAUeDDQ.jpg"
  },
  {
    "id": "games-video-game-crossover-heroes",
    "name": "Video Game Crossover Heroes",
    "cat": "games",
    "url": "https://wallpapercrafter.com/th8004/1163441-halo-metal-gear-solid-metal-gear-solid-alan-wake.jpg"
  },
  {
    "id": "games-gaming-heroes-wallpaper",
    "name": "Gaming Heroes Wallpaper",
    "cat": "games",
    "url": "https://wallpapers.com/images/hd/game-pictures-0tiuxoc9tpmh9rlu.jpg"
  },
  {
    "id": "space-hubble-ngc-1961-galaxy",
    "name": "Hubble NGC 1961 Galaxy",
    "cat": "space",
    "url": "https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/galaxies/spiral/Hubble_NGC1961_potw2517a.jpg?crop=faces%2Cfocalpoint&fit=crop&h=3799&w=4025"
  },
  {
    "id": "landscapes-alpine-mirror-lake",
    "name": "Alpine Mirror Lake",
    "cat": "landscapes",
    "url": "https://gungunpriatna.com/static/images/canada/mountains.jpg"
  },
  {
    "id": "landscapes-coastal-aerial-panorama",
    "name": "Coastal Aerial Panorama",
    "cat": "landscapes",
    "url": "https://images.unsplash.com/photo-1501785888041-af3ef285b470"
  },
  {
    "id": "discord-neon-discord-logo",
    "name": "Neon Discord Logo",
    "cat": "discord",
    "url": "https://i0.wp.com/wallpaperaccess.com/full/5578407.jpg"
  },
  {
    "id": "gradients-pastel-dreams-gradient",
    "name": "Pastel Dreams Gradient",
    "cat": "gradients",
    "url": "https://vulplex.com/images/featured/Vibrant-Pastel-Gradient-Wallpaper-Abstract-Smooth-Design-66e559e0dbf63.jpg"
  },
  {
    "id": "gradients-soft-pastel-gradient-background",
    "name": "Soft Pastel Gradient Background",
    "cat": "gradients",
    "url": "https://images.squarespace-cdn.com/content/v1/66ec84eed793841feb63da3e/9e7f06b4-7dd2-46c2-b228-3518daa98458/Vitality%2BAesthetics%2Band%2BWellness%2B%2BPomeroy%2C%2BOH%2B45769.png?format=2500w"
  }
  ,
  {
    "id": "space-hubble-blue-reflection-nebula",
    "name": "Hubble — Blue Reflection Nebula",
    "cat": "space",
    "url": "https://images.unsplash.com/photo-1732293696703-41b32392b454?auto=format&fit=crop&fm=jpg&ixid=M3wxMjA3fDB8MHxwaG90by1yZWxhdGVkfDM4fHx8ZW58MHx8fHx8&ixlib=rb-4.1.0&q=60&w=3000"
  },
  {
    "id": "games-neon-gaming-controller",
    "name": "Neon Gaming Controller",
    "cat": "games",
    "url": "https://www.fotobehang.com/media/catalog/product/cache/871f459736130e239a3f5e6472128962/w/1/w15949-small_vxizvxhagfcqt1k3.jpg"
  }
  ,
  {
    "id": "movies-tv-series-ensemble-02",
    "name": "Top Television Series Montage",
    "cat": "movies",
    "url": "https://img.asmedia.epimg.net/resizer/v2/EKJGW4F25NHPHJW62QCONEVSUI.jpg?auth=da62c46cbd729dbcc3014444fbb71ed4391919ec1ae6dafc25780791b44d6317&height=828&smart=true&width=1472"
  }
  ,
  {
    "id": "space-jwst-nebula-01",
    "name": "James Webb — Nebula",
    "cat": "space",
    "url": "https://science.nasa.gov/wp-content/uploads/2023/07/stsci-01h44ay5ztcv1npb227b2p650j-temp.png?w=1536"
  },
  {
    "id": "games-horizon-forbidden-west-02",
    "name": "Horizon Forbidden West — Key Art",
    "cat": "games",
    "url": "https://www.playstation.com/content/dam/global_pdc/en/games/wallpapers/horizon-forbidden-west/horizon-forbidden-west-desktop-02-wallpaper-04-en-18jun20.jpg"
  },
  {
    "id": "movies-mandalorian-stranger-things-02",
    "name": "The Mandalorian and Stranger Things",
    "cat": "movies",
    "url": "https://hips.hearstapps.com/hmg-prod/images/franquicias-mas-exitosas-cine-television-streaming-fotogramas-1606917012.jpg?crop=0.494xw%3A0.965xh%3B0.252xw%2C0.00639xh&resize=1200%3A%2A"
  },
  {
    "id": "gradients-gradient-wave-02",
    "name": "Gradient Wave — Orange and Blue",
    "cat": "gradients",
    "url": "https://images.wallpapersden.com/image/download/gradient-wave_a21qaWiUmZqaraWkpJRobWllrWdpZWU.jpg"
  }
  ,
  {
    "id": "discord-celebration-purple-logo-02",
    "name": "Discord Celebration — Purple Logo",
    "cat": "discord",
    "url": "https://m.media-amazon.com/images/M/MV5BOWY5MzViODMtZTdlYy00NmY2LTkwMGMtNTY1ZGM4OGFiMzYxXkEyXkFqcGc%40._V1_.jpg"
  },
  {
    "id": "discord-purple-wave-logo-02",
    "name": "Discord Logo on Purple Background",
    "cat": "discord",
    "url": "https://cdn.tgdd.vn/News/Thumb/1556539/IGN-Nordic-copy-1200x675.jpg"
  },
  {
    "id": "seasons-seasonal-forest-panels-02",
    "name": "Seasonal Forest Transitions",
    "cat": "seasons",
    "url": "https://prod-zasadminch-hcms-sdweb.imgix.net/2025/12/05/a66643d8-3fb3-4f2b-b165-886b283ba250.png?auto=format&rect=83%2C0%2C1333%2C750&w=1024"
  },
  {
    "id": "landscapes-jiuzhaigou-autumn-waterfalls-02",
    "name": "Jiuzhaigou Autumn Waterfalls",
    "cat": "landscapes",
    "url": "https://34081786.s21i.faiusr.com/4/ABUIABAEGAAgkInl0AYo55aHgQIwqhU4-ws.png"
  }
  ,
  {
    "id": "seasons-four-seasons-collage-03",
    "name": "Four Seasons Nature Collage",
    "cat": "seasons",
    "url": "https://kartin.papik.pro/uploads/posts/2023-06/1687256893_kartin-papik-pro-p-kartinki-priroda-zima-vesna-leto-osen-4.jpg"
  },
  {
    "id": "discord-festive-purple-logo-03",
    "name": "Discord Logo on Festive Background",
    "cat": "discord",
    "url": "https://sellhub.fr/f/00635a46-b16f-4e4c-b117-672745162e65.webp"
  }
  ,
  {
    "id": "games-hogwarts-legacy-key-art-04",
    "name": "Hogwarts Legacy — Key Art",
    "cat": "games",
    "url": "https://www.4gamer.net/games/529/G052960/20220318022/SS/013.jpg"
  },
  {
    "id": "gradients-diagonal-gradient-wallpaper-04",
    "name": "Abstract Diagonal Gradient",
    "cat": "gradients",
    "url": "https://images.hdqwalls.com/wallpapers/gradient-art-abstract-4k-z7.jpg"
  }
  ,
  {
    "id": "games-minecraft-dungeons-xbox-01",
    "name": "Minecraft Dungeons — Xbox Key Art",
    "cat": "games",
    "url": "https://assets.xboxservices.com/assets/3c/b5/3cb5bdf1-22f7-46cc-ad96-15050ecbd3da.jpg?n=Accessories-Hub_404-Image-0_MC-Dungeons_1200x675.jpg"
  },
  {
    "id": "games-grounded-xbox-01",
    "name": "Grounded — Xbox Key Art",
    "cat": "games",
    "url": "https://assets.xboxservices.com/assets/08/07/0807436a-b001-4097-be36-b0e5c0b9d09c.jpg?n=Accessories-Hub_404-Image-0_Grounded_1200x675.jpg"
  },
  {
    "id": "games-sea-of-thieves-xbox-01",
    "name": "Sea of Thieves — Xbox Key Art",
    "cat": "games",
    "url": "https://assets.xboxservices.com/assets/70/56/7056e799-3803-4187-8ca3-8fb7dbdc7ac1.jpg?n=Accessories-Hub_404-Image-0_SoT_1200x675+2.jpg"
  },
  {
    "id": "games-ori-xbox-01",
    "name": "Ori — Xbox Key Art",
    "cat": "games",
    "url": "https://assets.xboxservices.com/assets/f9/20/f92009f1-8ed5-4922-8b5b-ccda80ff5c05.jpg?n=Accessories-Hub_404-Image-0_Ori_1200x675+2.jpg"
  }
  ,
  {
    "id": "space-nasa-nebula-photograph-02",
    "name": "NASA — Deep-Space Nebula",
    "cat": "space",
    "url": "https://images.unsplash.com/photo-1706800696671-570820e7ff39?fm=jpg&ixid=M3wxMjA3fDB8MHxwaG90by1yZWxhdGVkfDE4fHx8ZW58MHx8fHx8&ixlib=rb-4.1.0&q=60&w=3000"
  },
  {
    "id": "movies-tv-series-poster-collage-05",
    "name": "Top TV Series Posters — Collage",
    "cat": "movies",
    "url": "https://media-cdn.t24.com.tr/media/library/2025/01/1736080463560-indir-4-1.png"
  },
  {"id":"level-gallery-340","name":"Four Seasons Nature Panels","cat":"seasons","url":"https://images.squarespace-cdn.com/content/5ac3533bb27e39f181f34a32/1621523409474-HL7ZDN2F6C9E13LBY3UK/445409.jpg?content-type=image%2Fjpeg&format=1500w"},
  {"id":"level-gallery-341","name":"Misty Mountain Waterfall","cat":"landscapes","url":"https://images.unsplash.com/photo-1597099911706-1f7c9ba6839b?auto=format&fit=crop&fm=jpg&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTJ8fHdhdGVyZmFsbCUyMGxhbmRzY2FwZXxlbnwwfHwwfHx8MA%3D%3D&ixlib=rb-4.1.0&q=60&w=3000"},
  {"id":"level-gallery-342","name":"James Webb Telescope Highlights","cat":"space","url":"https://petapixel.com/assets/uploads/2022/12/JWSTfeature-1536x806.jpg"},
  {"id":"level-gallery-343","name":"Towerborne Official Key Art","cat":"games","url":"https://xboxwire.thesourcemediaassets.com/sites/8/2026/01/364821_Secondary_Key-Art_Horizontal_9600x5400_RGB-copy-96baae0a2ad1655e4f5a-8382e29cfe9f590c9ae4.jpg"},
  {"id":"level-gallery-340","name":"Alpine Lake in Mountain Valley","cat":"landscapes","url":"https://www.digitalphoto.de/media/digitalphoto/styles/thumb_6/public/images/2019/02/adobestock_95450635.jpeg?itok=Tsc_6FwO"},
  {"id":"level-gallery-341","name":"Carina Nebula Webb View","cat":"space","url":"https://www.plattformj.ch/opengraph/gosimg00yT0384000080808000000012018yeg.jpg"},
  {"id":"level-gallery-342","name":"Four Seasons of a Lone Tree","cat":"seasons","url":"https://img.ephoto.sk/data/users/22089/photos/8eb0727deaafcf6bf077be584ba23cc734c4ef0e_large.jpg"},
  {"id":"level-gallery-343","name":"Discord Logo Purple Geometry","cat":"discord","url":"https://a.allegroimg.com/original/1eeaa8/35e1fcd4424a8e008b00d8a5f6f5"},
  {"id":"level-gallery-344","name":"Towerborne Character Key Art","cat":"games","url":"https://p2.trrsf.com/image/fget/cf/1200/900/middle/images.terra.com/2026/01/09/towerborne-1h82109ctowfs.jpg"},
  {"id":"level-gallery-349","name":"Blue Alpine Lake","cat":"landscapes","url":"https://images.unsplash.com/photo-1793216898756-b727ee093abe?auto=format&fit=crop&fm=jpg&ixid=NHwxMjA3fDA%3D&ixlib=rb-4.1.0&q=60&w=3000"},
  {"id":"level-gallery-350","name":"Alpine Lake Reflection","cat":"landscapes","url":"https://images.unsplash.com/photo-1789414296604-da7fbaeedcec?auto=format&fit=crop&fm=jpg&ixid=NHwxMjA3fDA%3D&ixlib=rb-4.1.0&q=60&w=3000"},
  {"id":"level-gallery-351","name":"Snowy Mountain Lake","cat":"landscapes","url":"https://images.unsplash.com/photo-1792789005984-f6e405eb3362?auto=format&fit=crop&fm=jpg&ixid=NHwxMjA3fDA%3D&ixlib=rb-4.1.0&q=60&w=3000"},
  {"id":"level-gallery-352","name":"Pillars of Creation","cat":"space","url":"https://s2-techtudo.glbimg.com/YPnGSGeOYU7OrlxoJKxY_-PPazE%3D/0x0%3A2104x1937/984x0/smart/filters%3Astrip_icc%28%29/i.s3.glbimg.com/v1/AUTH_08fbf48bc0524877943fe86e43087e7a/internal_photos/bs/2020/V/H/SDEfUITqWW9BQqgBD8BA/nasa.jpg"},
  {"id":"level-gallery-353","name":"Dragon Age The Veilguard","cat":"games","url":"https://s25.q4cdn.com/103200307/files/doc_multimedia/2024/8/1008733124/Dragon_Age_The_Veilguard_Logo_16x9_72dpi_RGB_%281%29.jpg"},
  {"id":"level-gallery-354","name":"Clair Obscur Expedition 33","cat":"games","url":"https://www.gamereactor.it/media/20/clairobscure_4272083b.jpg"},
  {"id":"level-gallery-355","name":"Four Seasons Nature","cat":"seasons","url":"https://100urokov.ru/images/okruzh-mir/2klass/4urok/21hfgh.webp"},
  {"id":"level-gallery-356","name":"Oblivion Movie Poster","cat":"movies","url":"https://www.10wallpaper.com/wallpaper/1920x1200/1303/Oblivion_2013_Movie_HD_Desktop_Wallpaper_12_1920x1200.jpg"},
  {"id":"level-gallery-357","name":"Mittersill Alpine Valley","cat":"landscapes","url":"https://images.trvl-media.com/place/6123483/d98a0b67-0c91-4fc0-8d9a-44fd42afaf4c.jpg"},
  {"id":"level-gallery-358","name":"Monster Hunter Stories 3","cat":"games","url":"https://fanatical.imgix.net/product/original/87855dea-5bdb-4299-9843-0b19959f1454.jpeg?auto=compress%2Cformat&fit=crop&h=745&w=1324"},
  {"id":"level-gallery-359","name":"Hubble 35th Anniversary Mosaic","cat":"space","url":"https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/releases/2025/04/STScI-01JQCCTHRH3G9SQJ5QR84GEP0M.tif?fit=clip&format=jpeg&w=1800"},
  {"id":"level-gallery-360","name":"Planetary Nebula NGC 2899","cat":"space","url":"https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/releases/2025/04/STScI-01JQCE78E6DK196HZYF5KCVEYT.tif?fit=clip&format=jpeg&w=1800"},
  {"id":"level-gallery-361","name":"Dark Clouds in Rosette Nebula","cat":"space","url":"https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/releases/2025/04/STScI-01JQCEYWAF3QJHV0TR7Q1B0FED.tif?fit=clip&format=jpeg&w=1800"},
  {"id":"level-gallery-362","name":"Spiral Galaxy NGC 5335","cat":"space","url":"https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/releases/2025/04/STScI-01JQCFPAES3ND3FHAVTAWAECD2.tif?fit=clip&format=jpeg&w=1800"},
  {"id":"level-gallery-363","name":"Hubble Euclid Cats Eye Nebula","cat":"space","url":"https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/nebulae/planetary/cats_eye_2026/Hubble_Euclid_CatsEye_2026_LargeJPG_potm2602a.jpg"},
  {"id":"level-gallery-364","name":"Crab Nebula 2026","cat":"space","url":"https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/releases/2026/03/STScI-01KJQWS2TX2REXHGQ32X7EJ7V1.jpg"},
  {"id":"level-gallery-365","name":"Flame Nebula NGC 2024","cat":"space","url":"https://assets.science.nasa.gov/content/dam/science/missions/webb/science/2025/03/STScI-01JKRS4JK3S68MRM5WPMEJNBC7.png/jcr:content/renditions/Compass%20and%20Scale%20Image.png"},
  {"id":"level-gallery-366","name":"Hubble NGC 5643 Galaxy","cat":"space","url":"https://scientias.nl/wp-content/uploads/2024/12/potw2450a-1.jpg"},
  {"id":"level-gallery-367","name":"Mountain Lake Reflection","cat":"landscapes","url":"https://images.wallpaperscraft.com/image/single/lake_trees_mountains_801550_1920x1080.jpg"},
  {"id":"level-gallery-368","name":"Mountain Waterfall and Lake","cat":"landscapes","url":"https://wideopen.travel/wp-content/uploads/2023/04/wodospad-small.webp"},
  {"id":"level-gallery-369","name":"Alpine Lake Landscape","cat":"landscapes","url":"https://www.2008php.com/2015_Website_appreciate/2015-09-15/20150915002916.jpg"},
  {"id":"level-gallery-370","name":"Mountain Range Photography","cat":"landscapes","url":"https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-371","name":"Japan Four Seasons","cat":"seasons","url":"https://www.maff.go.jp/e/policies/market/washoku-world-challenge/en/img/images/article_02-1.jpg"},
  {"id":"level-gallery-372","name":"Autumn Forest Season","cat":"seasons","url":"https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-373","name":"Spring Blossoms Season","cat":"seasons","url":"https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-374","name":"Summer Green Fields","cat":"seasons","url":"https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-375","name":"Split Fiction Official Key Art","cat":"games","url":"https://media.contentapi.ea.com/content/dam/splitfiction-keyart-rgb-1920x1080.jpg.adapt.1456w.jpg"},
  {"id":"level-gallery-376","name":"Grand Theft Auto VI Key Art","cat":"games","url":"https://www.igrandtheftauto.com/content/images/xxl/gta-vi-key-3840x2160.jpg"},
  {"id":"level-gallery-377","name":"Cyberpunk 2077 Game Art","cat":"games","url":"https://cdn.cloudflare.steamstatic.com/steam/apps/1091500/header.jpg"},
  {"id":"level-gallery-378","name":"Movie Poster Collection","cat":"movies","url":"https://wallpapers.com/images/hd/movie-poster-background-wg5mxe6b7djul0a8.jpg"},
  {"id":"level-gallery-379","name":"N44 Superbubble Nebula","cat":"space","url":"https://assets.science.nasa.gov/dynamicimage/assets/science/cds/svs/a010000/a014000/a014018/hubble_n44_wfc3_large.jpg?fit=clip&h=2000&w=2000"},
  {"id":"level-gallery-380","name":"Hubble NGC 4394 Galaxy","cat":"space","url":"https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/galaxies/spiral/Hubble_NGC4394_potw2605a.jpg"},
  {"id":"level-gallery-381","name":"NASA Multi-Telescope Cosmic Showcase","cat":"space","url":"https://d2pn8kiwq2w21t.cloudfront.net/images/1-MAIN-four_panel.width-1024.png"},
  {"id":"level-gallery-382","name":"Hubble NGC 2566 Galaxy","cat":"space","url":"https://scx2.b-cdn.net/gfx/news/hires/2024/hubble-spies-a-cosmic.jpg"},
  {"id":"level-gallery-383","name":"Hubble NGC 4536 Galaxy","cat":"space","url":"https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/galaxies/spiral/Hubble_NGC4536_mosaic_3_flat_newcont_FINAL.jpg?crop=faces%2Cfocalpoint&fit=crop&h=976&w=2000"},
  {"id":"level-gallery-384","name":"Webb Tarantula Nebula","cat":"space","url":"https://stsci-opo.org/STScI-01GA76M1VVG0EPWYN8N7B0SVRW.png"},
  {"id":"level-gallery-385","name":"Trifid Nebula Hubble View","cat":"space","url":"https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/releases/2026/04/STScI-01KNJAW2K6J7EHY6FWDYRBQ6XT.jpg?fit=clip&h=1312&w=2000"},
  {"id":"level-gallery-386","name":"Alpine Lake Reflection","cat":"landscapes","url":"https://images.squarespace-cdn.com/content/v1/62fe5f8889305b066ff7064d/1713675015778-N4RRWSDUUXSQBL6R28ON/image-asset.jpeg"},
  {"id":"level-gallery-387","name":"Alpine Lake Boats","cat":"landscapes","url":"https://images.unsplash.com/photo-1457461027293-311fd5a4a6d6?ixlib=rb-1.2.1&auto=format&fit=crop&w=2000&q=85"},
  {"id":"level-gallery-388","name":"Mountain Lake Shore","cat":"landscapes","url":"https://images.unsplash.com/photo-1471189641895-16c58a695bcb?ixlib=rb-1.2.1&auto=format&fit=crop&w=2000&q=85"},
  {"id":"level-gallery-389","name":"Snowy Mountain Forest","cat":"landscapes","url":"https://images.unsplash.com/photo-1454496522488-7a8e488e8606?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-390","name":"Waterfall Forest","cat":"landscapes","url":"https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-391","name":"Forest Mountain Landscape","cat":"landscapes","url":"https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-392","name":"Alpine Lake View","cat":"landscapes","url":"https://pub-4377bbf5114e456daa763ab809a89490.r2.dev/blog-images/1767134382904-gnjh1v.png"},
  {"id":"level-gallery-393","name":"Fall Guys Colorful Key Art","cat":"games","url":"https://cdn2.unrealengine.com/fg-10-3-evg-keyart-withlogo-1920x1080-11-1920x1080-a9b6fd3e373a.png?resize=1&w=1920"},
  {"id":"level-gallery-394","name":"Animal Crossing Island Art","cat":"games","url":"https://www.nintendo.com/eu/media/images/11_square_images/games_18/nintendo_switch_5/SQ_NSwitch_AnimalCrossingNewHorizons.jpg"},
  {"id":"level-gallery-395","name":"Stardew Valley Title Art","cat":"games","url":"https://img.opencritic.com/game/2242/GfWIQG0t.jpg"},
  {"id":"level-gallery-396","name":"Super Mario Bros Wonder Art","cat":"games","url":"https://eu-images.contentstack.com/v3/assets/blt740a130ae3c5d529/blt1fe33055776ef975/65ca3d675a8591040af2b82e/Super_Mario_Bros_Wonder_Header.png?auto=webp&disable=upscale&format=jpg&quality=80&width=1280"},
  {"id":"level-gallery-397","name":"Kirby Forgotten Land Art","cat":"games","url":"https://tinfoil.media/ti/01004D300C5AE000/0/0/"},
  {"id":"level-gallery-398","name":"Four Seasons Hillside","cat":"seasons","url":"https://img.ephoto.sk/data/users/22089/photos/976e3e5952ab61dc7c5a5c1eedb9b17b7cdea98e_large.jpg"},
  {"id":"level-gallery-399","name":"Four Seasons Park","cat":"seasons","url":"https://s.calendarr.com/upload/articles/se/as/seasons-of-the-year-in-the-united-states_f_usa_l.jpg"},
  {"id":"level-gallery-400","name":"Four Seasons Countryside","cat":"seasons","url":"https://www.efoto.lt/files/images/54632/ContactSheet-001-web.jpg"},
  {"id":"level-gallery-401","name":"Seasonal Landscape Progression","cat":"seasons","url":"https://purple-cdn.web-apps-prod.wo-cloud.com/purple/0f7a645f-e3c1-4a9c-a6dd-ccfa5dff68a7/ccaeda65-166e-49c6-bbcd-ece973f0339c/a40a0201-3e38-48de-890a-dd1e6d689cea/09fec68f-4698-42a0-9442-c256afefbebb.jpg"},
  {"id":"level-gallery-402","name":"Abstract Gradient Blue Orange","cat":"gradients","url":"https://wallpapershome.com/images/wallpapers/abstract-gradient-background-3840x2160-modern-aesthetic-gradient-design-27519.jpg"},
  {"id":"level-gallery-403","name":"Color Noise Abstract Gradient","cat":"gradients","url":"https://r1.ilikewallpaper.net/ipad-pro-wallpapers/download-143834/color-noise-abstract-8k.jpg"},
  {"id":"level-gallery-404","name":"Flowing Purple Blue Orange Gradient","cat":"gradients","url":"https://d16qp92u5x17m8.cloudfront.net/22909.jpeged2l1780428468.jpeg?quality=80&type=jpg&width=1568"},
  {"id":"level-gallery-405","name":"Soft Purple Blue Orange Waves","cat":"gradients","url":"https://www.museums.us/images/museums/BackupImage.jpg"},
  {"id":"level-gallery-406","name":"Discord Purple Gradient Mark","cat":"discord","url":"https://s.yimg.com/ny/api/res/1.2/5JCS9U39KJe61d6JTXHT2g--/YXBwaWQ9aGlnaGxhbmRlcjt3PTI0MDA7aD0xMjYy/https%3A/s.yimg.com/os/creatr-uploaded-images/2024-03/044dff70-e09a-11ee-b8bf-2bc726da3fa9"},
  {"id":"level-gallery-407","name":"Discord Blue Gradient Logo","cat":"discord","url":"https://pic.clubic.com/5ca83ddf2214363/1919x1079/smart/discord.png"},
  {"id":"level-gallery-408","name":"Discord Neon Grid Logo","cat":"discord","url":"https://pbs.twimg.com/amplify_video_thumb/1996647705565974528/img/nMVUxqqGDplAk1D1.jpg"},
  {"id":"level-gallery-409","name":"Hourglass Nebula MyCn18","cat":"space","url":"https://images-assets.nasa.gov/image/PIA14442/PIA14442~orig.jpg"},
  {"id":"level-gallery-410","name":"Necklace Nebula","cat":"space","url":"https://images-assets.nasa.gov/image/GSFC_20171208_Archive_e001840/GSFC_20171208_Archive_e001840~orig.jpg"},
  {"id":"level-gallery-411","name":"NGC 2074 Star Birth Region","cat":"space","url":"https://images-assets.nasa.gov/image/PIA10957/PIA10957~orig.jpg"},
  {"id":"level-gallery-412","name":"Pillars of Creation Eagle Nebula","cat":"space","url":"https://science.nasa.gov/wp-content/uploads/2023/04/hubble-explore-light-eagle-nebula-visible-2-jpg.webp"},
  {"id":"level-gallery-413","name":"Hubble Deep Field Galaxies","cat":"space","url":"https://images-assets.nasa.gov/image/PIA12110/PIA12110~orig.jpg"},
  {"id":"level-gallery-414","name":"Bedin 1 Dwarf Galaxy","cat":"space","url":"https://images-assets.nasa.gov/image/bedin1/bedin1~orig.jpg"},
  {"id":"level-gallery-415","name":"47 Tucanae Star Cluster","cat":"space","url":"https://images-assets.nasa.gov/image/hubble-catches-stellar-exodus-in-action_17644845341_o/hubble-catches-stellar-exodus-in-action_17644845341_o~large.jpg?crop=faces%2Cfocalpoint&fit=clip&h=1879&w=1920"},
  {"id":"level-gallery-416","name":"Crab Nebula Herschel Hubble","cat":"space","url":"https://images-assets.nasa.gov/image/PIA17563/PIA17563~large.jpg"},
  {"id":"level-gallery-417","name":"Saturn Aurora Hubble View","cat":"space","url":"https://science.nasa.gov/wp-content/uploads/2021/12/hubble-saturn-aurorae-stsci-01evt89ajbk4fne7w4c4b4nqwz-jpg.webp"},
  {"id":"level-gallery-418","name":"NGC 5283 Lenticular Galaxy","cat":"space","url":"https://science.nasa.gov/wp-content/uploads/2023/06/hubble-ngc5283-v4-mstr-flat-final-jpg.webp"},
  {"id":"level-gallery-419","name":"The Mice Interacting Galaxies","cat":"space","url":"https://science.nasa.gov/wp-content/uploads/2023/04/the_mice-jpg.webp"},
  {"id":"level-gallery-420","name":"Toy Story Andy's Room","cat":"movies","url":"https://lumiere-a.akamaihd.net/v1/images/sa_pixar_virtualbg_toystory_16x9_8461039f.jpeg?download=true"},
  {"id":"level-gallery-421","name":"Incredibles 2 Home Background","cat":"movies","url":"https://lumiere-a.akamaihd.net/v1/images/sa_pixar_virtualbg_incredibles2_16x9_149dbf8d.jpeg?download=true"},
  {"id":"level-gallery-422","name":"Up Carl and Ellie's Living Room","cat":"movies","url":"https://lumiere-a.akamaihd.net/v1/images/sa_pixar_virtualbg_up_16x9_1f36fba7.jpeg?download=true"},
  {"id":"level-gallery-423","name":"Ratatouille Kitchen Background","cat":"movies","url":"https://lumiere-a.akamaihd.net/v1/images/sa_pixar_virtualbg_ratatouille_16x9_635a16bd.jpeg?download=true"},
  {"id":"level-gallery-424","name":"Brave Forest Background","cat":"movies","url":"https://lumiere-a.akamaihd.net/v1/images/sa_pixar_virtualbg_brave_16x9_41b1e6e3.jpeg?download=true"},
  {"id":"level-gallery-425","name":"The Good Dinosaur Landscape","cat":"movies","url":"https://lumiere-a.akamaihd.net/v1/images/sa_pixar_virtualbg_gooddino_16x9_c4e0dd5a.jpeg?download=true"},
  {"id":"level-gallery-426","name":"Finding Nemo Reef Background","cat":"movies","url":"https://lumiere-a.akamaihd.net/v1/images/sa_pixar_virtualbg_findingnemo_16x9_f74d315e.jpeg?download=true"},
  {"id":"level-gallery-427","name":"A Bug's Life Meadow Background","cat":"movies","url":"https://lumiere-a.akamaihd.net/v1/images/sa_pixar_virtualbg_bugslife_16x9_d75b729e.jpeg?download=true"},
  {"id":"level-gallery-428","name":"Monsters Inc Factory Background","cat":"movies","url":"https://lumiere-a.akamaihd.net/v1/images/sa_pixar_virtualbg_monstersinc_16x9_9730df7f.jpeg?download=true"},
  {"id":"level-gallery-429","name":"Cars 3 Racing Background","cat":"movies","url":"https://lumiere-a.akamaihd.net/v1/images/sa_pixar_virtualbg_cars3_16x9_8c10e252.jpeg?download=true"},
  {"id":"level-gallery-430","name":"Inside Out Headquarters Background","cat":"movies","url":"https://lumiere-a.akamaihd.net/v1/images/sa_pixar_virtualbg_insideout_16x9_cbaa0517.jpeg?download=true"},
  {"id":"level-gallery-431","name":"WALL-E Axiom Background","cat":"movies","url":"https://lumiere-a.akamaihd.net/v1/images/sa_pixar_virtualbg_walle_16x9_3be8967c.jpeg?download=true"},
  {"id":"level-gallery-432","name":"Coco Land of the Dead Background","cat":"movies","url":"https://lumiere-a.akamaihd.net/v1/images/sa_pixar_virtualbg_coco_16x9_9ccd7110.jpeg?download=true"},
  {"id":"level-gallery-433","name":"Emerald Mirror Mountain Lake","cat":"landscapes","url":"https://images.alphacoders.com/887/thumb-1920-887869.jpg"},
  {"id":"level-gallery-434","name":"Winter Snow Forest","cat":"seasons","url":"https://s2.best-wallpaper.net/wallpaper/1920x1200/1301/Winter-landscape-snow-forest_1920x1200.jpg"},
  {"id":"level-gallery-435","name":"Winter Alpine Lake Reflection","cat":"seasons","url":"https://img.goodfon.ru/original/2048x1365/1/2e/priroda-zima-sneg-gory-ozero-les.jpg"},
  {"id":"level-gallery-436","name":"Spring Cherry Blossoms","cat":"seasons","url":"https://images7.alphacoders.com/818/thumb-1920-818974.jpg"},
  {"id":"level-gallery-437","name":"Summer Meadow Blue Sky","cat":"seasons","url":"https://www.zastavki.com/pictures/originals/2018Nature___Seasons___Summer_A_green_summer_meadow_under_a_blue_sky_with_white_clouds_123880_.jpg"},
  {"id":"level-gallery-438","name":"Neon Discord Logo Purple","cat":"discord","url":"https://cdn.sanity.io/images/81lephum/production/40e078301d767d0c0fdd566080ae9a257dc97813-1536x1024.jpg"},
  {"id":"level-gallery-439","name":"Discord Neon Emblem Wallpaper","cat":"discord","url":"https://img.winfuture.de/teaser/1920/48321.jpg"},
  {"id":"level-gallery-440","name":"Blue Purple Orange Gradient Wallpaper","cat":"gradients","url":"https://marketplace.canva.com/EAHHah0nCZA/1/0/1600w/canva-blue-purple-and-orange-gradient-abstract-desktop-wallpaper-P4oGf7OL2kM.jpg"},
  {"id":"level-gallery-441","name":"Purple Blue Gradient Waves","cat":"gradients","url":"https://cdn.wallpapersafari.com/54/77/qbRjeD.jpg"},
  {"id":"level-gallery-442","name":"Dark Purple Abstract Waves","cat":"gradients","url":"https://cdn.wallpapersafari.com/52/23/CHtWO3.jpg"},
  {"id":"level-gallery-443","name":"Fall Guys Party Royale Banner","cat":"games","url":"https://cdn1.epicgames.com/offer/50118b7f954e450f8823df1614b24e80/EGS_FallGuys_Mediatonic_S1_2560x1440-5bd68fb5fcb955110c87388f072b2fbf"},
  {"id":"level-gallery-444","name":"Roblox Colorful World","cat":"games","url":"https://cdn.wallpapersafari.com/80/64/L75odwl.jpg"},
  {"id":"level-gallery-445","name":"Pokemon Scarlet Violet Game Covers","cat":"games","url":"https://thetoyinsider.com/wp-content/uploads/2023/03/NINTENDO_POKEMON-SCARLET-AND-POKEMON-VIOLET_TIHGG_2022-jpg.webp"},
  {"id":"level-gallery-446","name":"Minecraft Hero Landscape","cat":"games","url":"https://cdn.mos.cms.futurecdn.net/RhxYP5VZuYbpXFdKJSj3Sn-2048-80.jpg"},
  {"id":"level-gallery-447","name":"DreamWorks Animation Movie Poster Collage","cat":"movies","url":"https://cs12.pikabu.ru/post_img/big/2021/10/26/7/1635246163182673838.jpg"},
  {"id":"level-gallery-448","name":"Studio Ghibli Film Poster Collection","cat":"movies","url":"https://cdn.wannart.com/production/content/studio-ghiblide-neler-oluyor-ngCM6.jpg"},
  {"id":"level-gallery-449","name":"Disney Animated Classics Collage","cat":"movies","url":"https://hips.hearstapps.com/hmg-prod.s3.amazonaws.com/images/peliculas-animadas-disney-fotogramas-1638731109.jpg?crop=1.00xw%3A1.00xh%3B0"},
  {"id":"level-gallery-450","name":"Pixar Classics Poster Collage","cat":"movies","url":"https://wp-uploads.qualbert.com/2023/06/Pixar-animation-1024x749.jpg"},
  {"id":"level-gallery-451","name":"DreamWorks Animation Heroes","cat":"movies","url":"https://genk.mediacdn.vn/2018/8/8/photo-4-1533711397585242822234.jpg"},
  {"id":"level-gallery-452","name":"Spring Cherry Blossom Meadow","cat":"seasons","url":"https://images.squarespace-cdn.com/content/v1/56a6be609cadb6c68f60860c/1520080905424-T4FBVYAZH83H8R646AHX/image-asset.jpeg?format=2500w"},
  {"id":"level-gallery-453","name":"Autumn Forest Path","cat":"seasons","url":"https://img.pikbest.com/backgrounds/20241203/autumn-forest-path-covered-in-vibrant-orange-and-yellow-leaves-background_11162244.jpg%21w700wp"},
  {"id":"level-gallery-454","name":"Winter Lake Reflection","cat":"seasons","url":"https://wallpapers.com/images/hd/white-snow-background-p6znoy50qb9a0a8i.jpg"},
  {"id":"level-gallery-455","name":"Misty Mountain Lake","cat":"landscapes","url":"https://images.unsplash.com/photo-1760637898521-71e6521107b4?fm=jpg&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&ixlib=rb-4.1.0&q=60&w=3000"},
  {"id":"level-gallery-456","name":"Discord Abstract Purple Blue Logo","cat":"discord","url":"https://files.bo3.gg/uploads/image/112167/image/webp-f3855fe1893f2df23b6e999143098b62.webp"},
  {"id":"level-gallery-457","name":"Vibrant Blue Pink Gradient","cat":"gradients","url":"https://wallpapercave.com/wp/wp6253802.jpg"},
  {"id":"level-gallery-458","name":"Pink Blue 4K Gradient","cat":"gradients","url":"https://images.wallpapersden.com/image/download/pink-blue-gradient_bW1sbmuUmZqaraWkpJRobWllrWdma2U.jpg"},
  {"id":"level-gallery-459","name":"Minecraft Burberry Flower Field","cat":"games","url":"https://www.minecraft.net/content/dam/minecraftnet/games/minecraft/screenshots/MC-Downloadables_Media-Block-Image_Burberry_1110x624.png?v=1731364241521"},
  {"id":"level-gallery-460","name":"Oh and Tip Movie Scene","cat":"movies","url":"https://d2ycltig8jwwee.cloudfront.net/reviews/1471/fullwidth.90cd3173.jpg"},
  {"id":"level-gallery-461","name":"The Croods Family Scene","cat":"movies","url":"https://www.washingtonpost.com/resizer/zFjL8nISVMrij0pMOh2ooCsEebo%3D/arc-anglerfish-washpost-prod-washpost/public/DMZYHATRUUI6HE4JBHXZSRAGLY"},
  {"id":"level-gallery-462","name":"Madagascar Main Characters","cat":"movies","url":"https://globaluserfiles.com/media/4130_39da5e1f6b9e274db6fa185de5617b0fdcdcf43d.jpeg/v1/w_0%2Ch_0/2691-.jpeg"},
  {"id":"level-gallery-463","name":"Mr Peabody and Sherman","cat":"movies","url":"https://sfcrowsnest.info/wp-content/uploads/2014/03/mr-peabody-and-sherman-movie-review.jpg"},
  {"id":"level-gallery-464","name":"The Boss Baby Family","cat":"movies","url":"https://www.intofilm.org/intofilm-production/3856/scaledcropped/970x546/resources/3856/the-boss-baby-ep-dreamworks.jpg"},
  {"id":"level-gallery-465","name":"Abominable Friendship Scene","cat":"movies","url":"https://cdni.fancaps.net/file/fancaps-movieimages/3882298.jpg"},
  {"id":"level-gallery-466","name":"Shrek Smiling Scene","cat":"movies","url":"https://fr.web.img5.acsta.net/img/a4/c0/a4c03c80c8f90e35139c0351af04a628.jpg"},
  {"id":"level-gallery-467","name":"Trolls World Tour Scene","cat":"movies","url":"https://cdn.i-scmp.com/sites/default/files/styles/1200x800/public/d8/images/methode/2020/04/06/cef69cb6-77ba-11ea-9479-e3cad17ef2b4_image_hires_131338.jpg?itok=qfBVgLU7&v=1586150030"},
  {"id":"level-gallery-468","name":"Studio Ghibli Movie Poster Grid","cat":"movies","url":"https://cdn-jpr.jawapos.com/images/43/2025/04/24/7-Anime-Terbaik-Studio-Ghibli-yang-Bisa-Ditonton-Sambil-Ngabuburit-2225243837-3082973805.jpg"},
  {"id":"level-gallery-469","name":"Disney Animated Film Showcase","cat":"movies","url":"https://serieously.ouest-france.fr/app/uploads/2024/12/raiponce-encanto-et-vaiana.jpg"},
  {"id":"level-gallery-470","name":"Winter Serenity Alpine Lake","cat":"landscapes","url":"https://images.unsplash.com/photo-1736018546394-8787cf3ffd28?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-471","name":"Animal Crossing Island Life","cat":"games","url":"https://shapes.inc/_next/image?q=75&url=https%3A%2F%2Fsxhodsrixg8meuri.public.blob.vercel-storage.com%2Ffandom-lore%2Fcharacters%2Fanimal-crossing-new-horizons%2Ffandom-hero-360d30fc6860.png&w=1920"},
  {"id":"level-gallery-472","name":"The Sims 4 Character Art","cat":"games","url":"https://zastavki.gas-kvas.com/uploads/posts/2024-05/zastavki-gas-kvas-com-gkh5-p-zastavki-sims-28.jpg"},
  {"id":"level-gallery-473","name":"Minecraft Hillside World","cat":"games","url":"https://cdn.kibrispdr.org/data/763/pack-png-minecraft-15.jpg"},
  {"id":"level-gallery-474","name":"Mario Kart World Key Art","cat":"games","url":"https://mario.wiki.gallery/images/0/0b/MKWorld_portrait_key_artwork.png"},
  {"id":"level-gallery-475","name":"Summer Tropical Island","cat":"seasons","url":"https://s2.best-wallpaper.net/wallpaper/2560x1600/2206/Beautiful-tropical-scenery-palm-trees-beach-sea-island_2560x1600.jpg"},
  {"id":"level-gallery-476","name":"Autumn Alpine Reflection","cat":"seasons","url":"https://pixnio.com/free-images/2026/07/22/2026-07-22-13-47-48-1536x861.jpg"},
  {"id":"level-gallery-477","name":"Winter Mountain Lake","cat":"seasons","url":"https://wallpapers.com/images/hd/winter-hd-desktop-mn37wz3qcr2jg28i.jpg"},
  {"id":"level-gallery-478","name":"Spring Blossoms by the River","cat":"seasons","url":"https://res.klook.com/image/upload/c_crop%2Ch_1567%2Cw_2507%2Cx_0%2Cy_83%2Cz_0.3/w_1265%2Ch_791%2Cc_fill%2Cq_85/w_80%2Cx_15%2Cy_15%2Cg_south_west%2Cl_Klook_water_br_trans_yhcmh3/activities/n75nl4hux3ow5rpqiicq.jpg"},
  {"id":"level-gallery-479","name":"Spring Blossom Alley","cat":"seasons","url":"https://avatars.mds.yandex.net/get-marketpic/5984934/picfa0f9486fa98655ef05ae32a0c66563a/orig"},
  {"id":"level-gallery-480","name":"Spring Wildflower Meadow","cat":"seasons","url":"https://ak-d.tripcdn.com/images/100b0s000000ibeu06CB8.jpg"},
  {"id":"level-gallery-481","name":"Discord Futuristic Neon Logo","cat":"discord","url":"https://media.reclaimthenet.org/2026/02/LsjOB8qBoYJH-scaled.jpg"},
  {"id":"level-gallery-482","name":"Discord Neon Icon","cat":"discord","url":"https://i.pinimg.com/originals/45/fc/04/45fc047a4d037ea0e090b341a46ff4e9.jpg"},
  {"id":"level-gallery-483","name":"Discord Retro Grid Background","cat":"discord","url":"https://wallpapers.com/images/hd/discord-background-5r1rk16wvlz7f4fy.jpg"},
  {"id":"level-gallery-484","name":"Blue Abstract Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1557682250-33bd709cbe85?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-485","name":"Blue Purple Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1557683316-973673baf926?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-486","name":"Pink Purple Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1557682224-5b8590cd9ec5?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-487","name":"Soft Abstract Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1557682260-96773eb01377?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-488","name":"Rainbow Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-489","name":"White Lines Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-490","name":"Liquid Abstract Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1618005198919-d3d4b5a92ead?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-491","name":"Vibrant Gradient Waves","cat":"gradients","url":"https://images.unsplash.com/photo-1635776062127-d379bfcba9f8?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-492","name":"Orange Purple Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1550684376-efcbd6e3f031?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-493","name":"Abstract Fluid Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-494","name":"Layered Gradient Forms","cat":"gradients","url":"https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-495","name":"Soft Color Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1604076913837-52ab5629fba9?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-496","name":"Gradient Abstract Waves","cat":"gradients","url":"https://images.unsplash.com/photo-1553356084-58ef4a67b2a7?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-497","name":"Pastel Gradient Blend","cat":"gradients","url":"https://images.unsplash.com/photo-1579546929662-711aa81148cf?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-498","name":"Blue Pink Orange Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1667209670827-53739c7a63a5?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-499","name":"Teal Purple Gradient Waves","cat":"gradients","url":"https://images.pling.com/img/00/00/49/90/47/2078392/gradient-wallpaper-without-logo.png"},
  {"id":"level-gallery-500","name":"Infosys Teal Purple Abstract Waves","cat":"gradients","url":"https://www.infosys.com/content/dam/infosys-web/en/global-resource/25/enhancing-payer-customer-service-ai.jpg"},
  {"id":"level-gallery-501","name":"Gaming Community Setup","cat":"games","url":"https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-502","name":"Spring Blossom Garden","cat":"seasons","url":"https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-503","name":"Spring Cherry Blossoms","cat":"seasons","url":"https://images.unsplash.com/photo-1522383225653-ed111181a951?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-504","name":"Summer Green Meadow","cat":"seasons","url":"https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-505","name":"Summer Sunlit Field","cat":"seasons","url":"https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-506","name":"Autumn Forest Colors","cat":"seasons","url":"https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-507","name":"Autumn Golden Trees","cat":"seasons","url":"https://images.unsplash.com/photo-1508780709619-79562169bc64?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-508","name":"Winter Snowy Pines","cat":"seasons","url":"https://images.unsplash.com/photo-1418985991508-e47386d96a71?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-509","name":"Winter Mountain Snow","cat":"seasons","url":"https://images.unsplash.com/photo-1457269449834-928af64c684d?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-510","name":"Misty Spring Forest","cat":"seasons","url":"https://images.unsplash.com/photo-1497250681960-ef046c08a56e?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-511","name":"Rainy Season Forest","cat":"seasons","url":"https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-512","name":"Golden Autumn Park","cat":"seasons","url":"https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-513","name":"Snowy Winter Woods","cat":"seasons","url":"https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-514","name":"Seasonal Countryside","cat":"seasons","url":"https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-515","name":"Blue Violet Gradient Flow","cat":"gradients","url":"https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-516","name":"Pastel Pink Blue Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1557683311-eac922347aa1?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-517","name":"Neon Purple Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1557683316-973673baf926?auto=format&fit=crop&w=1800&q=80"},
  {"id":"level-gallery-518","name":"Smooth Color Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1557682257-2f9c37a3a5a3?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-519","name":"Blue Purple Gradient Texture","cat":"gradients","url":"https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-520","name":"Soft Orange Pink Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1614850523459-c2f4c699c52e?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-521","name":"Abstract Color Blend","cat":"gradients","url":"https://images.unsplash.com/photo-1557682268-e3955ed5d83f?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-522","name":"Dark Blue Gradient","cat":"gradients","url":"https://images.unsplash.com/photo-1557682224-5b8590cd9ec5?auto=format&fit=crop&w=1800&q=80"},
  {"id":"level-gallery-523","name":"Vibrant Gradient Background","cat":"gradients","url":"https://images.unsplash.com/photo-1618556450994-a6a128ef0d9d?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-524","name":"Discord Brand Cube","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/69ccebc5960c648209bd9366_Cube.webp"},
  {"id":"level-gallery-525","name":"Discord Brand Pan Artwork","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/6762796a815dfc2c95f29d22_Pan.png"},
  {"id":"level-gallery-526","name":"Discord Wumpus Pose","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/67090b78328ad893ef6f1280_Wumpus_Pose_04%202.webp"},
  {"id":"level-gallery-527","name":"Discord Wumpus Character","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/67090b7a148a04dac02d4aa3_wumpus-pose.webp"},
  {"id":"level-gallery-528","name":"Discord Brand Background","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/66ea8c7ed0d1a3eeedde846b_Background-brand%20%281%29.webp"},
  {"id":"level-gallery-529","name":"Discord Logo Color","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/66e3d718355f9c89eb0fd350_Logo.svg"},
  {"id":"level-gallery-530","name":"Discord Logo Monochrome","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/66e3d741b8346ed0ecebb501_Logo.svg"},
  {"id":"level-gallery-531","name":"Discord Logo White","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/66e3d74e9607e61eeec9c91b_Logo.svg"},
  {"id":"level-gallery-532","name":"Discord Symbol Color","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/66e3d7f4ef6498ac018f2c55_Symbol.svg"},
  {"id":"level-gallery-533","name":"Discord Symbol Black","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/66e3d8014ea898f3a4b2156c_Symbol.svg"},
  {"id":"level-gallery-534","name":"Discord Symbol White","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/66e3d80db9971f10a9757c99_Symbol.svg"},
  {"id":"level-gallery-535","name":"Discord Logo Lockup","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/6762811c5036d0e1a924c424_Logo.svg"},
  {"id":"level-gallery-536","name":"Discord Clyde Mark","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/6762812affa5eaf1bedc0c42_Symbol.svg"},
  {"id":"level-gallery-537","name":"Discord Objects Newspaper","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/6a1fdab6dacb93b00f5ec24d_Discord_Objects_Newspaper.webp"},
  {"id":"level-gallery-538","name":"Discord Egg Artwork","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/678a4dee303240abdd278abf_Egg.webp"},
  {"id":"level-gallery-539","name":"Discord Community Art Set","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/678a4e92695af76b1f7487a3_Set%201%2015.webp"},
  {"id":"level-gallery-540","name":"Discord Nelly Character","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/678a4b31695af76b1f713594_Discord_Nelly_Pose2_Flying%201.webp"},
  {"id":"level-gallery-541","name":"Discord Clyde Cube","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/678a4c12dbf6be5d792aa920_Clyde%20Cube.webp"},
  {"id":"level-gallery-542","name":"Discord Clyde Artwork","cat":"discord","url":"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/678a4aae3ee9f2e87506de82_Clyde%20%281%29.webp"},
  {"id":"level-gallery-543","name":"Discord Gaming Chat Setup","cat":"discord","url":"https://images.unsplash.com/photo-1614294149010-950b698f72c0?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-544","name":"Discord Streaming Station","cat":"discord","url":"https://images.unsplash.com/photo-1593305841991-05c297ba4575?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-545","name":"Discord RGB Community Setup","cat":"discord","url":"https://images.unsplash.com/photo-1598550476439-6847785fcea6?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-546","name":"Discord Headset Desk","cat":"discord","url":"https://images.unsplash.com/photo-1599669454699-248893623440?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-547","name":"Discord Gaming Room","cat":"discord","url":"https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-548","name":"Discord Desktop Workspace","cat":"discord","url":"https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-549","name":"Discord PC Setup","cat":"discord","url":"https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=2400&q=85"},
  {"id":"level-gallery-550","name":"Discord Online Community","cat":"discord","url":"https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=2400&q=85"}
];function levelColors(t){const item=LEVEL_GALLERY.find(x=>x.id===t);return item?.colors||["#182d5c","#7353bd"];}
function renderLevelGallery(){
 const host=$("level-image-gallery");if(!host)return;
 renderGalleryLauncher(host,"level-background-image",updateLevelPreview,(item,url)=>{selectedLevelTemplate=item?.id||selectedLevelTemplate;},true);
}

function updateLevelPreview(){
 const t=selectedLevelTemplate||"aurora",g=levelColors(t),card=$("rank-card-live");if(!card)return;
 const bg=$("level-background-image")?.value.trim()||"",image=$("rank-card-bg");
 if(image){image.onerror=()=>{image.style.display="none";};image.onload=()=>{image.style.display="block";};if(bg){if(image.src!==bg){image.style.display="block";image.src=bg;}}else{image.removeAttribute("src");image.style.display="none";}}
 const layout=document.querySelector("[data-layout].selected")?.dataset.layout||"classic";
 card.dataset.layout=layout;
 card.style.background="linear-gradient(120deg,"+g[0]+","+g[1]+")";
 card.style.color=$("level-text-color")?.value||"#fff";card.style.fontFamily=$("level-font")?.value||"Arial";const avatarSize=Number($("level-avatar-size")?.value)||350,textScale=(Number($("level-text-size")?.value)||100)/100,avatar=card.querySelector(".rank-avatar"),user=card.querySelector(".rank-user");if(avatar){const pct=Math.max(6,Math.min(38,avatarSize/1920*100));avatar.style.width=pct+"%";avatar.style.height="auto";avatar.style.aspectRatio="1";}if(user){user.querySelector("b")?.style.setProperty("font-size",(22*textScale)+"px");user.querySelectorAll("small").forEach(el=>el.style.fontSize=(13*textScale)+"px");}const rankText=card.querySelector(":scope > strong");if(rankText)rankText.style.fontSize=(22*textScale)+"px";
 const track=card.querySelector(".rank-xp-track"),fill=card.querySelector(".rank-xp-track span"),rank=card.querySelector(":scope > strong");
 if(track)track.style.background=$("level-xp-bg-color")?.value||"#29334a";
 if(fill)fill.style.background=$("level-xp-color")?.value||"#7c8cff";
 if(rank)rank.style.color=$("level-rank-color")?.value||"#fff";
}

function renderLevelRewards(){const host=$("level-role-list");if(!host)return;host.innerHTML=levelRewardRows.length?levelRewardRows.map((r,n)=>{const role=levelRoleCatalog.find(x=>String(x.id)===r.roleId);return '<div class="level-role-item"><span><b>'+escapeHtml(role?.name||"Unknown role")+'</b><small>Unlocks at Level '+r.level+'</small></span><button type="button" data-remove-level-role="'+n+'">×</button></div>';}).join(""):'<p class="preview-note">No level rewards added.</p>';host.querySelectorAll("[data-remove-level-role]").forEach(x=>x.addEventListener("click",()=>{levelRewardRows.splice(Number(x.dataset.removeLevelRole),1);renderLevelRewards();}));}
function setMulti(id,values=[]){const el=$(id);if(!el)return;const set=new Set((values||[]).map(String));[...el.options].forEach(o=>o.selected=set.has(o.value));}
function fillLeveling(s={}){const x=s.leveling||{};$("leveling-enabled").checked=!!x.enabled;$("level-message").value=x.message||"🎉 Congratulations {user}! You reached **Level {level}**!";$("level-xp-rate").value=x.xpRate||1;$("level-xp-rate-value").textContent="×"+Number($("level-xp-rate").value).toFixed(2);$("level-cooldown").value=x.cooldown||60;$("level-stack-roles").checked=x.stackRoles!==false;$("level-remove-down").checked=!!x.removeRolesOnLevelDown;$("level-voice-xp").checked=!!x.voiceXp;$("level-reset-leave").checked=x.resetOnLeave!==false;$("level-text-color").value=x.textColor||"#ffffff";$("level-rank-color").value=x.rankColor||"#ffffff";$("level-xp-color").value=x.xpColor||"#7c8cff";$("level-xp-bg-color").value=x.xpBgColor||"#29334a";$("level-bg-color").value=x.bgColor||"#182238";$("level-font").value=x.font||"Arial";$("level-avatar-size").value=x.avatarSize??350;$("level-avatar-size-value").textContent=Number($("level-avatar-size").value)+" px";$("level-text-size").value=Math.round((x.textSize??1)*100);$("level-text-size-value").textContent=$("level-text-size").value+"%";$("level-background-image").value=x.backgroundImage||"";$("level-overlay").value=x.overlay||"none";$("level-opacity").value=x.overlayOpacity??35;$("level-opacity-value").textContent=$("level-opacity").value+"%";levelRewardRows=Array.isArray(x.roleRewards)?x.roleRewards.filter(r=>r&&typeof r==="object"&&r.roleId!=null).map(r=>({roleId:String(r.roleId),level:Number(r.level)})):[];selectedLevelTemplate=x.template||"aurora";const selectedItem=LEVEL_GALLERY.find(z=>z.id===selectedLevelTemplate);document.querySelectorAll("[data-gallery-cat]").forEach(z=>z.classList.toggle("selected",z.dataset.galleryCat===(selectedItem?.cat||"gradients")));renderLevelGallery();document.querySelectorAll("[data-layout]").forEach(z=>z.classList.toggle("selected",z.dataset.layout===(x.layout||"classic")));setMulti("level-xp-include-channels",x.includeChannels);setMulti("level-xp-exclude-channels",x.excludeChannels);setMulti("level-xp-exclude-roles",x.excludeRoles);renderLevelRewards();updateLevelPreview();}
function readMulti(id){return [...($(id)?.selectedOptions||[])].map(o=>o.value);}
function readLeveling(){return {enabled:$("leveling-enabled").checked,template:selectedLevelTemplate||"aurora",layout:document.querySelector("[data-layout].selected")?.dataset.layout||"classic",textColor:$("level-text-color").value,rankColor:$("level-rank-color").value,xpColor:$("level-xp-color").value,xpBgColor:$("level-xp-bg-color").value,bgColor:$("level-bg-color").value,font:$("level-font").value,avatarSize:Number($("level-avatar-size").value)||350,textSize:(Number($("level-text-size").value)||100)/100,backgroundImage:$("level-background-image").value.trim(),overlay:$("level-overlay").value,overlayOpacity:Number($("level-opacity").value),message:$("level-message").value,channelId:$("level-channel").value,xpRate:Number($("level-xp-rate").value)||1,cooldown:Number($("level-cooldown").value)||60,roleRewards:levelRewardRows,stackRoles:$("level-stack-roles").checked,removeRolesOnLevelDown:$("level-remove-down").checked,voiceXp:$("level-voice-xp").checked,resetOnLeave:$("level-reset-leave").checked,includeChannels:readMulti("level-xp-include-channels"),excludeChannels:readMulti("level-xp-exclude-channels"),excludeRoles:readMulti("level-xp-exclude-roles")};}
document.querySelectorAll("[data-ltab]").forEach(x=>x.addEventListener("click",()=>{document.querySelectorAll("[data-ltab]").forEach(y=>y.classList.toggle("active",x===y));document.querySelectorAll("[data-lpanel]").forEach(y=>y.classList.toggle("hidden",y.dataset.lpanel!==x.dataset.ltab));}));

document.querySelectorAll("[data-layout]").forEach(x=>x.addEventListener("click",()=>{document.querySelectorAll("[data-layout]").forEach(y=>y.classList.toggle("selected",x===y));updateLevelPreview();}));
document.querySelectorAll("[data-gallery-cat]").forEach(x=>x.addEventListener("click",()=>{document.querySelectorAll("[data-gallery-cat]").forEach(y=>y.classList.toggle("selected",x===y));renderLevelGallery();}));
["level-text-color","level-rank-color","level-xp-color","level-xp-bg-color","level-bg-color","level-font","level-background-image","level-overlay","level-avatar-size","level-text-size"].forEach(x=>$(x)?.addEventListener("input",()=>{if(x==="level-avatar-size")$("level-avatar-size-value").textContent=$(x).value+" px";if(x==="level-text-size")$("level-text-size-value").textContent=$(x).value+"%";updateLevelPreview();}));
$("level-opacity")?.addEventListener("input",()=>{$("level-opacity-value").textContent=$("level-opacity").value+"%";updateLevelPreview();});
$("level-xp-rate")?.addEventListener("input",()=>$("level-xp-rate-value").textContent="×"+Number($("level-xp-rate").value).toFixed(2));
$("add-level-role")?.addEventListener("click",()=>{const roleId=$("level-role-select").value,level=Number($("level-role-number").value);if(!roleId||!Number.isInteger(level)||level<1)return alert("Choose a role and valid level.");if(levelRewardRows.length>=10)return alert("You can add up to 10 level rewards.");if(levelRewardRows.some(x=>x.roleId===roleId))return alert("This role is already assigned.");levelRewardRows.push({roleId,level});renderLevelRewards();});
$("save-leveling")?.addEventListener("click",async()=>{if(!selectedGuild)return;const s=$("leveling-status");s.textContent="Saving…";try{await api("/api/guilds/"+selectedGuild.id+"/settings",{method:"PUT",body:JSON.stringify({leveling:readLeveling()})});s.textContent="Leveling settings saved.";}catch(e){s.textContent=e.message;}});
$("test-leveling")?.addEventListener("click",async()=>{if(!selectedGuild)return;const s=$("leveling-status");const leveling=readLeveling();s.textContent="Sending Level Up test…";try{await api("/api/guilds/"+selectedGuild.id+"/settings",{method:"PUT",body:JSON.stringify({leveling})});await api("/api/guilds/"+selectedGuild.id+"/test-level-card",{method:"POST",body:JSON.stringify({leveling})});s.textContent="Level Up test sent.";}catch(e){s.textContent=e.message;}});
$("reset-leveling")?.addEventListener("click",()=>{if(!confirm("Reset Leveling settings to defaults?"))return;fillLeveling({leveling:{}});});

const LOG_GROUPS=[{id:"server",name:"Server",events:[["serverUpdate","Server settings updated"]]},{id:"roles",name:"Roles",events:[["roleCreate","Role created"],["roleDelete","Role deleted"],["roleUpdate","Role updated"],["memberRoleUpdate","Member roles changed"]]},{id:"channels",name:"Channels",events:[["channelCreate","Channel created"],["channelDelete","Channel deleted"],["channelUpdate","Channel updated"]]},{id:"voice",name:"Voice & Voice Channels",events:[["voiceJoin","Joined voice channel"],["voiceLeave","Left voice channel"],["voiceMove","Moved voice channel"],["voiceMute","Server mute / unmute"],["voiceDeafen","Server deafen / undeafen"],["voiceSelfMute","Self mic mute / unmute"],["voiceSelfDeafen","Self deafen / undeafen"],["voiceVideo","Camera on / off"],["voiceStream","Screen share start / stop"]]},{id:"moderation",name:"Moderation",events:[["memberKick","Member kicked"],["memberBan","Member banned"],["memberUnban","Member unbanned"],["memberTimeout","Member timeout"]]},{id:"members",name:"Members",events:[["memberJoin","Member joined"],["memberLeave","Member left"],["memberUpdate","Member updated"],["memberNickname","Nickname changed"],["memberAvatar","Server avatar changed"],["memberBoost","Started boosting"],["memberUnboost","Boost ended"]]},{id:"messages",name:"Messages",events:[["messageDelete","Message deleted"],["messageUpdate","Message edited"],["messageBulkDelete","Bulk messages deleted"],["messagePin","Message pins updated"]]}];let logEventChannels={},logModalTarget=null,logEventState={},logEventMessages={},logMessageTarget=null;
function logOpts(sel=""){return [...($("logs-channel")?.options||[])].filter(o=>o.value).map(o=>'<option value="'+escapeHtml(o.value)+'" '+(o.value===sel?'selected':'')+'>'+escapeHtml(o.textContent)+'</option>').join("");}
function renderLogsTypes(){const prior=readLogEvents(),host=$("logs-category-list"),q=($("logs-search")?.value||"").toLowerCase();if(!host)return;host.innerHTML=LOG_GROUPS.map(g=>{const ev=g.events.filter(([k,n])=>(g.name+" "+k+" "+n).toLowerCase().includes(q));if(!ev.length)return "";return '<section class="logs-category"><header class="logs-category-head"><div><b>'+g.name+'</b><small>'+g.events.length+' event types</small></div><button class="logs-category-channel" data-log-group="'+g.id+'">Set category channel</button><label class="switch"><input type="checkbox" data-log-category="'+g.id+'" checked><span></span></label></header>'+ev.map(([k,n])=>'<div class="logs-event-row"><label class="check-row"><input type="checkbox" data-log-event="'+k+'" '+(prior[k]?'checked':'')+'><span>'+n+'</span></label><button class="logs-event-message" data-log-event-message="'+k+'">Edit message</button><button class="logs-event-channel" data-log-event-channel="'+k+'">Set channel</button><small data-log-assigned="'+k+'">Default channel</small></div>').join("")+'</section>';}).join("")||'<p class="muted">No matching log types.</p>';host.querySelectorAll("[data-log-event]").forEach(x=>x.addEventListener("change",()=>{logEventState[x.dataset.logEvent]=x.checked;updateLogGroups();}));host.querySelectorAll("[data-log-category]").forEach(x=>x.addEventListener("change",()=>{const g=LOG_GROUPS.find(y=>y.id===x.dataset.logCategory);g?.events.forEach(([k])=>{logEventState[k]=x.checked;const el=host.querySelector('[data-log-event="'+k+'"]');if(el)el.checked=x.checked;});updateLogGroups();}));host.querySelectorAll("[data-log-event-channel]").forEach(x=>x.addEventListener("click",()=>openLogChannel("event",x.dataset.logEventChannel)));host.querySelectorAll("[data-log-event-message]").forEach(x=>x.addEventListener("click",()=>openLogMessage(x.dataset.logEventMessage)));host.querySelectorAll("[data-log-group]").forEach(x=>x.addEventListener("click",()=>openLogChannel("group",x.dataset.logGroup)));updateLogGroups();updateLogAssigned();}
function updateLogGroups(){LOG_GROUPS.forEach(g=>{const t=document.querySelector('[data-log-category="'+g.id+'"]');if(t)t.checked=g.events.every(([k])=>logEventState[k]!==false);});}
function updateLogAssigned(){document.querySelectorAll("[data-log-assigned]").forEach(x=>{const id=logEventChannels[x.dataset.logAssigned],o=[...($("logs-channel")?.options||[])].find(z=>z.value===id);x.textContent=o?o.textContent:"Default channel";});}
function openLogChannel(type,id){logModalTarget={type,id};const select=$("logs-modal-select");select.innerHTML='<option value="">Use default channel</option>'+logOpts(type==="event"?logEventChannels[id]:"");if(type==="group"){const g=LOG_GROUPS.find(x=>x.id===id),v=g?.events.map(([k])=>logEventChannels[k]).find(Boolean);if(v)select.value=v;}$("logs-modal-title").textContent=type==="event"?"Set channel for event":"Set channel for "+(LOG_GROUPS.find(x=>x.id===id)?.name||"category");$("logs-channel-modal").classList.remove("hidden");}
function closeLogsModal(){$("logs-channel-modal")?.classList.add("hidden");logModalTarget=null;}
function openLogMessage(id){logMessageTarget=id;$("logs-message-title").textContent="Edit message · "+(LOG_GROUPS.flatMap(g=>g.events).find(([k])=>k===id)?.[1]||id);$("logs-message-template").value=logEventMessages[id]||"";$("logs-message-modal").classList.remove("hidden");}
function closeLogMessage(){$("logs-message-modal")?.classList.add("hidden");logMessageTarget=null;}
function fillLogs(s={}){$("logs-enabled").checked=!!s.logsEnabled;logEventChannels={...(s.logsEventChannels||{})};logEventState={...(s.logsEvents||{})};logEventMessages={...(s.logsEventMessages||{})};renderLogsTypes();const color=/^#[0-9a-f]{6}$/i.test(s.logsEmbedColor||"")?s.logsEmbedColor:"#5865f2";$("logs-embed-color").value=color;updateLogsPreview();updateLogAssigned();}
function readLogEvents(){const out={};LOG_GROUPS.flatMap(g=>g.events).forEach(([k])=>out[k]=logEventState[k]!==false);return out;}
function updateLogsPreview(){const color=$("logs-embed-color")?.value||"#5865f2";if($("logs-preview-embed"))$("logs-preview-embed").style.borderLeftColor=color;if($("logs-embed-color-value"))$("logs-embed-color-value").textContent=color.toUpperCase();const avatar=$("logs-preview-avatar");if(avatar){avatar.innerHTML="";const img=document.createElement("img");img.src=welcomePreviewAvatarUrl;img.alt="Your Discord avatar";img.referrerPolicy="no-referrer";avatar.appendChild(img);}const author=$("logs-preview-author");if(author)author.innerHTML=escapeHtml(welcomePreviewUsername)+" <span>YOU</span>";}
function readLogPayload(){return {logsEnabled:$("logs-enabled").checked,logsChannelId:$("logs-channel").value,logsEvents:readLogEvents(),logsEventChannels:{...logEventChannels},logsEventMessages:{...logEventMessages},logsEmbedColor:$("logs-embed-color").value};}
function saveLogs(statusId){if(!selectedGuild)return;const status=$(statusId);status.textContent="Saving…";api('/api/guilds/'+selectedGuild.id+'/settings',{method:"PUT",body:JSON.stringify(readLogPayload())}).then(()=>status.textContent="Logging settings saved.").catch(e=>status.textContent=e.message);}
document.querySelectorAll("[data-logs-tab]").forEach(x=>x.addEventListener("click",()=>{document.querySelectorAll("[data-logs-tab]").forEach(y=>y.classList.toggle("active",y===x));document.querySelectorAll("[data-logs-panel]").forEach(y=>y.classList.toggle("hidden",y.dataset.logsPanel!==x.dataset.logsTab));}));
$("logs-search")?.addEventListener("input",renderLogsTypes);$("logs-set-all")?.addEventListener("click",()=>{const v=$("logs-bulk-channel").value;if(!v)return alert("Choose a channel first.");LOG_GROUPS.flatMap(g=>g.events).forEach(([k])=>logEventChannels[k]=v);updateLogAssigned();});$("logs-remove-all")?.addEventListener("click",()=>{logEventChannels={};updateLogAssigned();});
$("logs-modal-apply")?.addEventListener("click",()=>{if(!logModalTarget)return;const v=$("logs-modal-select").value,keys=logModalTarget.type==="event"?[logModalTarget.id]:(LOG_GROUPS.find(g=>g.id===logModalTarget.id)?.events||[]).map(([k])=>k);keys.forEach(k=>{if(v)logEventChannels[k]=v;else delete logEventChannels[k];});closeLogsModal();updateLogAssigned();});$("logs-modal-close")?.addEventListener("click",closeLogsModal);$("logs-modal-cancel")?.addEventListener("click",closeLogsModal);$("logs-message-close")?.addEventListener("click",closeLogMessage);$("logs-message-cancel")?.addEventListener("click",closeLogMessage);$("logs-message-apply")?.addEventListener("click",()=>{if(!logMessageTarget)return;const value=$("logs-message-template").value.trim();if(value)logEventMessages[logMessageTarget]=value;else delete logEventMessages[logMessageTarget];closeLogMessage();});$("logs-embed-color")?.addEventListener("input",updateLogsPreview);$("save-logs")?.addEventListener("click",()=>saveLogs("logs-status"));$("save-logs-settings")?.addEventListener("click",()=>saveLogs("logs-settings-status"));
function renderScopedVariables(hostId,searchId,fieldId,onUpdate){
 const host=$(hostId);if(!host)return;const q=($(searchId)?.value||"").toLowerCase();
 host.innerHTML=WELCOME_VARIABLES.filter(([v,d])=>(v+" "+d).toLowerCase().includes(q)).map(([v,d])=>'<button type="button" class="welcome-variable" data-var="'+v.replace(/"/g,"&quot;")+'"><code>'+v+'</code><small>'+d+'</small></button>').join("");
 host.querySelectorAll("[data-var]").forEach(btn=>btn.addEventListener("click",()=>{const field=$(fieldId),value=btn.dataset.var,start=field.selectionStart??field.value.length,end=field.selectionEnd??field.value.length;field.value=field.value.slice(0,start)+value+field.value.slice(end);field.focus();field.setSelectionRange(start+value.length,start+value.length);onUpdate();}));
}

for(const id of ["goodbye-message","goodbye-image","goodbye-thumbnail","goodbye-footer"])$(id)?.addEventListener("input",updateGoodbyePreview);
 $("goodbye-embed")?.addEventListener("change",updateGoodbyePreview);
for(const id of ["dm-welcome-message","dm-welcome-title","dm-welcome-image","dm-welcome-thumbnail","dm-welcome-footer"])$(id)?.addEventListener("input",updateDMPreview);
$("dm-welcome-embed")?.addEventListener("change",updateDMPreview);
$("dm-welcome-variable-search")?.addEventListener("input",()=>renderScopedVariables("dm-welcome-variable-list","dm-welcome-variable-search","dm-welcome-message",updateDMPreview));
$("goodbye-variable-search")?.addEventListener("input",()=>renderScopedVariables("goodbye-variable-list","goodbye-variable-search","goodbye-message",updateGoodbyePreview));
renderScopedVariables("dm-welcome-variable-list","dm-welcome-variable-search","dm-welcome-message",updateDMPreview);
renderScopedVariables("goodbye-variable-list","goodbye-variable-search","goodbye-message",updateGoodbyePreview);
$("save-dm-welcome")?.addEventListener("click",async()=>{
 if(!selectedGuild)return;$("dm-welcome-status").textContent="Saving…";
 try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({dmWelcomeEnabled:$("dm-welcome-enabled").checked,dmWelcomeMessage:$("dm-welcome-message").value,dmWelcomeEmbed:$("dm-welcome-embed").checked,dmWelcomeEmbedConfig:{title:$("dm-welcome-title").value,color:$("dm-welcome-color").value,image:$("dm-welcome-image").value,thumbnail:$("dm-welcome-thumbnail").value,footer:$("dm-welcome-footer").value,timestamp:true,dynamicImageEnabled:$("dm-welcome-dynamic-enabled").checked,dynamicImageBackground:$("dm-welcome-dynamic-background").value,dynamicImageDesign:{layout:$("dm-welcome-layout").value,fontFamily:$("dm-welcome-font").value,headingText:$("dm-welcome-heading").value,showAvatar:$("dm-welcome-show-avatar").checked,showUsername:$("dm-welcome-show-username").checked,showWelcomeText:$("dm-welcome-show-heading").checked,showMemberCount:$("dm-welcome-show-count").checked}}})});$("dm-welcome-status").textContent="DM Welcome settings saved.";}catch(e){$("dm-welcome-status").textContent=e.message;}
});
$("test-dm-welcome")?.addEventListener("click",async()=>{
 if(!selectedGuild)return;
const status=$("dm-welcome-status");status.textContent="Saving settings and sending DM…";
try{
 const payload={dmWelcomeEnabled:$("dm-welcome-enabled").checked,dmWelcomeMessage:$("dm-welcome-message").value,dmWelcomeEmbed:$("dm-welcome-embed").checked,dmWelcomeEmbedConfig:{title:$("dm-welcome-title").value,color:$("dm-welcome-color").value,image:$("dm-welcome-image").value,thumbnail:$("dm-welcome-thumbnail").value,footer:$("dm-welcome-footer").value,timestamp:true,dynamicImageEnabled:$("dm-welcome-dynamic-enabled").checked,dynamicImageBackground:$("dm-welcome-dynamic-background").value,dynamicImageDesign:{layout:$("dm-welcome-layout").value,fontFamily:$("dm-welcome-font").value,headingText:$("dm-welcome-heading").value,showAvatar:$("dm-welcome-show-avatar").checked,showUsername:$("dm-welcome-show-username").checked,showWelcomeText:$("dm-welcome-show-heading").checked,showMemberCount:$("dm-welcome-show-count").checked}}};
 await api(`/api/guilds/${selectedGuild.id}/test-dm-welcome`,{method:"POST",body:JSON.stringify({settings:payload})});
 status.textContent="Test DM sent to your signed-in Discord account.";
}catch(e){status.textContent=e.message;}
});
function updateKickPreview(){
 const raw=$("kick-message")?.value||"",url=$("kick-channel-url")?.value.trim()||"username",slug=url.replace(/\/$/,"").split("/").pop().replace(/^@/,"")||"username";
 const title="Live stream title",link="https://kick.com/"+slug,vars={channel:slug,title,url:link,viewers:"1,250",category:"Just Chatting",streamer:slug,thumbnail:"https://kick.com",startedat:"Just now"};
 $("kick-preview-text").textContent=raw.replace(/\{(channel|title|url|viewers|category|streamer|thumbnail|startedat)\}/g,(_,key)=>vars[key]);
 $("kick-preview-title").textContent=title;$("kick-preview-meta").textContent=vars.category+" · "+vars.viewers+" viewers";$("kick-preview-url").textContent="kick.com/"+slug;
 const watch=$("kick-preview-watch");if(watch){watch.href=link;}
}
$("kick-message")?.addEventListener("input",updateKickPreview);
$("kick-channel-url")?.addEventListener("input",updateKickPreview);
$("save-kick")?.addEventListener("click",async()=>{
 if(!selectedGuild)return;$("kick-status").textContent="Saving…";
 try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({kickEnabled:$("kick-enabled").checked,kickChannelUrl:$("kick-channel-url").value.trim(),kickDestinationId:$("kick-destination").value,kickMessage:$("kick-message").value})});$("kick-status").textContent="Kick notifications saved.";}catch(e){$("kick-status").textContent=e.message;}
});

$("test-kick")?.addEventListener("click",async()=>{if(!selectedGuild)return;const status=$("kick-status");status.textContent="Sending preview…";try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({kickEnabled:$("kick-enabled").checked,kickChannelUrl:$("kick-channel-url").value.trim(),kickDestinationId:$("kick-destination").value,kickMessage:$("kick-message").value})});await api(`/api/guilds/${selectedGuild.id}/test-kick`,{method:"POST"});status.textContent="Kick preview sent.";}catch(e){status.textContent=e.message;}});
function renderAutoRoleOptions(){
 const host=$("autorole-role-options");if(!host)return;
 const query=($("autorole-role-search")?.value||"").trim().toLowerCase();
 const list=autoRoleCatalog.filter(role=>String(role.name||"").toLowerCase().includes(query));
 host.innerHTML=list.length?list.map(role=>'<label class="join-role-option auto-role-option"><input type="checkbox" data-auto-role="'+escapeHtml(role.id)+'" '+(selectedAutoRoleIds.has(String(role.id))?'checked':'')+'><span>'+escapeHtml(role.name)+'</span><small>Position '+Number(role.position||0)+'</small></label>').join(""):'<p class="preview-note">No matching roles found.</p>';
 host.querySelectorAll("[data-auto-role]").forEach(input=>input.addEventListener("change",()=>{const id=input.dataset.autoRole;if(input.checked)selectedAutoRoleIds.add(id);else selectedAutoRoleIds.delete(id);updateAutoRolePreview();}));
 updateAutoRolePreview();
}
function updateAutoRolePreview(){
 const host=$("autorole-selected-preview");if(!host)return;
 const selected=autoRoleCatalog.filter(role=>selectedAutoRoleIds.has(String(role.id)));
 host.innerHTML=selected.length?selected.map(role=>'<span class="join-role-chip">'+escapeHtml(role.name)+'<button type="button" data-remove-auto-role="'+escapeHtml(role.id)+'" aria-label="Remove '+escapeHtml(role.name)+'">×</button></span>').join(""):'<span class="muted">No roles selected yet.</span>';
 host.querySelectorAll("[data-remove-auto-role]").forEach(button=>button.addEventListener("click",()=>{selectedAutoRoleIds.delete(button.dataset.removeAutoRole);renderAutoRoleOptions();}));
}
$("autorole-role-search")?.addEventListener("input",renderAutoRoleOptions);
function renderJoinRoleOptions(){
 const host=$("join-role-options");if(!host)return;
 const query=($("join-role-search")?.value||"").toLowerCase();
 const list=joinRoleCatalog.filter(role=>String(role.name||"").toLowerCase().includes(query));
 host.innerHTML=list.length?list.map(role=>'<label class="join-role-option"><input type="checkbox" data-join-role="'+escapeHtml(role.id)+'" '+(selectedJoinRoleIds.has(String(role.id))?'checked':'')+'><span>'+escapeHtml(role.name)+'</span><small>#'+escapeHtml(role.id)+'</small></label>').join(""):'<p class="preview-note">No matching roles found.</p>';
 host.querySelectorAll("[data-join-role]").forEach(input=>input.addEventListener("change",()=>{const id=input.dataset.joinRole;if(input.checked)selectedJoinRoleIds.add(id);else selectedJoinRoleIds.delete(id);updateJoinRolePreview();}));
 updateJoinRolePreview();
}
function updateJoinRolePreview(){
 const host=$("join-role-selected-preview");if(!host)return;
 const selected=joinRoleCatalog.filter(role=>selectedJoinRoleIds.has(String(role.id)));
 host.innerHTML=selected.length?selected.map(role=>'<span class="join-role-chip">'+escapeHtml(role.name)+'</span>').join(""):"No roles selected.";
}
$("join-role-search")?.addEventListener("input",renderJoinRoleOptions);
function escapeHtml(value){return String(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
init();

// Direct editing on previews: tap text to edit it, and drag image layers to position them.
(function enableVisualWelcomeEditing(){
 const editableMap=[
  ["welcome-preview-text","welcome-message","text"],
  ["welcome-preview-plain","welcome-message","text"],
  ["welcome-preview-title","welcome-title","text"],
  ["welcome-preview-author","welcome-author","text"],
  ["welcome-preview-footer","welcome-footer","text"],
  ["dynamic-editor-main","dynamic-main-text","text"],
  ["dynamic-editor-subtitle","dynamic-subtitle","text"],
  ["dynamic-editor-count","dynamic-count-text","text"]
 ];
 editableMap.forEach(([previewId,inputId])=>{
  const preview=document.getElementById(previewId),field=document.getElementById(inputId);
  if(!preview||!field)return;
  preview.setAttribute("contenteditable","true");
  preview.setAttribute("role","textbox");
  preview.setAttribute("aria-label","Tap to edit");
  preview.setAttribute("title","Tap here to edit directly");
  preview.addEventListener("input",()=>{
   field.value=preview.innerText;
   field.dispatchEvent(new Event("input",{bubbles:true}));
  });
  preview.addEventListener("blur",()=>{
   if(inputId==="welcome-message")updateWelcomePreview();
   else if(typeof updateDynamicEditorPreview==="function")updateDynamicEditorPreview();
  });
 });
 const dragMap=[
  ["dynamic-editor-avatar","dynamic-avatar-x","dynamic-avatar-y"],
  ["dynamic-editor-main","dynamic-display-name-x","dynamic-display-name-y"],
  ["dynamic-editor-username","dynamic-username-x","dynamic-username-y"],
  ["dynamic-editor-server-name","dynamic-server-name-x","dynamic-server-name-y"],
  ["dynamic-editor-server-icon","dynamic-server-icon-x","dynamic-server-icon-y"],
  ["dynamic-editor-subtitle","dynamic-text-x","dynamic-text-y"],
  ["dynamic-editor-count","dynamic-member-count-x","dynamic-member-count-y"],
  ["dynamic-editor-shape","dynamic-shape-x","dynamic-shape-y"]
 ];
 dragMap.forEach(([nodeId,xId,yId])=>{
  const node=document.getElementById(nodeId),stage=document.getElementById("dynamic-editor-preview");
  if(!node||!stage)return;
  node.style.touchAction="none";
  node.style.cursor="grab";
  let active=false;
  node.addEventListener("pointerdown",event=>{
   if(event.target.closest?.("[contenteditable=true]"))return;
   if(nodeId==="dynamic-editor-shape"&&getComputedStyle(node).display==="none")return;
   active=true;node.setPointerCapture?.(event.pointerId);node.style.cursor="grabbing";event.preventDefault();
  });
  node.addEventListener("pointermove",event=>{
   if(!active)return;
   const rect=stage.getBoundingClientRect();
   let x=Math.max(0,Math.min(100,((event.clientX-rect.left)/rect.width)*100));
   let y=Math.max(0,Math.min(100,((event.clientY-rect.top)/rect.height)*100));
   // Magnetic center snap: when a layer is close to the canvas midpoint, align it exactly.
   const snapRange=4;
   const snapX=Math.abs(x-50)<=snapRange,snapY=Math.abs(y-50)<=snapRange;
   if(snapX)x=50;if(snapY)y=50;
   stage.classList.toggle("snap-center-x",snapX);
   stage.classList.toggle("snap-center-y",snapY);
   const xf=document.getElementById(xId),yf=document.getElementById(yId);
   if(xf)xf.value=String(Math.round(x));if(yf)yf.value=String(Math.round(y));
   node.style.left=x+"%";node.style.top=y+"%";
   if(typeof updateDynamicEditorPreview==="function")updateDynamicEditorPreview();
  });
  const stop=()=>{if(!active)return;active=false;node.style.cursor="grab";saveWelcomeDraft?.();};
  node.addEventListener("pointerup",stop);node.addEventListener("pointercancel",stop);
 });
})();


let leaderboardCategory="overall";
let leaderboardBackgroundPreset="aurora";
let leaderboardMembers=[];
async function refreshLeaderboardPreview(){
 if(!selectedGuild)return;
 const status=$("leaderboard-preview-status");if(status)status.textContent="Loading real server members…";
 try{
  const data=await api("/api/guilds/"+selectedGuild.id+"/leaderboard/data?category="+leaderboardCategory);
  leaderboardMembers=Array.isArray(data.members)?data.members:[];
  renderLeaderboardPreview();
  if(status)status.textContent=leaderboardMembers.length?("Showing "+Math.min(10,leaderboardMembers.length)+" real server members · "+(leaderboardCategory==="overall"?"Total EXP":leaderboardCategory==="chat"?"Chat EXP":"Voice EXP")):"No tracked EXP members yet. New activity will appear here.";
 }catch(e){if(status)status.textContent=e.message;}
}
function renderLeaderboardPreview(){
 const title=$("lb-preview-title");if(title)title.textContent=$("leaderboard-title")?.value||"SERVER LEADERBOARD";
 const podium=$("lb-live-podium"),list=$("lb-live-list");if(!podium||!list)return;
 const rows=leaderboardMembers.slice(0,10),valueKey=leaderboardCategory==="chat"?"chatXp":leaderboardCategory==="voice"?"voiceXp":"totalXp";
 const memberCard=(m,rank,large)=>'<div class="'+(large?'lb-live-member lb-live-large':'lb-live-member')+'" data-rank="'+rank+'"><b>#'+rank+'</b><img src="'+escapeHtml(m.avatar||"")+'" alt="'+escapeHtml(m.displayName||m.username||"Member")+'" loading="lazy" referrerpolicy="no-referrer"><span>'+escapeHtml(m.displayName||m.username||"Member")+'</span><small>LEVEL '+Number(m.level||0)+' · '+Number(m[valueKey]||0).toLocaleString()+' EXP</small></div>';
 podium.innerHTML=[rows[1]?memberCard(rows[1],2,false):"",rows[0]?memberCard(rows[0],1,true):"",rows[2]?memberCard(rows[2],3,false):""].join("");
 list.innerHTML=rows.slice(3).map((m,i)=>memberCard(m,i+4,false)).join("");
}
function updateLeaderboardBackgroundPreview(){
 const preview=$("leaderboard-live-preview");if(!preview)return;
 const enabled=$("leaderboard-background-enabled")?.checked!==false,url=$("leaderboard-background")?.value.trim()||"",opacity=Math.max(0,Math.min(90,Number($("leaderboard-opacity")?.value??48)))/100;
 const palettes={aurora:["#172b55","#7153a6"],midnight:["#101827","#34445d"],violet:["#30165d","#8b4fa8"],ocean:["#063b55","#277d91"]},colors=palettes[leaderboardBackgroundPreset]||palettes.aurora;
 const base="linear-gradient(135deg,"+colors[0]+","+colors[1]+")";
 preview.style.backgroundImage=enabled&&/^https:\/\//i.test(url)?'linear-gradient(rgba(5,10,25,'+opacity+'),rgba(5,10,25,'+opacity+')),url("'+url.replace(/["\\]/g,"")+'")':base;
 preview.style.backgroundSize="cover";preview.style.backgroundPosition="center";
}
async function loadLeaderboardPage(){
 if(!selectedGuild)return;
 const status=$("leaderboard-status");if(status)status.textContent="Loading…";
 try{
  const [cfg,channelData]=await Promise.all([api("/api/guilds/"+selectedGuild.id+"/leaderboard"),api("/api/guilds/"+selectedGuild.id+"/channels")]);
  const select=$("leaderboard-channel"),channels=Array.isArray(channelData.channels)?channelData.channels:[];
  select.innerHTML='<option value="">Choose channel</option>'+channels.map(ch=>'<option value="'+escapeHtml(ch.id)+'"># '+escapeHtml(ch.name)+'</option>').join("");
  $("leaderboard-enabled").checked=!!cfg.enabled;$("leaderboard-title").value=cfg.title||"SERVER LEADERBOARD";$("leaderboard-channel").value=cfg.channelId||"";
  $("leaderboard-background").value=cfg.backgroundImage||"";$("leaderboard-background-enabled").checked=cfg.backgroundEnabled!==false;leaderboardBackgroundPreset=cfg.backgroundPreset||"aurora";document.querySelectorAll("[data-lb-bg]").forEach(x=>x.classList.toggle("selected",x.dataset.lbBg===leaderboardBackgroundPreset));$("leaderboard-opacity").value=cfg.overlayOpacity??48;$("leaderboard-opacity-value").textContent=$("leaderboard-opacity").value+"%";
  $("leaderboard-interval").value=cfg.interval||"weekly";$("leaderboard-custom-days").value=cfg.customDays||7;$("leaderboard-custom-wrap").classList.toggle("hidden",cfg.interval!=="custom");
  if(status)status.textContent="";
  await refreshLeaderboardPreview();
 }catch(e){if(status)status.textContent=e.message;}
}
function readLeaderboard(){return {enabled:$("leaderboard-enabled").checked,title:$("leaderboard-title").value.trim(),channelId:$("leaderboard-channel").value,backgroundImage:$("leaderboard-background").value.trim(),backgroundEnabled:$("leaderboard-background-enabled").checked,backgroundPreset:leaderboardBackgroundPreset,overlayOpacity:Number($("leaderboard-opacity").value),interval:$("leaderboard-interval").value,customDays:Number($("leaderboard-custom-days").value)||7};}
$("leaderboard-interval")?.addEventListener("change",()=> $("leaderboard-custom-wrap").classList.toggle("hidden",$("leaderboard-interval").value!=="custom"));
$("leaderboard-opacity")?.addEventListener("input",()=>{$("leaderboard-opacity-value").textContent=$("leaderboard-opacity").value+"%";updateLeaderboardBackgroundPreview();});
$("leaderboard-title")?.addEventListener("input",()=>{const el=$("lb-preview-title");if(el)el.textContent=$("leaderboard-title").value||"SERVER LEADERBOARD";});
$("leaderboard-save")?.addEventListener("click",async()=>{if(!selectedGuild)return;const s=$("leaderboard-status");s.textContent="Saving…";try{await api("/api/guilds/"+selectedGuild.id+"/leaderboard",{method:"PUT",body:JSON.stringify(readLeaderboard())});s.textContent="Leaderboard settings saved for this server."; }catch(e){s.textContent=e.message;}});
$("leaderboard-send")?.addEventListener("click",async()=>{if(!selectedGuild)return;const s=$("leaderboard-status");s.textContent="Sending image…";try{await api("/api/guilds/"+selectedGuild.id+"/leaderboard",{method:"PUT",body:JSON.stringify(readLeaderboard())});await api("/api/guilds/"+selectedGuild.id+"/leaderboard/send",{method:"POST",body:JSON.stringify({channelId:$("leaderboard-channel").value})});s.textContent="Leaderboard image sent to Discord."; }catch(e){s.textContent=e.message;}});
$("leaderboard-open-gallery")?.addEventListener("click",()=>openKoyaImagePicker({inputId:"leaderboard-background",previewFn:updateLeaderboardBackgroundPreview,title:"Choose leaderboard background"}));
$("leaderboard-background")?.addEventListener("input",updateLeaderboardBackgroundPreview);
$("leaderboard-background-enabled")?.addEventListener("change",updateLeaderboardBackgroundPreview);
document.querySelectorAll("[data-lb-category]").forEach(btn=>btn.addEventListener("click",()=>{leaderboardCategory=btn.dataset.lbCategory;document.querySelectorAll("[data-lb-category]").forEach(x=>x.classList.toggle("selected",x===btn));refreshLeaderboardPreview();}));
document.querySelectorAll("[data-lb-bg]").forEach(btn=>btn.addEventListener("click",()=>{document.querySelectorAll("[data-lb-bg]").forEach(x=>x.classList.toggle("selected",x===btn));const styles={aurora:"linear-gradient(135deg,#172b55,#7153a6)",midnight:"linear-gradient(135deg,#101827,#34445d)",violet:"linear-gradient(135deg,#30165d,#8b4fa8)",ocean:"linear-gradient(135deg,#063b55,#277d91)"};leaderboardBackgroundPreset=btn.dataset.lbBg;const preview=$("leaderboard-live-preview");if(preview)preview.style.background=styles[leaderboardBackgroundPreset]||styles.aurora;}));

