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
const GALLERY_CATEGORY_LABELS={gradients:"Gradients",discord:"Discord",landscapes:"Landscapes",anime:"Anime",games:"Video games",movies:"Movies and series","city-night":"City and night",city:"City and night",space:"Space",fantasy:"Fantasy",cute:"Cute",seasons:"Seasons",uncategorized:"Uncategorized"};
function openKoyaImagePicker({inputId,previewFn,onSelect,excludeNaruto=false,title="Choose an image"}={}){
 const old=document.querySelector(".koya-gallery-backdrop");if(old)old.remove();
 const input=$(inputId);if(!input)return;
 const categoryOrder=["anime","space","fantasy","cute","seasons","city-night","games","movies","discord","landscapes","gradients","uncategorized"];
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
    "id": "aurora",
    "name": "Aurora Glow",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#182d5c",
      "#7353bd"
    ]
  },
  {
    "id": "sunset",
    "name": "Sunset",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#8e3e61",
      "#ed9a4d"
    ]
  },
  {
    "id": "midnight",
    "name": "Midnight",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#101827",
      "#34445d"
    ]
  },
  {
    "id": "emerald",
    "name": "Emerald",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#07534e",
      "#30a878"
    ]
  },
  {
    "id": "gradient-5",
    "name": "Ice Blue",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#1c3d5a",
      "#3d83a8"
    ]
  },
  {
    "id": "gradient-6",
    "name": "Rose Gold",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#6c3154",
      "#d18a72"
    ]
  },
  {
    "id": "gradient-7",
    "name": "Ocean",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#0c3e55",
      "#278c9b"
    ]
  },
  {
    "id": "gradient-8",
    "name": "Violet",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#3e286b",
      "#9878c7"
    ]
  },
  {
    "id": "gradient-9",
    "name": "Crimson",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#681d32",
      "#c14b4b"
    ]
  },
  {
    "id": "gradient-10",
    "name": "Teal",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#07534e",
      "#30a878"
    ]
  },
  {
    "id": "gradient-11",
    "name": "Amber",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#77451b",
      "#d49a39"
    ]
  },
  {
    "id": "gradient-12",
    "name": "Storm",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#202a44",
      "#63728c"
    ]
  },
  {
    "id": "gradient-13",
    "name": "Lavender",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#514078",
      "#b7a3dc"
    ]
  },
  {
    "id": "gradient-14",
    "name": "Mint",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#185b50",
      "#6bb89b"
    ]
  },
  {
    "id": "gradient-15",
    "name": "Coral",
    "cat": "gradients",
    "url": "",
    "colors": [
      "#7d3c43",
      "#e28a83"
    ]
  },
  {
    "id": "anime-11",
    "cat": "anime",
    "name": "Naruto — Naruto & Sasuke Clash",
    "url": "https://images3.alphacoders.com/122/thumb-1920-1229030.jpg"
  },
  {
    "id": "anime-12",
    "cat": "anime",
    "name": "Naruto — Sage Mode",
    "url": "https://images6.alphacoders.com/716/thumb-1920-716722.jpg"
  },
  {
    "id": "anime-13",
    "cat": "anime",
    "name": "Naruto — Naruto and Sasuke",
    "url": "https://images4.alphacoders.com/606/thumb-1920-606240.png"
  },
  {
    "id": "anime-14",
    "cat": "anime",
    "name": "Naruto — Epic Showdown",
    "url": "https://images7.alphacoders.com/473/thumb-1920-473136.jpg"
  },
  {
    "id": "anime-15",
    "cat": "anime",
    "name": "Naruto — Sasuke & Naruto",
    "url": "https://images6.alphacoders.com/944/thumb-1920-944941.jpg"
  },
  {
    "id": "anime-16",
    "cat": "anime",
    "name": "Naruto — Classic Shippuden",
    "url": "https://images6.alphacoders.com/121/thumb-1920-1210208.png"
  },
  {
    "id": "anime-27",
    "cat": "anime",
    "name": "Boruto — Boruto, Sarada & Mitsuki",
    "url": "https://images8.alphacoders.com/727/thumb-1920-727010.png"
  },
  {
    "id": "anime-28",
    "cat": "anime",
    "name": "Boruto — Next Generation Team",
    "url": "https://images2.alphacoders.com/810/thumb-1920-810463.png"
  },
  {
    "id": "anime-29",
    "cat": "anime",
    "name": "Boruto — Team Portrait",
    "url": "https://images7.alphacoders.com/818/thumb-1920-818922.png"
  },
  {
    "id": "anime-30",
    "cat": "anime",
    "name": "Boruto — Sarada, Mitsuki & Boruto",
    "url": "https://images8.alphacoders.com/122/1229414.jpg"
  },
  {
    "id": "anime-36",
    "cat": "anime",
    "name": "Boruto — Team Trio",
    "url": "https://images4.alphacoders.com/810/810333.png"
  },
  {
    "id": "gradient-16",
    "cat": "gradients",
    "name": "Arctic Blue",
    "url": "",
    "colors": [
      "#0f2027",
      "#2c5364"
    ]
  },
  {
    "id": "gradient-17",
    "cat": "gradients",
    "name": "Neon Purple",
    "url": "",
    "colors": [
      "#240046",
      "#9d4edd"
    ]
  },
  {
    "id": "gradient-18",
    "cat": "gradients",
    "name": "Ruby Red",
    "url": "",
    "colors": [
      "#3b0a0a",
      "#e63946"
    ]
  },
  {
    "id": "gradient-19",
    "cat": "gradients",
    "name": "Golden Hour",
    "url": "",
    "colors": [
      "#614a00",
      "#f6bd60"
    ]
  },
  {
    "id": "gradient-20",
    "cat": "gradients",
    "name": "Deep Ocean",
    "url": "",
    "colors": [
      "#03045e",
      "#00b4d8"
    ]
  },
  {
    "id": "gradient-21",
    "cat": "gradients",
    "name": "Lavender Mist",
    "url": "",
    "colors": [
      "#614a82",
      "#c8b6ff"
    ]
  },
  {
    "id": "gradient-22",
    "cat": "gradients",
    "name": "Forest Night",
    "url": "",
    "colors": [
      "#052e16",
      "#22c55e"
    ]
  },
  {
    "id": "gradient-23",
    "cat": "gradients",
    "name": "Pink Flame",
    "url": "",
    "colors": [
      "#831843",
      "#fb7185"
    ]
  },
  {
    "id": "gradient-24",
    "cat": "gradients",
    "name": "Silver Storm",
    "url": "",
    "colors": [
      "#232526",
      "#414345"
    ]
  },
  {
    "id": "koya-tv-01",
    "cat": "movies",
    "name": "Koya TV Background 01",
    "url": "https://cdn.koya.gg/gallery/l/tv-1505-0.jpg"
  },
  {
    "id": "koya-tv-02",
    "cat": "movies",
    "name": "Koya TV Background 02",
    "url": "https://cdn.koya.gg/gallery/l/tv-919-0.jpg"
  },
  {
    "id": "koya-tv-03",
    "cat": "movies",
    "name": "Koya TV Background 03",
    "url": "https://cdn.koya.gg/gallery/l/tv-919-1.jpg"
  },
  {
    "id": "koya-tv-04",
    "cat": "movies",
    "name": "Koya TV Background 04",
    "url": "https://cdn.koya.gg/gallery/l/tv-41469-0.jpg"
  },
  {
    "id": "koya-tv-05",
    "cat": "movies",
    "name": "Koya TV Background 05",
    "url": "https://cdn.koya.gg/gallery/l/tv-41469-1.jpg"
  },
  {
    "id": "koya-tv-06",
    "cat": "movies",
    "name": "Koya TV Background 06",
    "url": "https://cdn.koya.gg/gallery/l/tv-48450-0.jpg"
  },
  {
    "id": "koya-tv-07",
    "cat": "movies",
    "name": "Koya TV Background 07",
    "url": "https://cdn.koya.gg/gallery/l/tv-48450-1.jpg"
  },
  {
    "id": "koya-tv-08",
    "cat": "movies",
    "name": "Koya TV Background 08",
    "url": "https://cdn.koya.gg/gallery/l/tv-13615-0.jpg"
  },
  {
    "id": "koya-tv-09",
    "cat": "movies",
    "name": "Koya TV Background 09",
    "url": "https://cdn.koya.gg/gallery/l/tv-59698-0.jpg"
  },
  {
    "id": "koya-tv-10",
    "cat": "movies",
    "name": "Koya TV Background 10",
    "url": "https://cdn.koya.gg/gallery/l/tv-63451-0.jpg"
  },
  {
    "id": "koya-tv-11",
    "cat": "movies",
    "name": "Koya TV Background 11",
    "url": "https://cdn.koya.gg/gallery/l/tv-63451-1.jpg"
  },
  {
    "id": "koya-tv-12",
    "cat": "movies",
    "name": "Koya TV Background 12",
    "url": "https://cdn.koya.gg/gallery/l/tv-40-0.jpg"
  },
  {
    "id": "koya-tv-13",
    "cat": "movies",
    "name": "Koya TV Background 13",
    "url": "https://cdn.koya.gg/gallery/l/tv-2071-0.jpg"
  },
  {
    "id": "koya-tv-14",
    "cat": "movies",
    "name": "Koya TV Background 14",
    "url": "https://cdn.koya.gg/gallery/l/tv-1536-0.jpg"
  },
  {
    "id": "koya-tv-15",
    "cat": "movies",
    "name": "Koya TV Background 15",
    "url": "https://cdn.koya.gg/gallery/l/tv-2368-0.jpg"
  },
  {
    "id": "koya-tv-16",
    "cat": "movies",
    "name": "Koya TV Background 16",
    "url": "https://cdn.koya.gg/gallery/l/tv-69956-0.jpg"
  },
  {
    "id": "koya-tv-17",
    "cat": "movies",
    "name": "Koya TV Background 17",
    "url": "https://cdn.koya.gg/gallery/l/tv-69956-1.jpg"
  },
  {
    "id": "koya-tv-18",
    "cat": "movies",
    "name": "Koya TV Background 18",
    "url": "https://cdn.koya.gg/gallery/l/tv-1121-0.jpg"
  },
  {
    "id": "koya-tv-19",
    "cat": "movies",
    "name": "Koya TV Background 19",
    "url": "https://cdn.koya.gg/gallery/l/tv-1925-0.jpg"
  },
  {
    "id": "koya-tv-20",
    "cat": "movies",
    "name": "Koya TV Background 20",
    "url": "https://cdn.koya.gg/gallery/l/tv-1925-1.jpg"
  },
  {
    "id": "koya-tv-21",
    "cat": "movies",
    "name": "Koya TV Background 21",
    "url": "https://cdn.koya.gg/gallery/l/tv-1925-2.jpg"
  },
  {
    "id": "koya-tv-22",
    "cat": "movies",
    "name": "Koya TV Background 22",
    "url": "https://cdn.koya.gg/gallery/l/tv-5193-0.jpg"
  },
  {
    "id": "koya-tv-23",
    "cat": "movies",
    "name": "Koya TV Background 23",
    "url": "https://cdn.koya.gg/gallery/l/tv-5193-1.jpg"
  },
  {
    "id": "koya-tv-24",
    "cat": "movies",
    "name": "Koya TV Background 24",
    "url": "https://cdn.koya.gg/gallery/l/tv-18260-0.jpg"
  },
  {
    "id": "koya-tv-25",
    "cat": "movies",
    "name": "Koya TV Background 25",
    "url": "https://cdn.koya.gg/gallery/l/tv-4201-0.jpg"
  },
  {
    "id": "koya-tv-26",
    "cat": "movies",
    "name": "Koya TV Background 26",
    "url": "https://cdn.koya.gg/gallery/l/4v5PlEx.png"
  },
  {
    "id": "koya-tv-27",
    "cat": "movies",
    "name": "Koya TV Background 27",
    "url": "https://cdn.koya.gg/gallery/l/QGSWT4q.png"
  },
  {
    "id": "koya-tv-28",
    "cat": "movies",
    "name": "Koya TV Background 28",
    "url": "https://cdn.koya.gg/gallery/l/3xI0aVb.png"
  },
  {
    "id": "koya-tv-29",
    "cat": "movies",
    "name": "Koya TV Background 29",
    "url": "https://cdn.koya.gg/gallery/l/lSXOQjH.png"
  },
  {
    "id": "koya-tv-30",
    "cat": "movies",
    "name": "Koya TV Background 30",
    "url": "https://cdn.koya.gg/gallery/l/sNrWxCp.png"
  },
  {
    "id": "koya-tv-31",
    "cat": "movies",
    "name": "Koya TV Background 31",
    "url": "https://cdn.koya.gg/gallery/l/crlzg5p.png"
  },
  {
    "id": "koya-tv-32",
    "cat": "movies",
    "name": "Koya TV Background 32",
    "url": "https://cdn.koya.gg/gallery/l/6KFaTNc.png"
  },
  {
    "id": "koya-landscape-01",
    "cat": "landscapes",
    "name": "Koya Landscape 01",
    "url": "https://cdn.koya.gg/gallery/l/wh-z8odwg.jpg"
  },
  {
    "id": "koya-landscape-02",
    "cat": "landscapes",
    "name": "Koya Landscape 02",
    "url": "https://cdn.koya.gg/gallery/l/wh-285e6x.jpg"
  },
  {
    "id": "koya-landscape-03",
    "cat": "landscapes",
    "name": "Koya Landscape 03",
    "url": "https://cdn.koya.gg/gallery/l/wh-r2g7rm.jpg"
  },
  {
    "id": "koya-landscape-04",
    "cat": "landscapes",
    "name": "Koya Landscape 04",
    "url": "https://cdn.koya.gg/gallery/l/wh-n65epw.jpg"
  },
  {
    "id": "koya-landscape-05",
    "cat": "landscapes",
    "name": "Koya Landscape 05",
    "url": "https://cdn.koya.gg/gallery/l/wh-72rd8e.jpg"
  },
  {
    "id": "koya-landscape-06",
    "cat": "landscapes",
    "name": "Koya Landscape 06",
    "url": "https://cdn.koya.gg/gallery/l/wh-dgzj9o.jpg"
  },
  {
    "id": "koya-landscape-07",
    "cat": "landscapes",
    "name": "Koya Landscape 07",
    "url": "https://cdn.koya.gg/gallery/l/wh-l8vp7y.jpg"
  },
  {
    "id": "koya-landscape-08",
    "cat": "landscapes",
    "name": "Koya Landscape 08",
    "url": "https://cdn.koya.gg/gallery/l/wh-e7kpl8.jpg"
  },
  {
    "id": "koya-landscape-09",
    "cat": "landscapes",
    "name": "Koya Landscape 09",
    "url": "https://cdn.koya.gg/gallery/l/wh-z8wxyy.jpg"
  },
  {
    "id": "koya-landscape-10",
    "cat": "landscapes",
    "name": "Koya Landscape 10",
    "url": "https://cdn.koya.gg/gallery/l/wh-13mk9v.jpg"
  },
  {
    "id": "koya-landscape-11",
    "cat": "landscapes",
    "name": "Koya Landscape 11",
    "url": "https://cdn.koya.gg/gallery/l/wh-5g22q5.jpg"
  },
  {
    "id": "koya-landscape-12",
    "cat": "landscapes",
    "name": "Koya Landscape 12",
    "url": "https://cdn.koya.gg/gallery/l/wh-0qo2r4.jpg"
  },
  {
    "id": "koya-landscape-13",
    "cat": "landscapes",
    "name": "Koya Landscape 13",
    "url": "https://cdn.koya.gg/gallery/l/wh-x6pl9v.jpg"
  },
  {
    "id": "koya-landscape-14",
    "cat": "landscapes",
    "name": "Koya Landscape 14",
    "url": "https://cdn.koya.gg/gallery/l/wh-dp19wl.jpg"
  },
  {
    "id": "koya-landscape-15",
    "cat": "landscapes",
    "name": "Koya Landscape 15",
    "url": "https://cdn.koya.gg/gallery/l/wh-2yxp16.jpg"
  },
  {
    "id": "koya-landscape-16",
    "cat": "landscapes",
    "name": "Koya Landscape 16",
    "url": "https://cdn.koya.gg/gallery/l/wh-x8z9yo.jpg"
  },
  {
    "id": "koya-landscape-17",
    "cat": "landscapes",
    "name": "Koya Landscape 17",
    "url": "https://cdn.koya.gg/gallery/l/wh-6oxgp6.jpg"
  },
  {
    "id": "koya-landscape-18",
    "cat": "landscapes",
    "name": "Koya Landscape 18",
    "url": "https://cdn.koya.gg/gallery/l/wh-967zyk.jpg"
  },
  {
    "id": "koya-landscape-19",
    "cat": "landscapes",
    "name": "Koya Landscape 19",
    "url": "https://cdn.koya.gg/gallery/l/wh-k7jmg6.jpg"
  },
  {
    "id": "koya-landscape-20",
    "cat": "landscapes",
    "name": "Koya Landscape 20",
    "url": "https://cdn.koya.gg/gallery/l/wh-r7zm17.jpg"
  },
  {
    "id": "koya-landscape-21",
    "cat": "landscapes",
    "name": "Koya Landscape 21",
    "url": "https://cdn.koya.gg/gallery/l/wh-4lgz32.jpg"
  },
  {
    "id": "koya-landscape-22",
    "cat": "landscapes",
    "name": "Koya Landscape 22",
    "url": "https://cdn.koya.gg/gallery/l/wh-j3qq15.jpg"
  },
  {
    "id": "koya-landscape-23",
    "cat": "landscapes",
    "name": "Koya Landscape 23",
    "url": "https://cdn.koya.gg/gallery/l/wh-8ovykj.jpg"
  },
  {
    "id": "koya-landscape-24",
    "cat": "landscapes",
    "name": "Koya Landscape 24",
    "url": "https://cdn.koya.gg/gallery/l/wh-p8gp83.jpg"
  },
  {
    "id": "koya-landscape-25",
    "cat": "landscapes",
    "name": "Koya Landscape 25",
    "url": "https://cdn.koya.gg/gallery/l/wh-2yoo1m.jpg"
  },
  {
    "id": "koya-landscape-26",
    "cat": "landscapes",
    "name": "Koya Landscape 26",
    "url": "https://cdn.koya.gg/gallery/l/wh-l8v3ey.jpg"
  },
  {
    "id": "koya-landscape-27",
    "cat": "landscapes",
    "name": "Koya Landscape 27",
    "url": "https://cdn.koya.gg/gallery/l/wh-3lp2md.jpg"
  },
  {
    "id": "koya-landscape-28",
    "cat": "landscapes",
    "name": "Koya Landscape 28",
    "url": "https://cdn.koya.gg/gallery/l/wh-ey7prw.jpg"
  },
  {
    "id": "koya-landscape-29",
    "cat": "landscapes",
    "name": "Koya Landscape 29",
    "url": "https://cdn.koya.gg/gallery/l/wh-rd7drw.jpg"
  },
  {
    "id": "koya-landscape-30",
    "cat": "landscapes",
    "name": "Koya Landscape 30",
    "url": "https://cdn.koya.gg/gallery/l/wh-z8p9rj.jpg"
  },
  {
    "id": "koya-landscape-31",
    "cat": "landscapes",
    "name": "Koya Landscape 31",
    "url": "https://cdn.koya.gg/gallery/l/wh-z887yw.jpg"
  },
  {
    "id": "koya-landscape-32",
    "cat": "landscapes",
    "name": "Koya Landscape 32",
    "url": "https://cdn.koya.gg/gallery/l/wh-yxgmll.jpg"
  },
  {
    "id": "koya-landscape-33",
    "cat": "landscapes",
    "name": "Koya Landscape 33",
    "url": "https://cdn.koya.gg/gallery/l/wh-wqery6.jpg"
  },
  {
    "id": "koya-landscape-34",
    "cat": "landscapes",
    "name": "Koya Landscape 34",
    "url": "https://cdn.koya.gg/gallery/l/wh-kx98xd.jpg"
  },
  {
    "id": "koya-landscape-35",
    "cat": "landscapes",
    "name": "Koya Landscape 35",
    "url": "https://cdn.koya.gg/gallery/l/es49qwK.png"
  },
  {
    "id": "koya-landscape-36",
    "cat": "landscapes",
    "name": "Koya Landscape 36",
    "url": "https://cdn.koya.gg/gallery/l/UBITUg8.png"
  },
  {
    "id": "koya-landscape-37",
    "cat": "landscapes",
    "name": "Koya Landscape 37",
    "url": "https://cdn.koya.gg/gallery/l/y06fE4T.png"
  },
  {
    "id": "koya-landscape-38",
    "cat": "landscapes",
    "name": "Koya Landscape 38",
    "url": "https://cdn.koya.gg/gallery/l/vbOPkZ4.png"
  },
  {
    "id": "koya-landscape-39",
    "cat": "landscapes",
    "name": "Koya Landscape 39",
    "url": "https://cdn.koya.gg/gallery/l/W26rNNb.png"
  },
  {
    "id": "koya-landscape-40",
    "cat": "landscapes",
    "name": "Koya Landscape 40",
    "url": "https://cdn.koya.gg/gallery/l/Tb6TAxv.png"
  },
  {
    "id": "koya-landscape-41",
    "cat": "landscapes",
    "name": "Koya Landscape 41",
    "url": "https://cdn.koya.gg/gallery/l/QU8KLOr.png"
  },
  {
    "id": "koya-landscape-42",
    "cat": "landscapes",
    "name": "Koya Landscape 42",
    "url": "https://cdn.koya.gg/gallery/l/QJxbHmj.png"
  },
  {
    "id": "koya-landscape-43",
    "cat": "landscapes",
    "name": "Koya Landscape 43",
    "url": "https://cdn.koya.gg/gallery/l/vk12Jhq.png"
  },
  {
    "id": "koya-landscape-44",
    "cat": "landscapes",
    "name": "Koya Landscape 44",
    "url": "https://cdn.koya.gg/gallery/l/jh0brcw.png"
  },
  {
    "id": "koya-landscape-45",
    "cat": "landscapes",
    "name": "Koya Landscape 45",
    "url": "https://cdn.koya.gg/gallery/l/e7wNTbc.png"
  },
  {
    "id": "koya-landscape-46",
    "cat": "landscapes",
    "name": "Koya Landscape 46",
    "url": "https://cdn.koya.gg/gallery/l/epBvRPS.png"
  },
  {
    "id": "koya-landscape-47",
    "cat": "landscapes",
    "name": "Koya Landscape 47",
    "url": "https://cdn.koya.gg/gallery/l/GXyyG2d.png"
  },
  {
    "id": "koya-landscape-48",
    "cat": "landscapes",
    "name": "Koya Landscape 48",
    "url": "https://cdn.koya.gg/gallery/l/PZb54xG.png"
  },
  {
    "id": "koya-gradient-blurple",
    "cat": "gradients",
    "name": "Koya — Blurple Gradient",
    "url": "https://cdn.koya.gg/gallery/l/gradient-blurple.png"
  },
  {
    "id": "koya-wh-vmoj8p",
    "cat": "landscapes",
    "name": "Koya Landscape — Vmoj8p",
    "url": "https://cdn.koya.gg/gallery/l/wh-vmoj8p.webp"
  },
  {
    "id": "koya-st-1245620",
    "cat": "uncategorized",
    "name": "Koya Background — ST 1245620",
    "url": "https://cdn.koya.gg/gallery/l/st-1245620-0.webp"
  },
  {
    "id": "koya-egwxhte",
    "cat": "uncategorized",
    "name": "Koya Background — Egwxhte",
    "url": "https://cdn.koya.gg/gallery/l/Egwxhte.webp"
  },
  {
    "id": "space-earth",
    "cat": "space",
    "name": "Space — Earth From Orbit",
    "url": "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=1920&q=85"
  },
  {
    "id": "space-blue-planet",
    "cat": "space",
    "name": "Space — Blue Planet",
    "url": "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1920&q=85"
  },
  {
    "id": "fantasy-misty-forest",
    "cat": "fantasy",
    "name": "Fantasy — Misty Forest",
    "url": "https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1920&q=85"
  },
  {
    "id": "fantasy-mountain-lake",
    "cat": "fantasy",
    "name": "Fantasy — Mountain Lake",
    "url": "https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1920&q=85"
  },
  {
    "id": "cute-orange-cat",
    "cat": "cute",
    "name": "Cute — Orange Cat",
    "url": "https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=1920&q=85"
  },
  {
    "id": "cute-cat-portrait",
    "cat": "cute",
    "name": "Cute — Cat Portrait",
    "url": "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=1920&q=85"
  },
  {
    "id": "season-autumn",
    "cat": "seasons",
    "name": "Seasons — Autumn",
    "url": "https://images.unsplash.com/photo-1501973801540-537f08ccae7b?auto=format&fit=crop&w=1920&q=85"
  },
  {
    "id": "season-golden-sunset",
    "cat": "seasons",
    "name": "Seasons — Golden Sunset",
    "url": "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1920&q=85"
  },
  {
    "id": "city-night-skyline",
    "cat": "city-night",
    "name": "City and night — Night Skyline",
    "url": "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1920&q=85"
  },
  {
    "id": "city-night-lights",
    "cat": "city-night",
    "name": "City and night — City Lights",
    "url": "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1920&q=85"
  },
  {
    "id": "games-gaming-setup",
    "cat": "games",
    "name": "Video games — Gaming Setup",
    "url": "https://images.unsplash.com/photo-1593305841991-05c297ba4575?auto=format&fit=crop&w=1920&q=85"
  },
  {
    "id": "games-esports",
    "cat": "games",
    "name": "Video games — Esports Arena",
    "url": "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1920&q=85"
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
