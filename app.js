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
 $("coming-page").classList.toggle("hidden",["overview","welcome","goodbye","autoroles","automod","joinroles","botprofile","social","logs","leveling"].includes(page));
 $("automod-page").classList.toggle("hidden",page!=="automod");
 $("goodbye-page").classList.toggle("hidden",page!=="goodbye");
 $("autoroles-page").classList.toggle("hidden",page!=="autoroles");
 $("joinroles-page").classList.toggle("hidden",page!=="joinroles");
  $("botprofile-page").classList.toggle("hidden",page!=="botprofile");
  $("social-page").classList.toggle("hidden",page!=="social");$("logs-page")?.classList.toggle("hidden",page!=="logs");$("leveling-page")?.classList.toggle("hidden",page!=="leveling");
 const title=page==="welcome"?"Welcome":page==="automod"?"Auto Moderation":page==="joinroles"?"Join Roles":page==="botprofile"?"Server Bot Profile":page==="social"?"Social Notifications":page==="logs"?"Audit Logs":page==="leveling"?"Leveling System":moduleInfo[page]?.[0]||"Overview";
 $("page-title").textContent=title;
 $("heading-title").textContent=title;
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
  guilds=Array.isArray(result)?result:(Array.isArray(result.guilds)?result.guilds:[]);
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
 selectedGuild=guilds.find(g=>g.id===id);if(!selectedGuild)return;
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
   requestWithDeadline(`/api/guilds/${id}/channels`,16000),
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
   fillChannelSelect("goodbye-channel",settings.goodbyeChannelId);fillChannelSelect("logs-channel",settings.logsChannelId);
   fillChannelSelect("level-channel",settings.leveling?.channelId||"");fillChannelSelect("level-xp-include-channels", "");fillChannelSelect("level-xp-exclude-channels", "");setMulti("level-xp-include-channels",settings.leveling?.includeChannels||[]);setMulti("level-xp-exclude-channels",settings.leveling?.excludeChannels||[]);fillChannelSelect("kick-destination",settings.kickDestinationId);
   $("youtube-enabled").checked=!!settings.youtubeEnabled;
   $("youtube-channel-url").value=settings.youtubeChannelUrl||"";
   $("youtube-destination").value=settings.youtubeDestinationId||"";
   $("youtube-message").value=settings.youtubeMessage||"📢 **{channel}** uploaded a new video!\n**{video.title}**\n{video.url}";
   updateYouTubePreview();
  $("kick-enabled").checked=!!settings.kickEnabled;$("kick-channel-url").value=settings.kickChannelUrl||"";$("kick-message").value=settings.kickMessage||"🔴 **{channel}** is live on Kick!\\n**{title}**\\n{url}";updateKickPreview();
   joinRoleCatalog=roles;selectedJoinRoleIds=new Set((settings.joinRoleIds||[]).map(String));renderJoinRoleOptions();
  autoRoleCatalog=roles;selectedAutoRoleIds=new Set((settings.autoroleIds||[]).map(String));renderAutoRoleOptions();
  $("autoroles-enabled").checked=true;
  if(!settings.autorolesEnabled){
   api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({autorolesEnabled:true,autoroleIds:[...selectedAutoRoleIds]})})
    .then(()=>$("autoroles-status").textContent="Auto Roles is now ON. Choose the roles to assign to new members.")
    .catch(error=>{$("autoroles-enabled").checked=false;$("autoroles-status").textContent="Could not enable Auto Roles: "+error.message;});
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
function readVisualStyle(prefix){const v=k=>$(prefix+"-"+k)?.value;return {layout:v("layout")||"classic",fontFamily:v("font-family")||"Arial",avatarShape:v("avatar-shape")||"circle",outputMode:v("output-mode")||"automatic",backgroundColor:v("background-color")||"#243c63",overlayColor:v("overlay-color")||"#080c1c",overlayOpacity:Number(v("overlay-opacity")??42),titleColor:v("title-color")||"#ffffff",usernameColor:v("username-color")||"#ffffff",messageColor:v("message-color")||"#ffffff",avatarRingColor:v("avatar-ring-color")||"#ffffff",headingText:v("heading-text")||""};}
function fillVisualStyle(prefix,d={}){const values={"layout":d.layout||"classic","font-family":d.fontFamily||"Arial","avatar-shape":d.avatarShape||"circle","output-mode":d.outputMode||"automatic","background-color":d.backgroundColor||"#243c63","overlay-color":d.overlayColor||"#080c1c","overlay-opacity":String(d.overlayOpacity??42),"title-color":d.titleColor||"#ffffff","username-color":d.usernameColor||"#ffffff","message-color":d.messageColor||"#ffffff","avatar-ring-color":d.avatarRingColor||"#ffffff","heading-text":d.headingText||""};for(const [k,v] of Object.entries(values)){const el=$(prefix+"-"+k);if(el)el.value=v;}const r=$(prefix+"-overlay-opacity"),o=$(prefix+"-overlay-opacity-value");if(r&&o)o.textContent=r.value+"%";}
function readDynamicDesign(){const v=readVisualStyle("welcome-style");const x=id=>alignmentX($(id)?.value||"center");return {showAvatar:$("#dynamic-show-avatar")?.checked!==false,showUsername:$("#dynamic-show-username")?.checked!==false,showWelcomeText:$("#dynamic-show-welcome-text")?.checked!==false,showMemberCount:$("#dynamic-show-member-count")?.checked!==false,avatarX:x("dynamic-align-avatar"),avatarY:29,usernameX:x("dynamic-align-username"),usernameY:53,welcomeX:x("dynamic-align-welcome"),welcomeY:69,memberCountX:x("dynamic-align-member-count"),memberCountY:84,...v};}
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
 const panel=$(prefix+"-dynamic-preview");if(!panel)return;
 const enabled=!!$(prefix+"-dynamic-enabled")?.checked;
 panel.classList.toggle("hidden",!enabled);if(!enabled)return;
 const bg=($(prefix+"-dynamic-background")?.value||"").trim(),safeBg=/^https?:/i.test(bg);
 const d=kind==="welcome"?readDynamicDesign():readGoodbyeDesign();
 const opacity=Math.max(0,Math.min(100,Number(d.overlayOpacity??42)))/100,overlay=d.overlayColor||"#080c1c";
 panel.style.aspectRatio="16 / 9";panel.style.minHeight="0";panel.style.width="100%";panel.style.padding="0";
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
  ?{avatar:[23,50],username:[62,39],welcome:[62,55],count:[62,70]}
  :layout==="right"
   ?{avatar:[77,50],username:[38,39],welcome:[38,55],count:[38,70]}
   :layout==="text"
    ?{avatar:[50,25],username:[50,44],welcome:[50,59],count:[50,72]}
    :{avatar:[50,29],username:[50,47],welcome:[50,61],count:[50,74]};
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
  avatar.src=welcomePreviewAvatarUrl;avatar.style.width=layout==="text"?"clamp(34px,9%,60px)":"clamp(42px,12%,76px)";
  avatar.style.height="auto";avatar.style.aspectRatio="1";avatar.style.objectFit="cover";
  avatar.style.borderRadius=d.avatarShape==="square"?"0":d.avatarShape==="rounded"?"20%":"50%";
  avatar.style.border="3px solid "+(d.avatarRingColor||"#ffffff");avatar.style.boxShadow="0 4px 18px rgba(0,0,0,.45)";
 }
 if(username){username.textContent="NewMember";username.style.fontFamily=d.fontFamily||"Poppins";username.style.fontWeight="800";username.style.fontSize="clamp(14px,3.5vw,25px)";username.style.lineHeight="1.15";username.style.color=d.usernameColor||"#ffffff";}
 if(heading){heading.textContent=d.headingText||(kind==="welcome"?"WELCOME TO THE SERVER":"GOODBYE FROM THE SERVER");heading.style.fontFamily=d.fontFamily||"Poppins";heading.style.fontWeight="900";heading.style.fontSize="clamp(12px,2.6vw,19px)";heading.style.lineHeight="1.2";heading.style.letterSpacing=".06em";heading.style.color=d.titleColor||"#ffffff";}
 if(count){count.textContent=kind==="welcome"?"MEMBER #"+(selectedGuild?.memberCount||1):"MEMBER LEFT";count.style.fontFamily=d.fontFamily||"Poppins";count.style.fontWeight="700";count.style.fontSize="clamp(9px,1.8vw,13px)";count.style.lineHeight="1.2";count.style.letterSpacing=".1em";count.style.color=d.messageColor||"#ffffff";}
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
 const cats=categoryOrder.filter(cat=>LEVEL_GALLERY.some(x=>x.cat===cat));
 const firstCat="all";
 const categoryTabs=["all",...cats];
 const backdrop=document.createElement("div");backdrop.className="koya-gallery-backdrop";
 backdrop.innerHTML='<section class="koya-gallery-dialog" role="dialog" aria-modal="true" aria-label="'+escapeHtml(title)+'"><header class="koya-gallery-header"><div><b>'+escapeHtml(title)+'</b><small>Choose a background image</small></div><button type="button" class="koya-gallery-close" aria-label="Close image gallery">×</button></header><div class="koya-gallery-tools"><input class="koya-gallery-search" type="search" placeholder="Search images…"><span class="koya-gallery-count"></span></div><nav class="koya-gallery-categories" aria-label="Image categories"></nav><div class="koya-gallery-results"></div></section>';
 document.body.appendChild(backdrop);
 const dialog=backdrop.querySelector(".koya-gallery-dialog"),nav=backdrop.querySelector(".koya-gallery-categories"),grid=backdrop.querySelector(".koya-gallery-results"),search=backdrop.querySelector(".koya-gallery-search"),count=backdrop.querySelector(".koya-gallery-count");
 let activeCat=firstCat;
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
 const render=()=>{
  const query=(search.value||"").trim().toLowerCase(),seen=new Set();
  const items=LEVEL_GALLERY.filter(x=>(activeCat==="all"||x.cat===activeCat)&&x.url&&(!excludeNaruto||!/^(Naruto|Boruto)\\s*[—-]/i.test(x.name||""))&&!seen.has(x.url)&&seen.add(x.url)&&(!query||(x.name+" "+x.url+" "+(GALLERY_CATEGORY_LABELS[x.cat]||x.cat)).toLowerCase().includes(query)));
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
 nav.querySelectorAll("[data-koya-cat]").forEach(btn=>btn.addEventListener("click",()=>{activeCat=btn.dataset.koyaCat;nav.querySelectorAll("button").forEach(x=>x.classList.toggle("selected",x===btn));search.value="";render();}));
 nav.querySelector('[data-koya-cat="'+activeCat+'"]')?.classList.add("selected");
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
$("save-autoroles").addEventListener("click",async()=>{if(!selectedGuild)return;$("autoroles-status").textContent="Saving…";try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({autorolesEnabled:$("autoroles-enabled").checked,autoroleIds:[...selectedAutoRoleIds]})});$("autoroles-status").textContent="Auto Roles settings saved.";}catch(e){$("autoroles-status").textContent=e.message;}});

function readGoodbyeDesign(){const v=readVisualStyle("goodbye-style");const x=id=>alignmentX($(id)?.value||"center");return {showAvatar:$("#goodbye-show-avatar")?.checked!==false,showUsername:$("#goodbye-show-username")?.checked!==false,showWelcomeText:$("#goodbye-show-welcome-text")?.checked!==false,showMemberCount:$("#goodbye-show-member-count")?.checked!==false,avatarX:x("goodbye-align-avatar"),avatarY:29,usernameX:x("goodbye-align-username"),usernameY:53,welcomeX:x("goodbye-align-welcome"),welcomeY:69,memberCountX:x("goodbye-align-member-count"),memberCountY:84,...v};}
function fillGoodbyeFields(config={}){renderSharedImagePicker('goodbye-image-gallery','goodbye-dynamic-background',updateGoodbyeImagePreview);const map={"goodbye-image":config.image||"","goodbye-thumbnail":config.thumbnail||"","goodbye-color":config.color||"#5865F2","goodbye-footer":config.footer||"","goodbye-footer-icon":config.footerIcon||"","goodbye-dynamic-background":config.dynamicImageBackground||""};for(const [id,value] of Object.entries(map))if($(id))$(id).value=value;$("goodbye-dynamic-enabled").checked=!!config.dynamicImageEnabled;const d=config.dynamicImageDesign||{};for(const [id,key] of [["goodbye-show-avatar","showAvatar"],["goodbye-show-username","showUsername"],["goodbye-show-welcome-text","showWelcomeText"],["goodbye-show-member-count","showMemberCount"]])$(id).checked=d[key]!==false;for(const [id,key] of [["goodbye-align-avatar","avatarX"],["goodbye-align-username","usernameX"],["goodbye-align-welcome","welcomeX"],["goodbye-align-member-count","memberCountX"]]){const x=Number(d[key]??50);$(id).value=x<36?"left":x>64?"right":"center";}fillVisualStyle("goodbye-style",d);renderSharedImagePicker("goodbye-image-gallery","goodbye-dynamic-background",updateGoodbyeImagePreview);updateGoodbyePreview();updateGoodbyeImagePreview();}

const fontSearchInput=$("welcome-style-font-search"),fontSelect=$("welcome-style-font-family");
if(fontSearchInput&&fontSelect){
 const filterFontOptions=()=>{const query=fontSearchInput.value.trim().toLowerCase();for(const group of fontSelect.querySelectorAll("optgroup")){let visible=0;for(const option of group.querySelectorAll("option")){const match=!query||option.textContent.toLowerCase().includes(query);option.hidden=!match;if(match)visible++;}group.hidden=visible===0;}};
 fontSearchInput.addEventListener("input",filterFontOptions);
 fontSearchInput.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();const first=[...fontSelect.options].find(option=>!option.hidden);if(first){fontSelect.value=first.value;fontSelect.dispatchEvent(new Event("input",{bubbles:true}));fontSelect.dispatchEvent(new Event("change",{bubbles:true}));}}});
}
document.querySelectorAll(".video-style-editor input,.video-style-editor select").forEach(el=>el.addEventListener("input",()=>{const prefix=el.id.startsWith("welcome-style-")?"welcome-style":"goodbye-style",out=$(prefix+"-overlay-opacity-value");if(out&&el.id.endsWith("overlay-opacity"))out.textContent=el.value+"%";if(prefix==="welcome-style")updateDynamicImagePreview();else updateGoodbyeImagePreview();}));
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
    "id": "fantasy-01",
    "name": "Fantasy 01",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1001"
  },
  {
    "id": "fantasy-02",
    "name": "Fantasy 02",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1002"
  },
  {
    "id": "fantasy-03",
    "name": "Fantasy 03",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1003"
  },
  {
    "id": "fantasy-04",
    "name": "Fantasy 04",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1004"
  },
  {
    "id": "fantasy-05",
    "name": "Fantasy 05",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1005"
  },
  {
    "id": "fantasy-06",
    "name": "Fantasy 06",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1006"
  },
  {
    "id": "fantasy-07",
    "name": "Fantasy 07",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1007"
  },
  {
    "id": "fantasy-08",
    "name": "Fantasy 08",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1008"
  },
  {
    "id": "fantasy-09",
    "name": "Fantasy 09",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1009"
  },
  {
    "id": "fantasy-10",
    "name": "Fantasy 10",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1010"
  },
  {
    "id": "fantasy-11",
    "name": "Fantasy 11",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1011"
  },
  {
    "id": "fantasy-12",
    "name": "Fantasy 12",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1012"
  },
  {
    "id": "fantasy-13",
    "name": "Fantasy 13",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1013"
  },
  {
    "id": "fantasy-14",
    "name": "Fantasy 14",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1014"
  },
  {
    "id": "fantasy-15",
    "name": "Fantasy 15",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1015"
  },
  {
    "id": "fantasy-16",
    "name": "Fantasy 16",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1016"
  },
  {
    "id": "fantasy-17",
    "name": "Fantasy 17",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1017"
  },
  {
    "id": "fantasy-18",
    "name": "Fantasy 18",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1018"
  },
  {
    "id": "fantasy-19",
    "name": "Fantasy 19",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1019"
  },
  {
    "id": "fantasy-20",
    "name": "Fantasy 20",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1020"
  },
  {
    "id": "fantasy-21",
    "name": "Fantasy 21",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1021"
  },
  {
    "id": "fantasy-22",
    "name": "Fantasy 22",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1022"
  },
  {
    "id": "fantasy-23",
    "name": "Fantasy 23",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1023"
  },
  {
    "id": "fantasy-24",
    "name": "Fantasy 24",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1024"
  },
  {
    "id": "fantasy-25",
    "name": "Fantasy 25",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1025"
  },
  {
    "id": "fantasy-26",
    "name": "Fantasy 26",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1026"
  },
  {
    "id": "fantasy-27",
    "name": "Fantasy 27",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1027"
  },
  {
    "id": "fantasy-28",
    "name": "Fantasy 28",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1028"
  },
  {
    "id": "fantasy-29",
    "name": "Fantasy 29",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1029"
  },
  {
    "id": "fantasy-30",
    "name": "Fantasy 30",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1030"
  },
  {
    "id": "fantasy-31",
    "name": "Fantasy 31",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1031"
  },
  {
    "id": "fantasy-32",
    "name": "Fantasy 32",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1032"
  },
  {
    "id": "fantasy-33",
    "name": "Fantasy 33",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1033"
  },
  {
    "id": "fantasy-34",
    "name": "Fantasy 34",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1034"
  },
  {
    "id": "fantasy-35",
    "name": "Fantasy 35",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1035"
  },
  {
    "id": "fantasy-36",
    "name": "Fantasy 36",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1036"
  },
  {
    "id": "fantasy-37",
    "name": "Fantasy 37",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1037"
  },
  {
    "id": "fantasy-38",
    "name": "Fantasy 38",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1038"
  },
  {
    "id": "fantasy-39",
    "name": "Fantasy 39",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1039"
  },
  {
    "id": "fantasy-40",
    "name": "Fantasy 40",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1040"
  },
  {
    "id": "fantasy-41",
    "name": "Fantasy 41",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1041"
  },
  {
    "id": "fantasy-42",
    "name": "Fantasy 42",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1042"
  },
  {
    "id": "fantasy-43",
    "name": "Fantasy 43",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1043"
  },
  {
    "id": "fantasy-44",
    "name": "Fantasy 44",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1044"
  },
  {
    "id": "fantasy-45",
    "name": "Fantasy 45",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1045"
  },
  {
    "id": "fantasy-46",
    "name": "Fantasy 46",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1046"
  },
  {
    "id": "fantasy-47",
    "name": "Fantasy 47",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1047"
  },
  {
    "id": "fantasy-48",
    "name": "Fantasy 48",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1048"
  },
  {
    "id": "fantasy-49",
    "name": "Fantasy 49",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1049"
  },
  {
    "id": "fantasy-50",
    "name": "Fantasy 50",
    "cat": "fantasy",
    "url": "https://loremflickr.com/1920/1080/fantasy,castle,forest?lock=1050"
  },
  {
    "id": "cute-01",
    "name": "Cute 01",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1101"
  },
  {
    "id": "cute-02",
    "name": "Cute 02",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1102"
  },
  {
    "id": "cute-03",
    "name": "Cute 03",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1103"
  },
  {
    "id": "cute-04",
    "name": "Cute 04",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1104"
  },
  {
    "id": "cute-05",
    "name": "Cute 05",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1105"
  },
  {
    "id": "cute-06",
    "name": "Cute 06",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1106"
  },
  {
    "id": "cute-07",
    "name": "Cute 07",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1107"
  },
  {
    "id": "cute-08",
    "name": "Cute 08",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1108"
  },
  {
    "id": "cute-09",
    "name": "Cute 09",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1109"
  },
  {
    "id": "cute-10",
    "name": "Cute 10",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1110"
  },
  {
    "id": "cute-11",
    "name": "Cute 11",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1111"
  },
  {
    "id": "cute-12",
    "name": "Cute 12",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1112"
  },
  {
    "id": "cute-13",
    "name": "Cute 13",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1113"
  },
  {
    "id": "cute-14",
    "name": "Cute 14",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1114"
  },
  {
    "id": "cute-15",
    "name": "Cute 15",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1115"
  },
  {
    "id": "cute-16",
    "name": "Cute 16",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1116"
  },
  {
    "id": "cute-17",
    "name": "Cute 17",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1117"
  },
  {
    "id": "cute-18",
    "name": "Cute 18",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1118"
  },
  {
    "id": "cute-19",
    "name": "Cute 19",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1119"
  },
  {
    "id": "cute-20",
    "name": "Cute 20",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1120"
  },
  {
    "id": "cute-21",
    "name": "Cute 21",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1121"
  },
  {
    "id": "cute-22",
    "name": "Cute 22",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1122"
  },
  {
    "id": "cute-23",
    "name": "Cute 23",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1123"
  },
  {
    "id": "cute-24",
    "name": "Cute 24",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1124"
  },
  {
    "id": "cute-25",
    "name": "Cute 25",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1125"
  },
  {
    "id": "cute-26",
    "name": "Cute 26",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1126"
  },
  {
    "id": "cute-27",
    "name": "Cute 27",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1127"
  },
  {
    "id": "cute-28",
    "name": "Cute 28",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1128"
  },
  {
    "id": "cute-29",
    "name": "Cute 29",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1129"
  },
  {
    "id": "cute-30",
    "name": "Cute 30",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1130"
  },
  {
    "id": "cute-31",
    "name": "Cute 31",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1131"
  },
  {
    "id": "cute-32",
    "name": "Cute 32",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1132"
  },
  {
    "id": "cute-33",
    "name": "Cute 33",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1133"
  },
  {
    "id": "cute-34",
    "name": "Cute 34",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1134"
  },
  {
    "id": "cute-35",
    "name": "Cute 35",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1135"
  },
  {
    "id": "cute-36",
    "name": "Cute 36",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1136"
  },
  {
    "id": "cute-37",
    "name": "Cute 37",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1137"
  },
  {
    "id": "cute-38",
    "name": "Cute 38",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1138"
  },
  {
    "id": "cute-39",
    "name": "Cute 39",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1139"
  },
  {
    "id": "cute-40",
    "name": "Cute 40",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1140"
  },
  {
    "id": "cute-41",
    "name": "Cute 41",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1141"
  },
  {
    "id": "cute-42",
    "name": "Cute 42",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1142"
  },
  {
    "id": "cute-43",
    "name": "Cute 43",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1143"
  },
  {
    "id": "cute-44",
    "name": "Cute 44",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1144"
  },
  {
    "id": "cute-45",
    "name": "Cute 45",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1145"
  },
  {
    "id": "cute-46",
    "name": "Cute 46",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1146"
  },
  {
    "id": "cute-47",
    "name": "Cute 47",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1147"
  },
  {
    "id": "cute-48",
    "name": "Cute 48",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1148"
  },
  {
    "id": "cute-49",
    "name": "Cute 49",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1149"
  },
  {
    "id": "cute-50",
    "name": "Cute 50",
    "cat": "cute",
    "url": "https://loremflickr.com/1920/1080/cute,animals,kawaii?lock=1150"
  },
  {
    "id": "seasons-01",
    "name": "Seasons 01",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1201"
  },
  {
    "id": "seasons-02",
    "name": "Seasons 02",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1202"
  },
  {
    "id": "seasons-03",
    "name": "Seasons 03",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1203"
  },
  {
    "id": "seasons-04",
    "name": "Seasons 04",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1204"
  },
  {
    "id": "seasons-05",
    "name": "Seasons 05",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1205"
  },
  {
    "id": "seasons-06",
    "name": "Seasons 06",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1206"
  },
  {
    "id": "seasons-07",
    "name": "Seasons 07",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1207"
  },
  {
    "id": "seasons-08",
    "name": "Seasons 08",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1208"
  },
  {
    "id": "seasons-09",
    "name": "Seasons 09",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1209"
  },
  {
    "id": "seasons-10",
    "name": "Seasons 10",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1210"
  },
  {
    "id": "seasons-11",
    "name": "Seasons 11",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1211"
  },
  {
    "id": "seasons-12",
    "name": "Seasons 12",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1212"
  },
  {
    "id": "seasons-13",
    "name": "Seasons 13",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1213"
  },
  {
    "id": "seasons-14",
    "name": "Seasons 14",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1214"
  },
  {
    "id": "seasons-15",
    "name": "Seasons 15",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1215"
  },
  {
    "id": "seasons-16",
    "name": "Seasons 16",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1216"
  },
  {
    "id": "seasons-17",
    "name": "Seasons 17",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1217"
  },
  {
    "id": "seasons-18",
    "name": "Seasons 18",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1218"
  },
  {
    "id": "seasons-19",
    "name": "Seasons 19",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1219"
  },
  {
    "id": "seasons-20",
    "name": "Seasons 20",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1220"
  },
  {
    "id": "seasons-21",
    "name": "Seasons 21",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1221"
  },
  {
    "id": "seasons-22",
    "name": "Seasons 22",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1222"
  },
  {
    "id": "seasons-23",
    "name": "Seasons 23",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1223"
  },
  {
    "id": "seasons-24",
    "name": "Seasons 24",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1224"
  },
  {
    "id": "seasons-25",
    "name": "Seasons 25",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1225"
  },
  {
    "id": "seasons-26",
    "name": "Seasons 26",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1226"
  },
  {
    "id": "seasons-27",
    "name": "Seasons 27",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1227"
  },
  {
    "id": "seasons-28",
    "name": "Seasons 28",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1228"
  },
  {
    "id": "seasons-29",
    "name": "Seasons 29",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1229"
  },
  {
    "id": "seasons-30",
    "name": "Seasons 30",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1230"
  },
  {
    "id": "seasons-31",
    "name": "Seasons 31",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1231"
  },
  {
    "id": "seasons-32",
    "name": "Seasons 32",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1232"
  },
  {
    "id": "seasons-33",
    "name": "Seasons 33",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1233"
  },
  {
    "id": "seasons-34",
    "name": "Seasons 34",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1234"
  },
  {
    "id": "seasons-35",
    "name": "Seasons 35",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1235"
  },
  {
    "id": "seasons-36",
    "name": "Seasons 36",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1236"
  },
  {
    "id": "seasons-37",
    "name": "Seasons 37",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1237"
  },
  {
    "id": "seasons-38",
    "name": "Seasons 38",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1238"
  },
  {
    "id": "seasons-39",
    "name": "Seasons 39",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1239"
  },
  {
    "id": "seasons-40",
    "name": "Seasons 40",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1240"
  },
  {
    "id": "seasons-41",
    "name": "Seasons 41",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1241"
  },
  {
    "id": "seasons-42",
    "name": "Seasons 42",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1242"
  },
  {
    "id": "seasons-43",
    "name": "Seasons 43",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1243"
  },
  {
    "id": "seasons-44",
    "name": "Seasons 44",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1244"
  },
  {
    "id": "seasons-45",
    "name": "Seasons 45",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1245"
  },
  {
    "id": "seasons-46",
    "name": "Seasons 46",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1246"
  },
  {
    "id": "seasons-47",
    "name": "Seasons 47",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1247"
  },
  {
    "id": "seasons-48",
    "name": "Seasons 48",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1248"
  },
  {
    "id": "seasons-49",
    "name": "Seasons 49",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1249"
  },
  {
    "id": "seasons-50",
    "name": "Seasons 50",
    "cat": "seasons",
    "url": "https://loremflickr.com/1920/1080/seasons,autumn,spring,winter?lock=1250"
  },
  {
    "id": "city-night-01",
    "name": "City and night 01",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1301"
  },
  {
    "id": "city-night-02",
    "name": "City and night 02",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1302"
  },
  {
    "id": "city-night-03",
    "name": "City and night 03",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1303"
  },
  {
    "id": "city-night-04",
    "name": "City and night 04",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1304"
  },
  {
    "id": "city-night-05",
    "name": "City and night 05",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1305"
  },
  {
    "id": "city-night-06",
    "name": "City and night 06",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1306"
  },
  {
    "id": "city-night-07",
    "name": "City and night 07",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1307"
  },
  {
    "id": "city-night-08",
    "name": "City and night 08",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1308"
  },
  {
    "id": "city-night-09",
    "name": "City and night 09",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1309"
  },
  {
    "id": "city-night-10",
    "name": "City and night 10",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1310"
  },
  {
    "id": "city-night-11",
    "name": "City and night 11",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1311"
  },
  {
    "id": "city-night-12",
    "name": "City and night 12",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1312"
  },
  {
    "id": "city-night-13",
    "name": "City and night 13",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1313"
  },
  {
    "id": "city-night-14",
    "name": "City and night 14",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1314"
  },
  {
    "id": "city-night-15",
    "name": "City and night 15",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1315"
  },
  {
    "id": "city-night-16",
    "name": "City and night 16",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1316"
  },
  {
    "id": "city-night-17",
    "name": "City and night 17",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1317"
  },
  {
    "id": "city-night-18",
    "name": "City and night 18",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1318"
  },
  {
    "id": "city-night-19",
    "name": "City and night 19",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1319"
  },
  {
    "id": "city-night-20",
    "name": "City and night 20",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1320"
  },
  {
    "id": "city-night-21",
    "name": "City and night 21",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1321"
  },
  {
    "id": "city-night-22",
    "name": "City and night 22",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1322"
  },
  {
    "id": "city-night-23",
    "name": "City and night 23",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1323"
  },
  {
    "id": "city-night-24",
    "name": "City and night 24",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1324"
  },
  {
    "id": "city-night-25",
    "name": "City and night 25",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1325"
  },
  {
    "id": "city-night-26",
    "name": "City and night 26",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1326"
  },
  {
    "id": "city-night-27",
    "name": "City and night 27",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1327"
  },
  {
    "id": "city-night-28",
    "name": "City and night 28",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1328"
  },
  {
    "id": "city-night-29",
    "name": "City and night 29",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1329"
  },
  {
    "id": "city-night-30",
    "name": "City and night 30",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1330"
  },
  {
    "id": "city-night-31",
    "name": "City and night 31",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1331"
  },
  {
    "id": "city-night-32",
    "name": "City and night 32",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1332"
  },
  {
    "id": "city-night-33",
    "name": "City and night 33",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1333"
  },
  {
    "id": "city-night-34",
    "name": "City and night 34",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1334"
  },
  {
    "id": "city-night-35",
    "name": "City and night 35",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1335"
  },
  {
    "id": "city-night-36",
    "name": "City and night 36",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1336"
  },
  {
    "id": "city-night-37",
    "name": "City and night 37",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1337"
  },
  {
    "id": "city-night-38",
    "name": "City and night 38",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1338"
  },
  {
    "id": "city-night-39",
    "name": "City and night 39",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1339"
  },
  {
    "id": "city-night-40",
    "name": "City and night 40",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1340"
  },
  {
    "id": "city-night-41",
    "name": "City and night 41",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1341"
  },
  {
    "id": "city-night-42",
    "name": "City and night 42",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1342"
  },
  {
    "id": "city-night-43",
    "name": "City and night 43",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1343"
  },
  {
    "id": "city-night-44",
    "name": "City and night 44",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1344"
  },
  {
    "id": "city-night-45",
    "name": "City and night 45",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1345"
  },
  {
    "id": "city-night-46",
    "name": "City and night 46",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1346"
  },
  {
    "id": "city-night-47",
    "name": "City and night 47",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1347"
  },
  {
    "id": "city-night-48",
    "name": "City and night 48",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1348"
  },
  {
    "id": "city-night-49",
    "name": "City and night 49",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1349"
  },
  {
    "id": "city-night-50",
    "name": "City and night 50",
    "cat": "city-night",
    "url": "https://loremflickr.com/1920/1080/city,night,architecture,neon?lock=1350"
  },
  {
    "id": "space-01",
    "name": "Space 01",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1401"
  },
  {
    "id": "space-02",
    "name": "Space 02",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1402"
  },
  {
    "id": "space-03",
    "name": "Space 03",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1403"
  },
  {
    "id": "space-04",
    "name": "Space 04",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1404"
  },
  {
    "id": "space-05",
    "name": "Space 05",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1405"
  },
  {
    "id": "space-06",
    "name": "Space 06",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1406"
  },
  {
    "id": "space-07",
    "name": "Space 07",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1407"
  },
  {
    "id": "space-08",
    "name": "Space 08",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1408"
  },
  {
    "id": "space-09",
    "name": "Space 09",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1409"
  },
  {
    "id": "space-10",
    "name": "Space 10",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1410"
  },
  {
    "id": "space-11",
    "name": "Space 11",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1411"
  },
  {
    "id": "space-12",
    "name": "Space 12",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1412"
  },
  {
    "id": "space-13",
    "name": "Space 13",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1413"
  },
  {
    "id": "space-14",
    "name": "Space 14",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1414"
  },
  {
    "id": "space-15",
    "name": "Space 15",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1415"
  },
  {
    "id": "space-16",
    "name": "Space 16",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1416"
  },
  {
    "id": "space-17",
    "name": "Space 17",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1417"
  },
  {
    "id": "space-18",
    "name": "Space 18",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1418"
  },
  {
    "id": "space-19",
    "name": "Space 19",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1419"
  },
  {
    "id": "space-20",
    "name": "Space 20",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1420"
  },
  {
    "id": "space-21",
    "name": "Space 21",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1421"
  },
  {
    "id": "space-22",
    "name": "Space 22",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1422"
  },
  {
    "id": "space-23",
    "name": "Space 23",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1423"
  },
  {
    "id": "space-24",
    "name": "Space 24",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1424"
  },
  {
    "id": "space-25",
    "name": "Space 25",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1425"
  },
  {
    "id": "space-26",
    "name": "Space 26",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1426"
  },
  {
    "id": "space-27",
    "name": "Space 27",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1427"
  },
  {
    "id": "space-28",
    "name": "Space 28",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1428"
  },
  {
    "id": "space-29",
    "name": "Space 29",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1429"
  },
  {
    "id": "space-30",
    "name": "Space 30",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1430"
  },
  {
    "id": "space-31",
    "name": "Space 31",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1431"
  },
  {
    "id": "space-32",
    "name": "Space 32",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1432"
  },
  {
    "id": "space-33",
    "name": "Space 33",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1433"
  },
  {
    "id": "space-34",
    "name": "Space 34",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1434"
  },
  {
    "id": "space-35",
    "name": "Space 35",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1435"
  },
  {
    "id": "space-36",
    "name": "Space 36",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1436"
  },
  {
    "id": "space-37",
    "name": "Space 37",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1437"
  },
  {
    "id": "space-38",
    "name": "Space 38",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1438"
  },
  {
    "id": "space-39",
    "name": "Space 39",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1439"
  },
  {
    "id": "space-40",
    "name": "Space 40",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1440"
  },
  {
    "id": "space-41",
    "name": "Space 41",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1441"
  },
  {
    "id": "space-42",
    "name": "Space 42",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1442"
  },
  {
    "id": "space-43",
    "name": "Space 43",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1443"
  },
  {
    "id": "space-44",
    "name": "Space 44",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1444"
  },
  {
    "id": "space-45",
    "name": "Space 45",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1445"
  },
  {
    "id": "space-46",
    "name": "Space 46",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1446"
  },
  {
    "id": "space-47",
    "name": "Space 47",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1447"
  },
  {
    "id": "space-48",
    "name": "Space 48",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1448"
  },
  {
    "id": "space-49",
    "name": "Space 49",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1449"
  },
  {
    "id": "space-50",
    "name": "Space 50",
    "cat": "space",
    "url": "https://loremflickr.com/1920/1080/space,galaxy,stars,nebula?lock=1450"
  },
  {
    "id": "games-01",
    "name": "Video games 01",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1501"
  },
  {
    "id": "games-02",
    "name": "Video games 02",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1502"
  },
  {
    "id": "games-03",
    "name": "Video games 03",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1503"
  },
  {
    "id": "games-04",
    "name": "Video games 04",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1504"
  },
  {
    "id": "games-05",
    "name": "Video games 05",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1505"
  },
  {
    "id": "games-06",
    "name": "Video games 06",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1506"
  },
  {
    "id": "games-07",
    "name": "Video games 07",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1507"
  },
  {
    "id": "games-08",
    "name": "Video games 08",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1508"
  },
  {
    "id": "games-09",
    "name": "Video games 09",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1509"
  },
  {
    "id": "games-10",
    "name": "Video games 10",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1510"
  },
  {
    "id": "games-11",
    "name": "Video games 11",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1511"
  },
  {
    "id": "games-12",
    "name": "Video games 12",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1512"
  },
  {
    "id": "games-13",
    "name": "Video games 13",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1513"
  },
  {
    "id": "games-14",
    "name": "Video games 14",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1514"
  },
  {
    "id": "games-15",
    "name": "Video games 15",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1515"
  },
  {
    "id": "games-16",
    "name": "Video games 16",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1516"
  },
  {
    "id": "games-17",
    "name": "Video games 17",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1517"
  },
  {
    "id": "games-18",
    "name": "Video games 18",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1518"
  },
  {
    "id": "games-19",
    "name": "Video games 19",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1519"
  },
  {
    "id": "games-20",
    "name": "Video games 20",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1520"
  },
  {
    "id": "games-21",
    "name": "Video games 21",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1521"
  },
  {
    "id": "games-22",
    "name": "Video games 22",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1522"
  },
  {
    "id": "games-23",
    "name": "Video games 23",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1523"
  },
  {
    "id": "games-24",
    "name": "Video games 24",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1524"
  },
  {
    "id": "games-25",
    "name": "Video games 25",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1525"
  },
  {
    "id": "games-26",
    "name": "Video games 26",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1526"
  },
  {
    "id": "games-27",
    "name": "Video games 27",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1527"
  },
  {
    "id": "games-28",
    "name": "Video games 28",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1528"
  },
  {
    "id": "games-29",
    "name": "Video games 29",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1529"
  },
  {
    "id": "games-30",
    "name": "Video games 30",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1530"
  },
  {
    "id": "games-31",
    "name": "Video games 31",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1531"
  },
  {
    "id": "games-32",
    "name": "Video games 32",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1532"
  },
  {
    "id": "games-33",
    "name": "Video games 33",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1533"
  },
  {
    "id": "games-34",
    "name": "Video games 34",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1534"
  },
  {
    "id": "games-35",
    "name": "Video games 35",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1535"
  },
  {
    "id": "games-36",
    "name": "Video games 36",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1536"
  },
  {
    "id": "games-37",
    "name": "Video games 37",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1537"
  },
  {
    "id": "games-38",
    "name": "Video games 38",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1538"
  },
  {
    "id": "games-39",
    "name": "Video games 39",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1539"
  },
  {
    "id": "games-40",
    "name": "Video games 40",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1540"
  },
  {
    "id": "games-41",
    "name": "Video games 41",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1541"
  },
  {
    "id": "games-42",
    "name": "Video games 42",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1542"
  },
  {
    "id": "games-43",
    "name": "Video games 43",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1543"
  },
  {
    "id": "games-44",
    "name": "Video games 44",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1544"
  },
  {
    "id": "games-45",
    "name": "Video games 45",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1545"
  },
  {
    "id": "games-46",
    "name": "Video games 46",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1546"
  },
  {
    "id": "games-47",
    "name": "Video games 47",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1547"
  },
  {
    "id": "games-48",
    "name": "Video games 48",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1548"
  },
  {
    "id": "games-49",
    "name": "Video games 49",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1549"
  },
  {
    "id": "games-50",
    "name": "Video games 50",
    "cat": "games",
    "url": "https://loremflickr.com/1920/1080/gaming,video-games,console?lock=1550"
  },
  {
    "id": "movies-01",
    "name": "Movies and series 01",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1601"
  },
  {
    "id": "movies-02",
    "name": "Movies and series 02",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1602"
  },
  {
    "id": "movies-03",
    "name": "Movies and series 03",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1603"
  },
  {
    "id": "movies-04",
    "name": "Movies and series 04",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1604"
  },
  {
    "id": "movies-05",
    "name": "Movies and series 05",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1605"
  },
  {
    "id": "movies-06",
    "name": "Movies and series 06",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1606"
  },
  {
    "id": "movies-07",
    "name": "Movies and series 07",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1607"
  },
  {
    "id": "movies-08",
    "name": "Movies and series 08",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1608"
  },
  {
    "id": "movies-09",
    "name": "Movies and series 09",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1609"
  },
  {
    "id": "movies-10",
    "name": "Movies and series 10",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1610"
  },
  {
    "id": "movies-11",
    "name": "Movies and series 11",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1611"
  },
  {
    "id": "movies-12",
    "name": "Movies and series 12",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1612"
  },
  {
    "id": "movies-13",
    "name": "Movies and series 13",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1613"
  },
  {
    "id": "movies-14",
    "name": "Movies and series 14",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1614"
  },
  {
    "id": "movies-15",
    "name": "Movies and series 15",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1615"
  },
  {
    "id": "movies-16",
    "name": "Movies and series 16",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1616"
  },
  {
    "id": "movies-17",
    "name": "Movies and series 17",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1617"
  },
  {
    "id": "movies-18",
    "name": "Movies and series 18",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1618"
  },
  {
    "id": "movies-19",
    "name": "Movies and series 19",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1619"
  },
  {
    "id": "movies-20",
    "name": "Movies and series 20",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1620"
  },
  {
    "id": "movies-21",
    "name": "Movies and series 21",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1621"
  },
  {
    "id": "movies-22",
    "name": "Movies and series 22",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1622"
  },
  {
    "id": "movies-23",
    "name": "Movies and series 23",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1623"
  },
  {
    "id": "movies-24",
    "name": "Movies and series 24",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1624"
  },
  {
    "id": "movies-25",
    "name": "Movies and series 25",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1625"
  },
  {
    "id": "movies-26",
    "name": "Movies and series 26",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1626"
  },
  {
    "id": "movies-27",
    "name": "Movies and series 27",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1627"
  },
  {
    "id": "movies-28",
    "name": "Movies and series 28",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1628"
  },
  {
    "id": "movies-29",
    "name": "Movies and series 29",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1629"
  },
  {
    "id": "movies-30",
    "name": "Movies and series 30",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1630"
  },
  {
    "id": "movies-31",
    "name": "Movies and series 31",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1631"
  },
  {
    "id": "movies-32",
    "name": "Movies and series 32",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1632"
  },
  {
    "id": "movies-33",
    "name": "Movies and series 33",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1633"
  },
  {
    "id": "movies-34",
    "name": "Movies and series 34",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1634"
  },
  {
    "id": "movies-35",
    "name": "Movies and series 35",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1635"
  },
  {
    "id": "movies-36",
    "name": "Movies and series 36",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1636"
  },
  {
    "id": "movies-37",
    "name": "Movies and series 37",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1637"
  },
  {
    "id": "movies-38",
    "name": "Movies and series 38",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1638"
  },
  {
    "id": "movies-39",
    "name": "Movies and series 39",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1639"
  },
  {
    "id": "movies-40",
    "name": "Movies and series 40",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1640"
  },
  {
    "id": "movies-41",
    "name": "Movies and series 41",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1641"
  },
  {
    "id": "movies-42",
    "name": "Movies and series 42",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1642"
  },
  {
    "id": "movies-43",
    "name": "Movies and series 43",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1643"
  },
  {
    "id": "movies-44",
    "name": "Movies and series 44",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1644"
  },
  {
    "id": "movies-45",
    "name": "Movies and series 45",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1645"
  },
  {
    "id": "movies-46",
    "name": "Movies and series 46",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1646"
  },
  {
    "id": "movies-47",
    "name": "Movies and series 47",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1647"
  },
  {
    "id": "movies-48",
    "name": "Movies and series 48",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1648"
  },
  {
    "id": "movies-49",
    "name": "Movies and series 49",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1649"
  },
  {
    "id": "movies-50",
    "name": "Movies and series 50",
    "cat": "movies",
    "url": "https://loremflickr.com/1920/1080/cinema,movie,film?lock=1650"
  },
  {
    "id": "discord-01",
    "name": "Discord 01",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1701"
  },
  {
    "id": "discord-02",
    "name": "Discord 02",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1702"
  },
  {
    "id": "discord-03",
    "name": "Discord 03",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1703"
  },
  {
    "id": "discord-04",
    "name": "Discord 04",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1704"
  },
  {
    "id": "discord-05",
    "name": "Discord 05",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1705"
  },
  {
    "id": "discord-06",
    "name": "Discord 06",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1706"
  },
  {
    "id": "discord-07",
    "name": "Discord 07",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1707"
  },
  {
    "id": "discord-08",
    "name": "Discord 08",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1708"
  },
  {
    "id": "discord-09",
    "name": "Discord 09",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1709"
  },
  {
    "id": "discord-10",
    "name": "Discord 10",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1710"
  },
  {
    "id": "discord-11",
    "name": "Discord 11",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1711"
  },
  {
    "id": "discord-12",
    "name": "Discord 12",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1712"
  },
  {
    "id": "discord-13",
    "name": "Discord 13",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1713"
  },
  {
    "id": "discord-14",
    "name": "Discord 14",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1714"
  },
  {
    "id": "discord-15",
    "name": "Discord 15",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1715"
  },
  {
    "id": "discord-16",
    "name": "Discord 16",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1716"
  },
  {
    "id": "discord-17",
    "name": "Discord 17",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1717"
  },
  {
    "id": "discord-18",
    "name": "Discord 18",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1718"
  },
  {
    "id": "discord-19",
    "name": "Discord 19",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1719"
  },
  {
    "id": "discord-20",
    "name": "Discord 20",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1720"
  },
  {
    "id": "discord-21",
    "name": "Discord 21",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1721"
  },
  {
    "id": "discord-22",
    "name": "Discord 22",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1722"
  },
  {
    "id": "discord-23",
    "name": "Discord 23",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1723"
  },
  {
    "id": "discord-24",
    "name": "Discord 24",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1724"
  },
  {
    "id": "discord-25",
    "name": "Discord 25",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1725"
  },
  {
    "id": "discord-26",
    "name": "Discord 26",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1726"
  },
  {
    "id": "discord-27",
    "name": "Discord 27",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1727"
  },
  {
    "id": "discord-28",
    "name": "Discord 28",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1728"
  },
  {
    "id": "discord-29",
    "name": "Discord 29",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1729"
  },
  {
    "id": "discord-30",
    "name": "Discord 30",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1730"
  },
  {
    "id": "discord-31",
    "name": "Discord 31",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1731"
  },
  {
    "id": "discord-32",
    "name": "Discord 32",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1732"
  },
  {
    "id": "discord-33",
    "name": "Discord 33",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1733"
  },
  {
    "id": "discord-34",
    "name": "Discord 34",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1734"
  },
  {
    "id": "discord-35",
    "name": "Discord 35",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1735"
  },
  {
    "id": "discord-36",
    "name": "Discord 36",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1736"
  },
  {
    "id": "discord-37",
    "name": "Discord 37",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1737"
  },
  {
    "id": "discord-38",
    "name": "Discord 38",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1738"
  },
  {
    "id": "discord-39",
    "name": "Discord 39",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1739"
  },
  {
    "id": "discord-40",
    "name": "Discord 40",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1740"
  },
  {
    "id": "discord-41",
    "name": "Discord 41",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1741"
  },
  {
    "id": "discord-42",
    "name": "Discord 42",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1742"
  },
  {
    "id": "discord-43",
    "name": "Discord 43",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1743"
  },
  {
    "id": "discord-44",
    "name": "Discord 44",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1744"
  },
  {
    "id": "discord-45",
    "name": "Discord 45",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1745"
  },
  {
    "id": "discord-46",
    "name": "Discord 46",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1746"
  },
  {
    "id": "discord-47",
    "name": "Discord 47",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1747"
  },
  {
    "id": "discord-48",
    "name": "Discord 48",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1748"
  },
  {
    "id": "discord-49",
    "name": "Discord 49",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1749"
  },
  {
    "id": "discord-50",
    "name": "Discord 50",
    "cat": "discord",
    "url": "https://loremflickr.com/1920/1080/technology,computer,community?lock=1750"
  },
  {
    "id": "landscapes-01",
    "name": "Landscapes 01",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1801"
  },
  {
    "id": "landscapes-02",
    "name": "Landscapes 02",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1802"
  },
  {
    "id": "landscapes-03",
    "name": "Landscapes 03",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1803"
  },
  {
    "id": "landscapes-04",
    "name": "Landscapes 04",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1804"
  },
  {
    "id": "landscapes-05",
    "name": "Landscapes 05",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1805"
  },
  {
    "id": "landscapes-06",
    "name": "Landscapes 06",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1806"
  },
  {
    "id": "landscapes-07",
    "name": "Landscapes 07",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1807"
  },
  {
    "id": "landscapes-08",
    "name": "Landscapes 08",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1808"
  },
  {
    "id": "landscapes-09",
    "name": "Landscapes 09",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1809"
  },
  {
    "id": "landscapes-10",
    "name": "Landscapes 10",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1810"
  },
  {
    "id": "landscapes-11",
    "name": "Landscapes 11",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1811"
  },
  {
    "id": "landscapes-12",
    "name": "Landscapes 12",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1812"
  },
  {
    "id": "landscapes-13",
    "name": "Landscapes 13",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1813"
  },
  {
    "id": "landscapes-14",
    "name": "Landscapes 14",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1814"
  },
  {
    "id": "landscapes-15",
    "name": "Landscapes 15",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1815"
  },
  {
    "id": "landscapes-16",
    "name": "Landscapes 16",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1816"
  },
  {
    "id": "landscapes-17",
    "name": "Landscapes 17",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1817"
  },
  {
    "id": "landscapes-18",
    "name": "Landscapes 18",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1818"
  },
  {
    "id": "landscapes-19",
    "name": "Landscapes 19",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1819"
  },
  {
    "id": "landscapes-20",
    "name": "Landscapes 20",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1820"
  },
  {
    "id": "landscapes-21",
    "name": "Landscapes 21",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1821"
  },
  {
    "id": "landscapes-22",
    "name": "Landscapes 22",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1822"
  },
  {
    "id": "landscapes-23",
    "name": "Landscapes 23",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1823"
  },
  {
    "id": "landscapes-24",
    "name": "Landscapes 24",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1824"
  },
  {
    "id": "landscapes-25",
    "name": "Landscapes 25",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1825"
  },
  {
    "id": "landscapes-26",
    "name": "Landscapes 26",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1826"
  },
  {
    "id": "landscapes-27",
    "name": "Landscapes 27",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1827"
  },
  {
    "id": "landscapes-28",
    "name": "Landscapes 28",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1828"
  },
  {
    "id": "landscapes-29",
    "name": "Landscapes 29",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1829"
  },
  {
    "id": "landscapes-30",
    "name": "Landscapes 30",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1830"
  },
  {
    "id": "landscapes-31",
    "name": "Landscapes 31",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1831"
  },
  {
    "id": "landscapes-32",
    "name": "Landscapes 32",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1832"
  },
  {
    "id": "landscapes-33",
    "name": "Landscapes 33",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1833"
  },
  {
    "id": "landscapes-34",
    "name": "Landscapes 34",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1834"
  },
  {
    "id": "landscapes-35",
    "name": "Landscapes 35",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1835"
  },
  {
    "id": "landscapes-36",
    "name": "Landscapes 36",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1836"
  },
  {
    "id": "landscapes-37",
    "name": "Landscapes 37",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1837"
  },
  {
    "id": "landscapes-38",
    "name": "Landscapes 38",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1838"
  },
  {
    "id": "landscapes-39",
    "name": "Landscapes 39",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1839"
  },
  {
    "id": "landscapes-40",
    "name": "Landscapes 40",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1840"
  },
  {
    "id": "landscapes-41",
    "name": "Landscapes 41",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1841"
  },
  {
    "id": "landscapes-42",
    "name": "Landscapes 42",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1842"
  },
  {
    "id": "landscapes-43",
    "name": "Landscapes 43",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1843"
  },
  {
    "id": "landscapes-44",
    "name": "Landscapes 44",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1844"
  },
  {
    "id": "landscapes-45",
    "name": "Landscapes 45",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1845"
  },
  {
    "id": "landscapes-46",
    "name": "Landscapes 46",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1846"
  },
  {
    "id": "landscapes-47",
    "name": "Landscapes 47",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1847"
  },
  {
    "id": "landscapes-48",
    "name": "Landscapes 48",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1848"
  },
  {
    "id": "landscapes-49",
    "name": "Landscapes 49",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1849"
  },
  {
    "id": "landscapes-50",
    "name": "Landscapes 50",
    "cat": "landscapes",
    "url": "https://loremflickr.com/1920/1080/landscape,mountains,nature?lock=1850"
  },
  {
    "id": "anime-01",
    "name": "Anime 01",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1901"
  },
  {
    "id": "anime-02",
    "name": "Anime 02",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1902"
  },
  {
    "id": "anime-03",
    "name": "Anime 03",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1903"
  },
  {
    "id": "anime-04",
    "name": "Anime 04",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1904"
  },
  {
    "id": "anime-05",
    "name": "Anime 05",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1905"
  },
  {
    "id": "anime-06",
    "name": "Anime 06",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1906"
  },
  {
    "id": "anime-07",
    "name": "Anime 07",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1907"
  },
  {
    "id": "anime-08",
    "name": "Anime 08",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1908"
  },
  {
    "id": "anime-09",
    "name": "Anime 09",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1909"
  },
  {
    "id": "anime-10",
    "name": "Anime 10",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1910"
  },
  {
    "id": "anime-11",
    "name": "Anime 11",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1911"
  },
  {
    "id": "anime-12",
    "name": "Anime 12",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1912"
  },
  {
    "id": "anime-13",
    "name": "Anime 13",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1913"
  },
  {
    "id": "anime-14",
    "name": "Anime 14",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1914"
  },
  {
    "id": "anime-15",
    "name": "Anime 15",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1915"
  },
  {
    "id": "anime-16",
    "name": "Anime 16",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1916"
  },
  {
    "id": "anime-17",
    "name": "Anime 17",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1917"
  },
  {
    "id": "anime-18",
    "name": "Anime 18",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1918"
  },
  {
    "id": "anime-19",
    "name": "Anime 19",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1919"
  },
  {
    "id": "anime-20",
    "name": "Anime 20",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1920"
  },
  {
    "id": "anime-21",
    "name": "Anime 21",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1921"
  },
  {
    "id": "anime-22",
    "name": "Anime 22",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1922"
  },
  {
    "id": "anime-23",
    "name": "Anime 23",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1923"
  },
  {
    "id": "anime-24",
    "name": "Anime 24",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1924"
  },
  {
    "id": "anime-25",
    "name": "Anime 25",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1925"
  },
  {
    "id": "anime-26",
    "name": "Anime 26",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1926"
  },
  {
    "id": "anime-27",
    "name": "Anime 27",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1927"
  },
  {
    "id": "anime-28",
    "name": "Anime 28",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1928"
  },
  {
    "id": "anime-29",
    "name": "Anime 29",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1929"
  },
  {
    "id": "anime-30",
    "name": "Anime 30",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1930"
  },
  {
    "id": "anime-31",
    "name": "Anime 31",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1931"
  },
  {
    "id": "anime-32",
    "name": "Anime 32",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1932"
  },
  {
    "id": "anime-33",
    "name": "Anime 33",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1933"
  },
  {
    "id": "anime-34",
    "name": "Anime 34",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1934"
  },
  {
    "id": "anime-35",
    "name": "Anime 35",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1935"
  },
  {
    "id": "anime-36",
    "name": "Anime 36",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1936"
  },
  {
    "id": "anime-37",
    "name": "Anime 37",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1937"
  },
  {
    "id": "anime-38",
    "name": "Anime 38",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1938"
  },
  {
    "id": "anime-39",
    "name": "Anime 39",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1939"
  },
  {
    "id": "anime-40",
    "name": "Anime 40",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1940"
  },
  {
    "id": "anime-41",
    "name": "Anime 41",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1941"
  },
  {
    "id": "anime-42",
    "name": "Anime 42",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1942"
  },
  {
    "id": "anime-43",
    "name": "Anime 43",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1943"
  },
  {
    "id": "anime-44",
    "name": "Anime 44",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1944"
  },
  {
    "id": "anime-45",
    "name": "Anime 45",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1945"
  },
  {
    "id": "anime-46",
    "name": "Anime 46",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1946"
  },
  {
    "id": "anime-47",
    "name": "Anime 47",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1947"
  },
  {
    "id": "anime-48",
    "name": "Anime 48",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1948"
  },
  {
    "id": "anime-49",
    "name": "Anime 49",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1949"
  },
  {
    "id": "anime-50",
    "name": "Anime 50",
    "cat": "anime",
    "url": "https://loremflickr.com/1920/1080/anime,manga,illustration?lock=1950"
  },
  {
    "id": "gradients-01",
    "name": "Gradients 01",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2001"
  },
  {
    "id": "gradients-02",
    "name": "Gradients 02",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2002"
  },
  {
    "id": "gradients-03",
    "name": "Gradients 03",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2003"
  },
  {
    "id": "gradients-04",
    "name": "Gradients 04",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2004"
  },
  {
    "id": "gradients-05",
    "name": "Gradients 05",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2005"
  },
  {
    "id": "gradients-06",
    "name": "Gradients 06",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2006"
  },
  {
    "id": "gradients-07",
    "name": "Gradients 07",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2007"
  },
  {
    "id": "gradients-08",
    "name": "Gradients 08",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2008"
  },
  {
    "id": "gradients-09",
    "name": "Gradients 09",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2009"
  },
  {
    "id": "gradients-10",
    "name": "Gradients 10",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2010"
  },
  {
    "id": "gradients-11",
    "name": "Gradients 11",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2011"
  },
  {
    "id": "gradients-12",
    "name": "Gradients 12",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2012"
  },
  {
    "id": "gradients-13",
    "name": "Gradients 13",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2013"
  },
  {
    "id": "gradients-14",
    "name": "Gradients 14",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2014"
  },
  {
    "id": "gradients-15",
    "name": "Gradients 15",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2015"
  },
  {
    "id": "gradients-16",
    "name": "Gradients 16",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2016"
  },
  {
    "id": "gradients-17",
    "name": "Gradients 17",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2017"
  },
  {
    "id": "gradients-18",
    "name": "Gradients 18",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2018"
  },
  {
    "id": "gradients-19",
    "name": "Gradients 19",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2019"
  },
  {
    "id": "gradients-20",
    "name": "Gradients 20",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2020"
  },
  {
    "id": "gradients-21",
    "name": "Gradients 21",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2021"
  },
  {
    "id": "gradients-22",
    "name": "Gradients 22",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2022"
  },
  {
    "id": "gradients-23",
    "name": "Gradients 23",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2023"
  },
  {
    "id": "gradients-24",
    "name": "Gradients 24",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2024"
  },
  {
    "id": "gradients-25",
    "name": "Gradients 25",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2025"
  },
  {
    "id": "gradients-26",
    "name": "Gradients 26",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2026"
  },
  {
    "id": "gradients-27",
    "name": "Gradients 27",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2027"
  },
  {
    "id": "gradients-28",
    "name": "Gradients 28",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2028"
  },
  {
    "id": "gradients-29",
    "name": "Gradients 29",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2029"
  },
  {
    "id": "gradients-30",
    "name": "Gradients 30",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2030"
  },
  {
    "id": "gradients-31",
    "name": "Gradients 31",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2031"
  },
  {
    "id": "gradients-32",
    "name": "Gradients 32",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2032"
  },
  {
    "id": "gradients-33",
    "name": "Gradients 33",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2033"
  },
  {
    "id": "gradients-34",
    "name": "Gradients 34",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2034"
  },
  {
    "id": "gradients-35",
    "name": "Gradients 35",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2035"
  },
  {
    "id": "gradients-36",
    "name": "Gradients 36",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2036"
  },
  {
    "id": "gradients-37",
    "name": "Gradients 37",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2037"
  },
  {
    "id": "gradients-38",
    "name": "Gradients 38",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2038"
  },
  {
    "id": "gradients-39",
    "name": "Gradients 39",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2039"
  },
  {
    "id": "gradients-40",
    "name": "Gradients 40",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2040"
  },
  {
    "id": "gradients-41",
    "name": "Gradients 41",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2041"
  },
  {
    "id": "gradients-42",
    "name": "Gradients 42",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2042"
  },
  {
    "id": "gradients-43",
    "name": "Gradients 43",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2043"
  },
  {
    "id": "gradients-44",
    "name": "Gradients 44",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2044"
  },
  {
    "id": "gradients-45",
    "name": "Gradients 45",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2045"
  },
  {
    "id": "gradients-46",
    "name": "Gradients 46",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2046"
  },
  {
    "id": "gradients-47",
    "name": "Gradients 47",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2047"
  },
  {
    "id": "gradients-48",
    "name": "Gradients 48",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2048"
  },
  {
    "id": "gradients-49",
    "name": "Gradients 49",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2049"
  },
  {
    "id": "gradients-50",
    "name": "Gradients 50",
    "cat": "gradients",
    "url": "https://loremflickr.com/1920/1080/abstract,gradient,colorful?lock=2050"
  }
];
function levelColors(t){const item=LEVEL_GALLERY.find(x=>x.id===t);return item?.colors||["#182d5c","#7353bd"];}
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
 card.style.color=$("level-text-color")?.value||"#fff";card.style.fontFamily=$("level-font")?.value||"Arial";
 const track=card.querySelector(".rank-xp-track"),fill=card.querySelector(".rank-xp-track span"),rank=card.querySelector(":scope > strong");
 if(track)track.style.background=$("level-xp-bg-color")?.value||"#29334a";
 if(fill)fill.style.background=$("level-xp-color")?.value||"#7c8cff";
 if(rank)rank.style.color=$("level-rank-color")?.value||"#fff";
}

function renderLevelRewards(){const host=$("level-role-list");if(!host)return;host.innerHTML=levelRewardRows.length?levelRewardRows.map((r,n)=>{const role=levelRoleCatalog.find(x=>String(x.id)===r.roleId);return '<div class="level-role-item"><span><b>'+escapeHtml(role?.name||"Unknown role")+'</b><small>Unlocks at Level '+r.level+'</small></span><button type="button" data-remove-level-role="'+n+'">×</button></div>';}).join(""):'<p class="preview-note">No level rewards added.</p>';host.querySelectorAll("[data-remove-level-role]").forEach(x=>x.addEventListener("click",()=>{levelRewardRows.splice(Number(x.dataset.removeLevelRole),1);renderLevelRewards();}));}
function setMulti(id,values=[]){const el=$(id);if(!el)return;const set=new Set((values||[]).map(String));[...el.options].forEach(o=>o.selected=set.has(o.value));}
function fillLeveling(s={}){const x=s.leveling||{};$("leveling-enabled").checked=!!x.enabled;$("level-message").value=x.message||"🎉 Congratulations {user}! You reached **Level {level}**!";$("level-xp-rate").value=x.xpRate||1;$("level-xp-rate-value").textContent="×"+Number($("level-xp-rate").value).toFixed(2);$("level-cooldown").value=x.cooldown||60;$("level-stack-roles").checked=x.stackRoles!==false;$("level-remove-down").checked=!!x.removeRolesOnLevelDown;$("level-voice-xp").checked=!!x.voiceXp;$("level-reset-leave").checked=x.resetOnLeave!==false;$("level-text-color").value=x.textColor||"#ffffff";$("level-rank-color").value=x.rankColor||"#ffffff";$("level-xp-color").value=x.xpColor||"#7c8cff";$("level-xp-bg-color").value=x.xpBgColor||"#29334a";$("level-bg-color").value=x.bgColor||"#182238";$("level-font").value=x.font||"Arial";$("level-background-image").value=x.backgroundImage||"";$("level-overlay").value=x.overlay||"none";$("level-opacity").value=x.overlayOpacity??35;$("level-opacity-value").textContent=$("level-opacity").value+"%";levelRewardRows=Array.isArray(x.roleRewards)?x.roleRewards.map(r=>({roleId:String(r.roleId),level:Number(r.level)})):[];selectedLevelTemplate=x.template||"aurora";const selectedItem=LEVEL_GALLERY.find(z=>z.id===selectedLevelTemplate);document.querySelectorAll("[data-gallery-cat]").forEach(z=>z.classList.toggle("selected",z.dataset.galleryCat===(selectedItem?.cat||"gradients")));renderLevelGallery();document.querySelectorAll("[data-layout]").forEach(z=>z.classList.toggle("selected",z.dataset.layout===(x.layout||"classic")));setMulti("level-xp-include-channels",x.includeChannels);setMulti("level-xp-exclude-channels",x.excludeChannels);setMulti("level-xp-exclude-roles",x.excludeRoles);renderLevelRewards();updateLevelPreview();}
function readMulti(id){return [...($(id)?.selectedOptions||[])].map(o=>o.value);}
function readLeveling(){return {enabled:$("leveling-enabled").checked,template:selectedLevelTemplate||"aurora",layout:document.querySelector("[data-layout].selected")?.dataset.layout||"classic",textColor:$("level-text-color").value,rankColor:$("level-rank-color").value,xpColor:$("level-xp-color").value,xpBgColor:$("level-xp-bg-color").value,bgColor:$("level-bg-color").value,font:$("level-font").value,backgroundImage:$("level-background-image").value.trim(),overlay:$("level-overlay").value,overlayOpacity:Number($("level-opacity").value),message:$("level-message").value,channelId:$("level-channel").value,xpRate:Number($("level-xp-rate").value)||1,cooldown:Number($("level-cooldown").value)||60,roleRewards:levelRewardRows,stackRoles:$("level-stack-roles").checked,removeRolesOnLevelDown:$("level-remove-down").checked,voiceXp:$("level-voice-xp").checked,resetOnLeave:$("level-reset-leave").checked,includeChannels:readMulti("level-xp-include-channels"),excludeChannels:readMulti("level-xp-exclude-channels"),excludeRoles:readMulti("level-xp-exclude-roles")};}
document.querySelectorAll("[data-ltab]").forEach(x=>x.addEventListener("click",()=>{document.querySelectorAll("[data-ltab]").forEach(y=>y.classList.toggle("active",x===y));document.querySelectorAll("[data-lpanel]").forEach(y=>y.classList.toggle("hidden",y.dataset.lpanel!==x.dataset.ltab));}));

document.querySelectorAll("[data-layout]").forEach(x=>x.addEventListener("click",()=>{document.querySelectorAll("[data-layout]").forEach(y=>y.classList.toggle("selected",x===y));updateLevelPreview();}));
document.querySelectorAll("[data-gallery-cat]").forEach(x=>x.addEventListener("click",()=>{document.querySelectorAll("[data-gallery-cat]").forEach(y=>y.classList.toggle("selected",x===y));renderLevelGallery();}));
["level-text-color","level-rank-color","level-xp-color","level-xp-bg-color","level-bg-color","level-font","level-background-image","level-overlay"].forEach(x=>$(x)?.addEventListener("input",updateLevelPreview));
$("level-opacity")?.addEventListener("input",()=>{$("level-opacity-value").textContent=$("level-opacity").value+"%";updateLevelPreview();});
$("level-xp-rate")?.addEventListener("input",()=>$("level-xp-rate-value").textContent="×"+Number($("level-xp-rate").value).toFixed(2));
$("add-level-role")?.addEventListener("click",()=>{const roleId=$("level-role-select").value,level=Number($("level-role-number").value);if(!roleId||!Number.isInteger(level)||level<1)return alert("Choose a role and valid level.");if(levelRewardRows.length>=10)return alert("You can add up to 10 level rewards.");if(levelRewardRows.some(x=>x.roleId===roleId))return alert("This role is already assigned.");levelRewardRows.push({roleId,level});renderLevelRewards();});
$("save-leveling")?.addEventListener("click",async()=>{if(!selectedGuild)return;const s=$("leveling-status");s.textContent="Saving…";try{await api("/api/guilds/"+selectedGuild.id+"/settings",{method:"PUT",body:JSON.stringify({leveling:readLeveling()})});s.textContent="Leveling settings saved.";}catch(e){s.textContent=e.message;}});
$("reset-leveling")?.addEventListener("click",()=>{if(!confirm("Reset Leveling settings to defaults?"))return;fillLeveling({leveling:{}});});

function fillLogs(settings={}){
 $("logs-enabled").checked=!!settings.logsEnabled;
 const events=settings.logsEvents||{};
 document.querySelectorAll("[data-log-event]").forEach(el=>el.checked=events[el.dataset.logEvent]!==false);
}
function readLogEvents(){const out={};document.querySelectorAll("[data-log-event]").forEach(el=>out[el.dataset.logEvent]=el.checked);return out;}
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
$("save-logs")?.addEventListener("click",async()=>{
 if(!selectedGuild)return;$("logs-status").textContent="Saving…";
 try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({logsEnabled:$("logs-enabled").checked,logsChannelId:$("logs-channel").value,logsEvents:readLogEvents()})});$("logs-status").textContent="Logging settings saved.";}catch(e){$("logs-status").textContent=e.message;}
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
