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
   const icon=g.icon?`https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=96`:"";
   const status=!g.canManage?"NO MANAGE PERMISSION":(g.botPresent?"BOT CONNECTED":"BOT NOT ADDED");
   const action=!g.canManage?'<span class="guild-action muted">No access</span>':('<button class="guild-action manage-guild" type="button">Open Dashboard <span>→</span></button>'+(!g.botPresent?'<button class="guild-action add-guild" type="button">Add Bot <span>↗</span></button>':''));
   return `<article class="guild-card ${g.canManage?"":"guild-unavailable"}" data-guild-card="${g.id}"><div class="guild-icon">${icon?`<img src="${icon}" alt="">`:escapeHtml(g.name.slice(0,2).toUpperCase())}</div><div class="guild-info"><b>${escapeHtml(g.name)}</b><small>${status}</small></div>${action}</article>`;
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
function readDynamicDesign(){return {showAvatar:$("dynamic-show-avatar")?.checked!==false,showUsername:$("dynamic-show-username")?.checked!==false,showWelcomeText:$("dynamic-show-welcome-text")?.checked!==false,showMemberCount:$("dynamic-show-member-count")?.checked!==false,avatarX:alignmentX($("dynamic-align-avatar")?.value),avatarY:24,usernameX:alignmentX($("dynamic-align-username")?.value),usernameY:51,welcomeX:alignmentX($("dynamic-align-welcome")?.value),welcomeY:66,memberCountX:alignmentX($("dynamic-align-member-count")?.value),memberCountY:81};}
function fillDynamicDesign(d={}){for(const [id,key] of [["dynamic-show-avatar","showAvatar"],["dynamic-show-username","showUsername"],["dynamic-show-welcome-text","showWelcomeText"],["dynamic-show-member-count","showMemberCount"]])if($(id))$(id).checked=d[key]!==false;for(const [id,key] of [["dynamic-align-avatar","avatarX"],["dynamic-align-username","usernameX"],["dynamic-align-welcome","welcomeX"],["dynamic-align-member-count","memberCountX"]])if($(id)){const x=Number(d[key]??50);$(id).value=x<36?"left":x>64?"right":"center";}}
function updateDynamicEditorPreview(){const val=id=>$(id)?.value,show=id=>$(id)?.checked!==false,preview=$("dynamic-editor-preview");if(!preview)return;const bg=(val("welcome-dynamic-background")||"").trim(),ok=/^https?:\/\//i.test(bg);preview.style.backgroundImage=ok?"linear-gradient(90deg,#050a1940,#050a1940),url("+JSON.stringify(bg)+")":"linear-gradient(120deg,#243c63,#4267a6 55%,#17243a)";const sh=$("dynamic-editor-shape"),type=val("dynamic-shape-type")||"none",sz=Number(val("dynamic-shape-size"))||180;sh.style.display=type==="none"?"none":"block";sh.style.width=sz/12+"%";sh.style.height=sz/12+"%";sh.style.left=(Number(val("dynamic-shape-x"))||15)+"%";sh.style.top=(Number(val("dynamic-shape-y"))||50)+"%";sh.style.background=val("dynamic-shape-color")||"#5865f2";sh.style.borderRadius=type==="circle"?"50%":type==="rounded"?"18px":"0";
const place=(id,key,dy)=>{const el=$(id);el.style.display=show("dynamic-show-"+key)?"block":"none";el.style.left=(Number(val("dynamic-"+key+"-x"))||50)+"%";el.style.top=(Number(val("dynamic-"+key+"-y"))||dy)+"%";};place("dynamic-editor-avatar","avatar",34);$("dynamic-editor-avatar").style.width=(Number(val("dynamic-avatar-size"))||164)/12+"%";$("dynamic-editor-avatar").style.borderRadius=val("dynamic-avatar-shape")==="circle"?"50%":val("dynamic-avatar-shape")==="rounded"?"18px":"0";place("dynamic-editor-main","display-name",70);$("dynamic-editor-main").style.fontSize=(Number(val("dynamic-display-name-size"))||48)/3+"px";place("dynamic-editor-username","username",82);$("dynamic-editor-username").style.fontSize=(Number(val("dynamic-username-size"))||24)/3+"px";place("dynamic-editor-server-name","server-name",12);$("dynamic-editor-server-name").textContent=selectedGuild?.name||"Your Server";$("dynamic-editor-server-name").style.fontSize=(Number(val("dynamic-server-name-size"))||30)/3+"px";place("dynamic-editor-server-icon","server-icon",12);$("dynamic-editor-server-icon").style.width=(Number(val("dynamic-server-icon-size"))||72)/12+"%";place("dynamic-editor-count","member-count",92);$("dynamic-editor-count").style.fontSize=(Number(val("dynamic-member-count-size"))||22)/3+"px";const render=v=>String(v||"").replace(/\$\{userdisplayname\}/g,"New Member").replace(/\$\{username\}/g,"NewMember").replace(/\$\{guildname\}/g,selectedGuild?.name||"Your Server").replace(/\$\{guildmembercount\}/g,String(selectedGuild?.memberCount||1));$("dynamic-editor-main").textContent=render(val("dynamic-main-text")||"New Member");$("dynamic-editor-username").textContent=render("$"+"{username}");$("dynamic-editor-subtitle").textContent=render(val("dynamic-subtitle")||"Welcome to "+"$"+"{guildname}");$("dynamic-editor-count").textContent=render(val("dynamic-count-text")||"MEMBER #"+"$"+"{guildmembercount}");["dynamic-editor-main","dynamic-editor-username","dynamic-editor-server-name","dynamic-editor-subtitle","dynamic-editor-count"].forEach(id=>{const el=$(id);el.style.color=val("dynamic-text-color")||"#fff";el.style.textAlign=val("dynamic-text-align")||"center";el.style.fontFamily=val("dynamic-font-family")||"sans-serif";});renderCustomLayerPreview();}
 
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

function updateDynamicImagePreview(){const panel=$("welcome-dynamic-preview");if(!panel)return;const enabled=!!$("welcome-dynamic-enabled")?.checked;panel.classList.toggle("hidden",!enabled);if(!enabled)return;const bg=($("welcome-dynamic-background")?.value||$("welcome-image")?.value||"").trim(),safeBg=bg.startsWith("http://")||bg.startsWith("https://");panel.style.aspectRatio="16 / 9";panel.style.minHeight="0";panel.style.padding="0";panel.style.backgroundImage=safeBg?"linear-gradient(90deg,rgba(5,10,25,.42),rgba(5,10,25,.18)),url("+JSON.stringify(bg)+")":"linear-gradient(120deg,#243c63,#4267a6 55%,#17243a)";const d=readDynamicDesign(),place=(selector,on,x,y)=>{const el=panel.querySelector(selector);if(!el)return;el.style.position="absolute";el.style.display=on===false?"none":"block";el.style.left=x+"%";el.style.top=y+"%";el.style.transform="translate(-50%,-50%)";};place(".dynamic-preview-avatar",d.showAvatar,d.avatarX,24);place(".dynamic-preview-name",d.showUsername,d.usernameX,51);place(".dynamic-preview-welcome",d.showWelcomeText,d.welcomeX,66);place(".dynamic-preview-count",d.showMemberCount,d.memberCountX,81);const av=panel.querySelector(".dynamic-preview-avatar");if(av){av.src=welcomePreviewAvatarUrl;av.style.width="9%";av.style.height="auto";}const nm=panel.querySelector(".dynamic-preview-name");if(nm)nm.textContent="NewMember";const ct=panel.querySelector(".dynamic-preview-count");if(ct)ct.textContent="MEMBER #"+(selectedGuild?.memberCount||1);}
function updateGoodbyeImagePreview(){const panel=$("goodbye-dynamic-preview");if(!panel)return;const enabled=!!$("goodbye-dynamic-enabled")?.checked;panel.classList.toggle("hidden",!enabled);if(!enabled)return;const bg=($("goodbye-dynamic-background")?.value||$("goodbye-image")?.value||"").trim(),safeBg=bg.startsWith("http://")||bg.startsWith("https://");panel.style.aspectRatio="16 / 9";panel.style.minHeight="0";panel.style.padding="0";panel.style.backgroundImage=safeBg?"linear-gradient(90deg,rgba(5,10,25,.42),rgba(5,10,25,.18)),url("+JSON.stringify(bg)+")":"linear-gradient(120deg,#243c63,#4267a6 55%,#17243a)";const d=readGoodbyeDesign(),place=(selector,on,x,y)=>{const el=panel.querySelector(selector);if(!el)return;el.style.position="absolute";el.style.display=on===false?"none":"block";el.style.left=x+"%";el.style.top=y+"%";el.style.transform="translate(-50%,-50%)";};place(".dynamic-preview-avatar",d.showAvatar,d.avatarX,24);place(".dynamic-preview-name",d.showUsername,d.usernameX,51);place(".dynamic-preview-welcome",d.showWelcomeText,d.welcomeX,66);place(".dynamic-preview-count",d.showMemberCount,d.memberCountX,81);const av=panel.querySelector(".dynamic-preview-avatar");if(av){av.src=welcomePreviewAvatarUrl;av.style.width="9%";av.style.height="auto";}const nm=panel.querySelector(".dynamic-preview-name");if(nm)nm.textContent="NewMember";const hd=panel.querySelector(".dynamic-preview-welcome");if(hd)hd.textContent="GOODBYE FROM THE SERVER";const ct=panel.querySelector(".dynamic-preview-count");if(ct)ct.textContent="MEMBER #"+(selectedGuild?.memberCount||1);}

function bindGalleryImageFallbacks(root,category){
 if(!root)return;
 const claimedFallbacks=new Set();
 // Keep fallbacks inside the selected category and use real wallpaper/photo hosts.
 const pool=LEVEL_GALLERY.filter(x=>x.cat===category&&x.url&&x.url.startsWith("https://"));
 root.querySelectorAll('img[data-gallery-image]').forEach(img=>{
  const item=LEVEL_GALLERY.find(x=>x.id===img.dataset.galleryImage);if(!item)return;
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
function renderSharedImagePicker(hostId,inputId,previewFn){
 const host=$(hostId);if(!host)return;const cat=host.querySelector("[data-shared-cat].selected")?.dataset.sharedCat||"anime",grid=host.querySelector(".shared-gallery-grid");if(!grid)return;
 const selectedUrl=($(inputId)?.value||"").trim(),used=new Set(),items=LEVEL_GALLERY.filter(x=>x.cat===cat&&x.url&&!used.has(x.url)&&used.add(x.url)).slice(0,60);
 grid.innerHTML=items.map(x=>{const selected=selectedUrl===x.url;return '<button type="button" class="shared-gallery-image'+(selected?' selected':'')+'" data-shared-image="'+x.id+'" title="'+escapeHtml(x.name)+'"><span class="shared-gallery-art"><img data-gallery-image="'+x.id+'" src="'+x.url+'" alt="'+escapeHtml(x.name)+'" loading="lazy"></span><span class="shared-gallery-label">'+escapeHtml(x.name)+'</span><small class="shared-gallery-select">'+(selected?'✓ Selected':'Select Image')+'</small></button>';}).join("");
 bindGalleryImageFallbacks(grid,cat);
 grid.querySelectorAll("[data-shared-image]").forEach(btn=>btn.addEventListener("click",()=>{const item=LEVEL_GALLERY.find(x=>x.id===btn.dataset.sharedImage);$(inputId).value=btn.querySelector("img")?.getAttribute("src")||item?.url||"";const bgId=inputId==="welcome-image"?"welcome-dynamic-background":inputId==="goodbye-image"?"goodbye-dynamic-background":null;if(bgId&&$(bgId))$(bgId).value=$(inputId).value;grid.querySelectorAll("button").forEach(x=>{const active=x===btn;x.classList.toggle("selected",active);const label=x.querySelector(".shared-gallery-select");if(label)label.textContent=active?"✓ Selected":"Select Image";});previewFn();updateDynamicImagePreview();updateGoodbyeImagePreview();}));
 host.querySelectorAll("[data-shared-cat]").forEach(btn=>btn.onclick=()=>{host.querySelectorAll("[data-shared-cat]").forEach(x=>x.classList.toggle("selected",x===btn));renderSharedImagePicker(hostId,inputId,previewFn);});
}

function fillWelcomeEmbedFields(config={}) {
 renderSharedImagePicker('welcome-image-gallery','welcome-image',updateWelcomePreview);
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

function readGoodbyeDesign(){return {showAvatar:$("goodbye-show-avatar")?.checked!==false,showUsername:$("goodbye-show-username")?.checked!==false,showWelcomeText:$("goodbye-show-welcome-text")?.checked!==false,showMemberCount:$("goodbye-show-member-count")?.checked!==false,avatarX:alignmentX($("goodbye-align-avatar")?.value),avatarY:24,usernameX:alignmentX($("goodbye-align-username")?.value),usernameY:51,welcomeX:alignmentX($("goodbye-align-welcome")?.value),welcomeY:66,memberCountX:alignmentX($("goodbye-align-member-count")?.value),memberCountY:81};}
function fillGoodbyeFields(config={}){renderSharedImagePicker('goodbye-image-gallery','goodbye-image',updateGoodbyePreview);const map={"goodbye-image":config.image||"","goodbye-thumbnail":config.thumbnail||"","goodbye-color":config.color||"#5865F2","goodbye-footer":config.footer||"","goodbye-footer-icon":config.footerIcon||"","goodbye-dynamic-background":config.dynamicImageBackground||config.image||""};for(const [id,value] of Object.entries(map))if($(id))$(id).value=value;$("goodbye-dynamic-enabled").checked=!!config.dynamicImageEnabled;const d=config.dynamicImageDesign||{};for(const [id,key] of [["goodbye-show-avatar","showAvatar"],["goodbye-show-username","showUsername"],["goodbye-show-welcome-text","showWelcomeText"],["goodbye-show-member-count","showMemberCount"]])$(id).checked=d[key]!==false;for(const [id,key] of [["goodbye-align-avatar","avatarX"],["goodbye-align-username","usernameX"],["goodbye-align-welcome","welcomeX"],["goodbye-align-member-count","memberCountX"]]){const x=Number(d[key]??50);$(id).value=x<36?"left":x>64?"right":"center";}updateGoodbyePreview();updateGoodbyeImagePreview();}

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
 $("dm-welcome-image").value=cfg.image||"";$("dm-welcome-thumbnail").value=cfg.thumbnail||"";$("dm-welcome-footer").value=cfg.footer||"";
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
    "id": "anime-01",
    "cat": "anime",
    "name": "Demon Slayer — Tanjiro",
    "url": "https://images.wallpapersden.com/image/download/demon-slayer-tanjirou-kamado_a2tsa2uUmZqaraWkpJRnamtlrWZpaWU.jpg"
  },
  {
    "id": "anime-02",
    "cat": "anime",
    "name": "Demon Slayer — Nezuko",
    "url": "https://images.wallpapersden.com/image/download/nezuko-demon-slayer_bGllZWqUmZqaraWkpJRmbmdlrWZlbWU.jpg"
  },
  {
    "id": "anime-03",
    "cat": "anime",
    "name": "Demon Slayer — Rengoku",
    "url": "https://images.wallpapersden.com/image/download/kyojuro-rengoku-demon-slayer_a21oaWmUmZqaraWkpJRmbmdlrWZlbWU.jpg"
  },
  {
    "id": "anime-04",
    "cat": "anime",
    "name": "Demon Slayer — Shinobu",
    "url": "https://images.wallpapersden.com/image/download/demon-slayer-shinobu-minimalist_bGtoaG2UmZqaraWkpJRmbmdlrWZlbWU.jpg"
  },
  {
    "id": "anime-05",
    "cat": "anime",
    "name": "Demon Slayer — Giyu",
    "url": "https://images.wallpapersden.com/image/download/giyuu-tomioka-demon-slayer_bGZqZ2uUmZqaraWkpJRmbmdlrWZlbWU.jpg"
  },
  {
    "id": "anime-06",
    "cat": "anime",
    "name": "Demon Slayer — Rui",
    "url": "https://images.wallpapersden.com/image/download/demon-slayer-rui_a21oammUmZqaraWkpJRmbmdlrWZlbWU.jpg"
  },
  {
    "id": "anime-07",
    "cat": "anime",
    "name": "Demon Slayer — Team",
    "url": "https://images.wallpapersden.com/image/download/demon-slayer-team_a2xpbWeUmZqaraWkpJRmbmdlrWZlbWU.jpg"
  },
  {
    "id": "anime-08",
    "cat": "anime",
    "name": "Demon Slayer — Akaza",
    "url": "https://images.alphacoders.com/141/thumb-1920-1414877.jpg"
  },
  {
    "id": "anime-09",
    "cat": "anime",
    "name": "Demon Slayer — Castle",
    "url": "https://images.alphacoders.com/136/thumb-1920-1362956.jpg"
  },
  {
    "id": "anime-10",
    "cat": "anime",
    "name": "Demon Slayer — Artwork",
    "url": "https://images.alphacoders.com/136/thumb-1920-1362372.jpg"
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
    "id": "anime-17",
    "cat": "anime",
    "name": "Attack on Titan — Eren",
    "url": "https://images.alphacoders.com/936/thumb-1920-936371.jpg"
  },
  {
    "id": "anime-18",
    "cat": "anime",
    "name": "Attack on Titan — Levi",
    "url": "https://images.alphacoders.com/612/thumb-1920-612515.jpg"
  },
  {
    "id": "anime-19",
    "cat": "anime",
    "name": "Attack on Titan — Squad",
    "url": "https://images.alphacoders.com/728/thumb-1920-728021.jpg"
  },
  {
    "id": "anime-20",
    "cat": "anime",
    "name": "Attack on Titan — Heroes",
    "url": "https://images.alphacoders.com/833/thumb-1920-833010.jpg"
  },
  {
    "id": "anime-21",
    "cat": "anime",
    "name": "Jujutsu Kaisen — Gojo",
    "url": "https://images.alphacoders.com/132/thumb-1920-1329806.jpeg"
  },
  {
    "id": "anime-22",
    "cat": "anime",
    "name": "Jujutsu Kaisen — Team",
    "url": "https://images.alphacoders.com/114/thumb-1920-1144138.jpg"
  },
  {
    "id": "anime-23",
    "cat": "anime",
    "name": "Jujutsu Kaisen — Yuta",
    "url": "https://images.alphacoders.com/140/thumb-1920-1407514.jpg"
  },
  {
    "id": "anime-24",
    "cat": "anime",
    "name": "Jujutsu Kaisen — Yuji",
    "url": "https://images.alphacoders.com/127/thumb-1920-1274000.jpg"
  },
  {
    "id": "anime-25",
    "cat": "anime",
    "name": "Jujutsu Kaisen — Gojo Night",
    "url": "https://images.alphacoders.com/132/thumb-1920-1329802.jpg"
  },
  {
    "id": "anime-26",
    "cat": "anime",
    "name": "Jujutsu Kaisen — Trio",
    "url": "https://images.alphacoders.com/140/thumb-1920-1407515.jpg"
  },
  {
    "id": "anime-27",
    "cat": "anime",
    "name": "Boruto — Boruto, Sarada & Mitsuki",
    "url": "https://images3.alphacoders.com/727/thumb-1920-727044.png"
  },
  {
    "id": "anime-28",
    "cat": "anime",
    "name": "Boruto — Next Generation Team",
    "url": "https://images6.alphacoders.com/817/thumb-1920-817360.png"
  },
  {
    "id": "anime-29",
    "cat": "anime",
    "name": "Boruto — Team Portrait",
    "url": "https://images8.alphacoders.com/727/thumb-1920-727042.png"
  },
  {
    "id": "anime-30",
    "cat": "anime",
    "name": "Boruto — Sarada, Mitsuki & Boruto",
    "url": "https://images4.alphacoders.com/945/thumb-1920-945466.png"
  },
  {
    "id": "anime-31",
    "cat": "anime",
    "name": "One Punch Man — Saitama",
    "url": "https://images3.alphacoders.com/654/thumb-1920-654232.jpg"
  },
  {
    "id": "anime-32",
    "cat": "anime",
    "name": "One Punch Man — Saitama Action",
    "url": "https://images.alphacoders.com/741/thumb-1920-741091.jpg"
  },
  {
    "id": "anime-33",
    "cat": "anime",
    "name": "My Hero Academia — Heroes",
    "url": "https://images5.alphacoders.com/809/thumb-1920-809101.png"
  },
  {
    "id": "anime-34",
    "cat": "anime",
    "name": "Chainsaw Man — Denji",
    "url": "https://images6.alphacoders.com/134/thumb-1920-1345656.png"
  },
  {
    "id": "anime-35",
    "cat": "anime",
    "name": "Bleach — Thousand Year Blood War",
    "url": "https://images.alphacoders.com/132/thumb-1920-1323303.jpg"
  },
  {
    "id": "anime-36",
    "cat": "anime",
    "name": "Boruto — Team Trio",
    "url": "https://images6.alphacoders.com/833/833621.jpg"
  },
  {
    "id": "anime-37",
    "cat": "anime",
    "name": "One Piece — Straw Hat Crew",
    "url": "https://images2.alphacoders.com/851/thumb-1920-851045.jpg"
  },
  {
    "id": "anime-38",
    "cat": "anime",
    "name": "One Piece — Monkey D. Luffy",
    "url": "https://images8.alphacoders.com/141/thumb-1920-1410871.jpg"
  },
  {
    "id": "anime-39",
    "cat": "anime",
    "name": "One Piece — Crew Adventure",
    "url": "https://images.alphacoders.com/851/thumb-1920-851040.jpg"
  },
  {
    "id": "anime-40",
    "cat": "anime",
    "name": "One Piece — Luffy Gear 5",
    "url": "https://images.alphacoders.com/139/thumb-1920-1392304.jpg"
  },
  {
    "id": "movies-01",
    "cat": "movies",
    "name": "Cinema Seats",
    "url": "https://images.unsplash.com/photo-1489599849927-2ee91c9c9a57?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-02",
    "cat": "movies",
    "name": "Film Projector",
    "url": "https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-03",
    "cat": "movies",
    "name": "Movie Night",
    "url": "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-04",
    "cat": "movies",
    "name": "Cinema Screen",
    "url": "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-05",
    "cat": "movies",
    "name": "Premiere Lights",
    "url": "https://images.unsplash.com/photo-1505685296765-3a2736de412f?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-06",
    "cat": "movies",
    "name": "Movie Camera",
    "url": "https://images.unsplash.com/photo-1492619375914-88005aa9e8fb?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-07",
    "cat": "movies",
    "name": "Film Reel",
    "url": "https://images.unsplash.com/photo-1440404653325-ab127d49?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-08",
    "cat": "movies",
    "name": "Theatre",
    "url": "https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-09",
    "cat": "movies",
    "name": "Spotlight",
    "url": "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-10",
    "cat": "movies",
    "name": "Director Chair",
    "url": "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-11",
    "cat": "movies",
    "name": "Camera Lens",
    "url": "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-12",
    "cat": "movies",
    "name": "Red Carpet",
    "url": "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-13",
    "cat": "movies",
    "name": "Stage Lights",
    "url": "https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-14",
    "cat": "movies",
    "name": "Film Studio",
    "url": "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-15",
    "cat": "movies",
    "name": "Old Cinema",
    "url": "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-16",
    "cat": "movies",
    "name": "Screening Room",
    "url": "https://images.unsplash.com/photo-1524985069026-dd778a71c7b4?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-17",
    "cat": "movies",
    "name": "Movie Poster Wall",
    "url": "https://images.unsplash.com/photo-1518929458119-e5bf444c30f4?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-18",
    "cat": "movies",
    "name": "Cinema Architecture",
    "url": "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-19",
    "cat": "movies",
    "name": "Movie Set",
    "url": "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-20",
    "cat": "movies",
    "name": "Studio Spotlight",
    "url": "https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-21",
    "cat": "movies",
    "name": "Film Night",
    "url": "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-01",
    "cat": "space",
    "name": "Nebula",
    "url": "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-02",
    "cat": "space",
    "name": "Galaxy",
    "url": "https://images.unsplash.com/photo-1464802686167-b939a6910659?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-03",
    "cat": "space",
    "name": "Earth From Space",
    "url": "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-04",
    "cat": "space",
    "name": "Astronaut",
    "url": "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-05",
    "cat": "space",
    "name": "Milky Way",
    "url": "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-06",
    "cat": "space",
    "name": "Deep Space",
    "url": "https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-07",
    "cat": "space",
    "name": "Planet",
    "url": "https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-08",
    "cat": "space",
    "name": "Moon",
    "url": "https://images.unsplash.com/photo-1522030299830-16b8d3d049fe?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-09",
    "cat": "space",
    "name": "Earth",
    "url": "https://images.unsplash.com/photo-1614732484003-ef9881555dc3?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-10",
    "cat": "space",
    "name": "Starfield",
    "url": "https://images.unsplash.com/photo-1506318137071-a8e063b4bec0?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-11",
    "cat": "space",
    "name": "Cosmos",
    "url": "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-12",
    "cat": "space",
    "name": "Night Sky",
    "url": "https://images.unsplash.com/photo-1475274047050-1d0c0975c63e?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-13",
    "cat": "space",
    "name": "Stars",
    "url": "https://images.unsplash.com/photo-1465101046530-73398c7f28ca?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-14",
    "cat": "space",
    "name": "Space Nebula",
    "url": "https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "space-15",
    "cat": "space",
    "name": "Solar System",
    "url": "https://images.unsplash.com/photo-1614728263952-84ea256f9679?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "discord-01",
    "cat": "discord",
    "name": "Purple Neon",
    "url": "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "discord-02",
    "cat": "discord",
    "name": "Neon Grid",
    "url": "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "discord-03",
    "cat": "discord",
    "name": "Cyber Blue",
    "url": "https://images.unsplash.com/photo-1535223289827-42f1e9919769?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "discord-04",
    "cat": "discord",
    "name": "RGB Lights",
    "url": "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "discord-05",
    "cat": "discord",
    "name": "Cyber Room",
    "url": "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "discord-06",
    "cat": "discord",
    "name": "Tech Glow",
    "url": "https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "discord-07",
    "cat": "discord",
    "name": "LED Setup",
    "url": "https://images.unsplash.com/photo-1593305841991-05c297ba4575?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "discord-08",
    "cat": "discord",
    "name": "Gaming Desk",
    "url": "https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "discord-09",
    "cat": "discord",
    "name": "Computer Setup",
    "url": "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "discord-10",
    "cat": "discord",
    "name": "RGB Keyboard",
    "url": "https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-01",
    "cat": "landscapes",
    "name": "Mountain Sunset",
    "url": "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-02",
    "cat": "landscapes",
    "name": "Forest Stream",
    "url": "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-03",
    "cat": "landscapes",
    "name": "Ocean View",
    "url": "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-04",
    "cat": "landscapes",
    "name": "Alpine Lake",
    "url": "https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-05",
    "cat": "landscapes",
    "name": "Green Valley",
    "url": "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-06",
    "cat": "landscapes",
    "name": "Wildlife Hills",
    "url": "https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-07",
    "cat": "landscapes",
    "name": "Deep Forest",
    "url": "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-08",
    "cat": "landscapes",
    "name": "Snow Mountains",
    "url": "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-09",
    "cat": "landscapes",
    "name": "Sunrise Meadow",
    "url": "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-10",
    "cat": "landscapes",
    "name": "Autumn Woods",
    "url": "https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-11",
    "cat": "landscapes",
    "name": "Sakura View",
    "url": "https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-12",
    "cat": "landscapes",
    "name": "Desert Dunes",
    "url": "https://images.unsplash.com/photo-1509316785289-025f5b846b35?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-13",
    "cat": "landscapes",
    "name": "Coastal Cliffs",
    "url": "https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-14",
    "cat": "landscapes",
    "name": "Waterfall",
    "url": "https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-15",
    "cat": "landscapes",
    "name": "River Valley",
    "url": "https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "landscapes-16",
    "cat": "landscapes",
    "name": "Golden Field",
    "url": "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "games-01",
    "cat": "games",
    "name": "Gaming Arena",
    "url": "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "games-02",
    "cat": "games",
    "name": "Game Controller",
    "url": "https://images.unsplash.com/photo-1593305841991-05c297ba4575?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "games-03",
    "cat": "games",
    "name": "Retro Arcade",
    "url": "https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "games-04",
    "cat": "games",
    "name": "Gaming Setup",
    "url": "https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "games-05",
    "cat": "games",
    "name": "PC Gaming",
    "url": "https://images.unsplash.com/photo-1547394765-185e1e68f34e?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "games-06",
    "cat": "games",
    "name": "Console Setup",
    "url": "https://images.unsplash.com/photo-1493711662062-fa541adb3fc8?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "games-07",
    "cat": "games",
    "name": "Arcade Lights",
    "url": "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "games-08",
    "cat": "games",
    "name": "Gaming Keyboard",
    "url": "https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "games-09",
    "cat": "games",
    "name": "Controller Closeup",
    "url": "https://images.unsplash.com/photo-1592840496694-26d035b52b48?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "games-10",
    "cat": "games",
    "name": "VR Gaming",
    "url": "https://images.unsplash.com/photo-1622979135225-d2ba269cf1ac?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "fantasy-01",
    "cat": "fantasy",
    "name": "Enchanted Forest",
    "url": "https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "fantasy-02",
    "cat": "fantasy",
    "name": "Magic Castle",
    "url": "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "fantasy-03",
    "cat": "fantasy",
    "name": "Dragon Realm",
    "url": "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "fantasy-04",
    "cat": "fantasy",
    "name": "Mystic Valley",
    "url": "https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "fantasy-05",
    "cat": "fantasy",
    "name": "Fantasy Mountain",
    "url": "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "fantasy-06",
    "cat": "fantasy",
    "name": "Moonlit Forest",
    "url": "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "fantasy-07",
    "cat": "fantasy",
    "name": "Magic Sky",
    "url": "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "fantasy-08",
    "cat": "fantasy",
    "name": "Crystal Lake",
    "url": "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "fantasy-09",
    "cat": "fantasy",
    "name": "Golden Kingdom",
    "url": "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "fantasy-10",
    "cat": "fantasy",
    "name": "Fairytale Garden",
    "url": "https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "fantasy-11",
    "cat": "fantasy",
    "name": "Fantasy River",
    "url": "https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "fantasy-12",
    "cat": "fantasy",
    "name": "Elven Forest",
    "url": "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "fantasy-13",
    "cat": "fantasy",
    "name": "Fantasy Aurora",
    "url": "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "cute-01",
    "cat": "cute",
    "name": "Sakura Meadow",
    "url": "https://www.xtrafondos.com/wallpapers/gran-vista-a-paisaje-anime-de-primavera-13854.jpg"
  },
  {
    "id": "cute-02",
    "cat": "cute",
    "name": "Pastel Clouds",
    "url": "https://images.unsplash.com/photo-1490730141103-6cac27aaab94?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "cute-03",
    "cat": "cute",
    "name": "Pink Dream",
    "url": "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "cute-04",
    "cat": "cute",
    "name": "Flower Garden",
    "url": "https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "cute-05",
    "cat": "cute",
    "name": "Soft Sunrise",
    "url": "https://images.unsplash.com/photo-1499002238440-d264edd596ec?auto=format&fit=crop&w=1200&q=85"
  },
  {
    "id": "movies-extra-1",
    "cat": "movies",
    "name": "Movie Cinema Film 1",
    "url": "https://loremflickr.com/1200/360/movie%20cinema%20film?lock=movies-1"
  },
  {
    "id": "movies-extra-2",
    "cat": "movies",
    "name": "Movie Cinema Film 2",
    "url": "https://loremflickr.com/1200/360/movie%20cinema%20film?lock=movies-2"
  },
  {
    "id": "movies-extra-3",
    "cat": "movies",
    "name": "Movie Cinema Film 3",
    "url": "https://loremflickr.com/1200/360/movie%20cinema%20film?lock=movies-3"
  },
  {
    "id": "space-extra-1",
    "cat": "space",
    "name": "Space Galaxy Nebula Planets 1",
    "url": "https://loremflickr.com/1200/360/space%20galaxy%20nebula%20planets?lock=space-1"
  },
  {
    "id": "space-extra-2",
    "cat": "space",
    "name": "Space Galaxy Nebula Planets 2",
    "url": "https://loremflickr.com/1200/360/space%20galaxy%20nebula%20planets?lock=space-2"
  },
  {
    "id": "space-extra-3",
    "cat": "space",
    "name": "Space Galaxy Nebula Planets 3",
    "url": "https://loremflickr.com/1200/360/space%20galaxy%20nebula%20planets?lock=space-3"
  },
  {
    "id": "space-extra-4",
    "cat": "space",
    "name": "Space Galaxy Nebula Planets 4",
    "url": "https://loremflickr.com/1200/360/space%20galaxy%20nebula%20planets?lock=space-4"
  },
  {
    "id": "space-extra-5",
    "cat": "space",
    "name": "Space Galaxy Nebula Planets 5",
    "url": "https://loremflickr.com/1200/360/space%20galaxy%20nebula%20planets?lock=space-5"
  },
  {
    "id": "space-extra-6",
    "cat": "space",
    "name": "Space Galaxy Nebula Planets 6",
    "url": "https://loremflickr.com/1200/360/space%20galaxy%20nebula%20planets?lock=space-6"
  },
  {
    "id": "space-extra-7",
    "cat": "space",
    "name": "Space Galaxy Nebula Planets 7",
    "url": "https://loremflickr.com/1200/360/space%20galaxy%20nebula%20planets?lock=space-7"
  },
  {
    "id": "space-extra-8",
    "cat": "space",
    "name": "Space Galaxy Nebula Planets 8",
    "url": "https://loremflickr.com/1200/360/space%20galaxy%20nebula%20planets?lock=space-8"
  },
  {
    "id": "space-extra-9",
    "cat": "space",
    "name": "Space Galaxy Nebula Planets 9",
    "url": "https://loremflickr.com/1200/360/space%20galaxy%20nebula%20planets?lock=space-9"
  },
  {
    "id": "discord-extra-1",
    "cat": "discord",
    "name": "Neon Cyber Digital 1",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-1"
  },
  {
    "id": "discord-extra-2",
    "cat": "discord",
    "name": "Neon Cyber Digital 2",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-2"
  },
  {
    "id": "discord-extra-3",
    "cat": "discord",
    "name": "Neon Cyber Digital 3",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-3"
  },
  {
    "id": "discord-extra-4",
    "cat": "discord",
    "name": "Neon Cyber Digital 4",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-4"
  },
  {
    "id": "discord-extra-5",
    "cat": "discord",
    "name": "Neon Cyber Digital 5",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-5"
  },
  {
    "id": "discord-extra-6",
    "cat": "discord",
    "name": "Neon Cyber Digital 6",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-6"
  },
  {
    "id": "discord-extra-7",
    "cat": "discord",
    "name": "Neon Cyber Digital 7",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-7"
  },
  {
    "id": "discord-extra-8",
    "cat": "discord",
    "name": "Neon Cyber Digital 8",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-8"
  },
  {
    "id": "discord-extra-9",
    "cat": "discord",
    "name": "Neon Cyber Digital 9",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-9"
  },
  {
    "id": "discord-extra-10",
    "cat": "discord",
    "name": "Neon Cyber Digital 10",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-10"
  },
  {
    "id": "discord-extra-11",
    "cat": "discord",
    "name": "Neon Cyber Digital 11",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-11"
  },
  {
    "id": "discord-extra-12",
    "cat": "discord",
    "name": "Neon Cyber Digital 12",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-12"
  },
  {
    "id": "discord-extra-13",
    "cat": "discord",
    "name": "Neon Cyber Digital 13",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-13"
  },
  {
    "id": "discord-extra-14",
    "cat": "discord",
    "name": "Neon Cyber Digital 14",
    "url": "https://loremflickr.com/1200/360/neon%20cyber%20digital?lock=discord-14"
  },
  {
    "id": "landscapes-extra-1",
    "cat": "landscapes",
    "name": "Nature Mountains Forest Ocean 1",
    "url": "https://loremflickr.com/1200/360/nature%20mountains%20forest%20ocean?lock=landscapes-1"
  },
  {
    "id": "landscapes-extra-2",
    "cat": "landscapes",
    "name": "Nature Mountains Forest Ocean 2",
    "url": "https://loremflickr.com/1200/360/nature%20mountains%20forest%20ocean?lock=landscapes-2"
  },
  {
    "id": "landscapes-extra-3",
    "cat": "landscapes",
    "name": "Nature Mountains Forest Ocean 3",
    "url": "https://loremflickr.com/1200/360/nature%20mountains%20forest%20ocean?lock=landscapes-3"
  },
  {
    "id": "landscapes-extra-4",
    "cat": "landscapes",
    "name": "Nature Mountains Forest Ocean 4",
    "url": "https://loremflickr.com/1200/360/nature%20mountains%20forest%20ocean?lock=landscapes-4"
  },
  {
    "id": "landscapes-extra-5",
    "cat": "landscapes",
    "name": "Nature Mountains Forest Ocean 5",
    "url": "https://loremflickr.com/1200/360/nature%20mountains%20forest%20ocean?lock=landscapes-5"
  },
  {
    "id": "landscapes-extra-6",
    "cat": "landscapes",
    "name": "Nature Mountains Forest Ocean 6",
    "url": "https://loremflickr.com/1200/360/nature%20mountains%20forest%20ocean?lock=landscapes-6"
  },
  {
    "id": "landscapes-extra-7",
    "cat": "landscapes",
    "name": "Nature Mountains Forest Ocean 7",
    "url": "https://loremflickr.com/1200/360/nature%20mountains%20forest%20ocean?lock=landscapes-7"
  },
  {
    "id": "landscapes-extra-8",
    "cat": "landscapes",
    "name": "Nature Mountains Forest Ocean 8",
    "url": "https://loremflickr.com/1200/360/nature%20mountains%20forest%20ocean?lock=landscapes-8"
  },
  {
    "id": "games-extra-1",
    "cat": "games",
    "name": "Gaming Video Game Console 1",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-1"
  },
  {
    "id": "games-extra-2",
    "cat": "games",
    "name": "Gaming Video Game Console 2",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-2"
  },
  {
    "id": "games-extra-3",
    "cat": "games",
    "name": "Gaming Video Game Console 3",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-3"
  },
  {
    "id": "games-extra-4",
    "cat": "games",
    "name": "Gaming Video Game Console 4",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-4"
  },
  {
    "id": "games-extra-5",
    "cat": "games",
    "name": "Gaming Video Game Console 5",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-5"
  },
  {
    "id": "games-extra-6",
    "cat": "games",
    "name": "Gaming Video Game Console 6",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-6"
  },
  {
    "id": "games-extra-7",
    "cat": "games",
    "name": "Gaming Video Game Console 7",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-7"
  },
  {
    "id": "games-extra-8",
    "cat": "games",
    "name": "Gaming Video Game Console 8",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-8"
  },
  {
    "id": "games-extra-9",
    "cat": "games",
    "name": "Gaming Video Game Console 9",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-9"
  },
  {
    "id": "games-extra-10",
    "cat": "games",
    "name": "Gaming Video Game Console 10",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-10"
  },
  {
    "id": "games-extra-11",
    "cat": "games",
    "name": "Gaming Video Game Console 11",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-11"
  },
  {
    "id": "games-extra-12",
    "cat": "games",
    "name": "Gaming Video Game Console 12",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-12"
  },
  {
    "id": "games-extra-13",
    "cat": "games",
    "name": "Gaming Video Game Console 13",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-13"
  },
  {
    "id": "games-extra-14",
    "cat": "games",
    "name": "Gaming Video Game Console 14",
    "url": "https://loremflickr.com/1200/360/gaming%20video%20game%20console?lock=games-14"
  },
  {
    "id": "fantasy-extra-1",
    "cat": "fantasy",
    "name": "Fantasy Castle Magical Forest 1",
    "url": "https://loremflickr.com/1200/360/fantasy%20castle%20magical%20forest?lock=fantasy-1"
  },
  {
    "id": "fantasy-extra-2",
    "cat": "fantasy",
    "name": "Fantasy Castle Magical Forest 2",
    "url": "https://loremflickr.com/1200/360/fantasy%20castle%20magical%20forest?lock=fantasy-2"
  },
  {
    "id": "fantasy-extra-3",
    "cat": "fantasy",
    "name": "Fantasy Castle Magical Forest 3",
    "url": "https://loremflickr.com/1200/360/fantasy%20castle%20magical%20forest?lock=fantasy-3"
  },
  {
    "id": "fantasy-extra-4",
    "cat": "fantasy",
    "name": "Fantasy Castle Magical Forest 4",
    "url": "https://loremflickr.com/1200/360/fantasy%20castle%20magical%20forest?lock=fantasy-4"
  },
  {
    "id": "fantasy-extra-5",
    "cat": "fantasy",
    "name": "Fantasy Castle Magical Forest 5",
    "url": "https://loremflickr.com/1200/360/fantasy%20castle%20magical%20forest?lock=fantasy-5"
  },
  {
    "id": "fantasy-extra-6",
    "cat": "fantasy",
    "name": "Fantasy Castle Magical Forest 6",
    "url": "https://loremflickr.com/1200/360/fantasy%20castle%20magical%20forest?lock=fantasy-6"
  },
  {
    "id": "fantasy-extra-7",
    "cat": "fantasy",
    "name": "Fantasy Castle Magical Forest 7",
    "url": "https://loremflickr.com/1200/360/fantasy%20castle%20magical%20forest?lock=fantasy-7"
  },
  {
    "id": "fantasy-extra-8",
    "cat": "fantasy",
    "name": "Fantasy Castle Magical Forest 8",
    "url": "https://loremflickr.com/1200/360/fantasy%20castle%20magical%20forest?lock=fantasy-8"
  },
  {
    "id": "fantasy-extra-9",
    "cat": "fantasy",
    "name": "Fantasy Castle Magical Forest 9",
    "url": "https://loremflickr.com/1200/360/fantasy%20castle%20magical%20forest?lock=fantasy-9"
  },
  {
    "id": "fantasy-extra-10",
    "cat": "fantasy",
    "name": "Fantasy Castle Magical Forest 10",
    "url": "https://loremflickr.com/1200/360/fantasy%20castle%20magical%20forest?lock=fantasy-10"
  },
  {
    "id": "fantasy-extra-11",
    "cat": "fantasy",
    "name": "Fantasy Castle Magical Forest 11",
    "url": "https://loremflickr.com/1200/360/fantasy%20castle%20magical%20forest?lock=fantasy-11"
  },
  {
    "id": "cute-extra-1",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 1",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-1"
  },
  {
    "id": "cute-extra-2",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 2",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-2"
  },
  {
    "id": "cute-extra-3",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 3",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-3"
  },
  {
    "id": "cute-extra-4",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 4",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-4"
  },
  {
    "id": "cute-extra-5",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 5",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-5"
  },
  {
    "id": "cute-extra-6",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 6",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-6"
  },
  {
    "id": "cute-extra-7",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 7",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-7"
  },
  {
    "id": "cute-extra-8",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 8",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-8"
  },
  {
    "id": "cute-extra-9",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 9",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-9"
  },
  {
    "id": "cute-extra-10",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 10",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-10"
  },
  {
    "id": "cute-extra-11",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 11",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-11"
  },
  {
    "id": "cute-extra-12",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 12",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-12"
  },
  {
    "id": "cute-extra-13",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 13",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-13"
  },
  {
    "id": "cute-extra-14",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 14",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-14"
  },
  {
    "id": "cute-extra-15",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 15",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-15"
  },
  {
    "id": "cute-extra-16",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 16",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-16"
  },
  {
    "id": "cute-extra-17",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 17",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-17"
  },
  {
    "id": "cute-extra-18",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 18",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-18"
  },
  {
    "id": "cute-extra-19",
    "cat": "cute",
    "name": "Pastel Flowers Cute Sakura 19",
    "url": "https://loremflickr.com/1200/360/pastel%20flowers%20cute%20sakura?lock=cute-19"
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
    "id": "koya-gallery-01",
    "cat": "landscapes",
    "name": "Koya Background 01",
    "url": "https://cdn.koya.gg/gallery/l/wh-z8odwg.jpg"
  },
  {
    "id": "koya-gallery-02",
    "cat": "landscapes",
    "name": "Koya Background 02",
    "url": "https://cdn.koya.gg/gallery/l/wh-285e6x.jpg"
  },
  {
    "id": "koya-gallery-r2g7rm",
    "cat": "landscapes",
    "name": "Koya Background 03",
    "url": "https://cdn.koya.gg/gallery/l/wh-r2g7rm.jpg"
  },
  {
    "id": "koya-gallery-n65epw",
    "cat": "landscapes",
    "name": "Koya Background 04",
    "url": "https://cdn.koya.gg/gallery/l/wh-n65epw.jpg"
  },
  {
    "id": "koya-gallery-72rd8e",
    "cat": "landscapes",
    "name": "Koya Background 05",
    "url": "https://cdn.koya.gg/gallery/l/wh-72rd8e.jpg"
  },
  {
    "id": "koya-gallery-dgzj9o",
    "cat": "landscapes",
    "name": "Koya Background 06",
    "url": "https://cdn.koya.gg/gallery/l/wh-dgzj9o.jpg"
  },
  {
    "id": "koya-gallery-l8vp7y",
    "cat": "landscapes",
    "name": "Koya Background 07",
    "url": "https://cdn.koya.gg/gallery/l/wh-l8vp7y.jpg"
  },
  {
    "id": "koya-gallery-e7kpl8",
    "cat": "landscapes",
    "name": "Koya Background 08",
    "url": "https://cdn.koya.gg/gallery/l/wh-e7kpl8.jpg"
  },
  {
    "id": "koya-gallery-z8wxyy",
    "cat": "landscapes",
    "name": "Koya Background 09",
    "url": "https://cdn.koya.gg/gallery/l/wh-z8wxyy.jpg"
  },
  {
    "id": "koya-gallery-13mk9v",
    "cat": "landscapes",
    "name": "Koya Background 10",
    "url": "https://cdn.koya.gg/gallery/l/wh-13mk9v.jpg"
  },
  {
    "id": "koya-gallery-5g22q5",
    "cat": "landscapes",
    "name": "Koya Background 11",
    "url": "https://cdn.koya.gg/gallery/l/wh-5g22q5.jpg"
  },
  {
    "id": "koya-gallery-0qo2r4",
    "cat": "landscapes",
    "name": "Koya Background 12",
    "url": "https://cdn.koya.gg/gallery/l/wh-0qo2r4.jpg"
  },
  {
    "id": "koya-gallery-x6pl9v",
    "cat": "landscapes",
    "name": "Koya Background 13",
    "url": "https://cdn.koya.gg/gallery/l/wh-x6pl9v.jpg"
  },
  {
    "id": "koya-gallery-dp19wl",
    "cat": "landscapes",
    "name": "Koya Background 14",
    "url": "https://cdn.koya.gg/gallery/l/wh-dp19wl.jpg"
  },
  {
    "id": "koya-gallery-2yxp16",
    "cat": "landscapes",
    "name": "Koya Background 15",
    "url": "https://cdn.koya.gg/gallery/l/wh-2yxp16.jpg"
  },
  {
    "id": "koya-gallery-x8z9yo",
    "cat": "landscapes",
    "name": "Koya Background 16",
    "url": "https://cdn.koya.gg/gallery/l/wh-x8z9yo.jpg"
  },
  {
    "id": "koya-gallery-6oxgp6",
    "cat": "landscapes",
    "name": "Koya Background 17",
    "url": "https://cdn.koya.gg/gallery/l/wh-6oxgp6.jpg"
  },
  {
    "id": "koya-gallery-967zyk",
    "cat": "landscapes",
    "name": "Koya Background 18",
    "url": "https://cdn.koya.gg/gallery/l/wh-967zyk.jpg"
  },
  {
    "id": "koya-gallery-k7jmg6",
    "cat": "landscapes",
    "name": "Koya Background 19",
    "url": "https://cdn.koya.gg/gallery/l/wh-k7jmg6.jpg"
  },
  {
    "id": "koya-gallery-r7zm17",
    "cat": "landscapes",
    "name": "Koya Background 20",
    "url": "https://cdn.koya.gg/gallery/l/wh-r7zm17.jpg"
  },
  {
    "id": "koya-gallery-4lgz32",
    "cat": "landscapes",
    "name": "Koya Background 21",
    "url": "https://cdn.koya.gg/gallery/l/wh-4lgz32.jpg"
  },
  {
    "id": "koya-gallery-j3qq15",
    "cat": "landscapes",
    "name": "Koya Background 22",
    "url": "https://cdn.koya.gg/gallery/l/wh-j3qq15.jpg"
  },
  {
    "id": "koya-gallery-8ovykj",
    "cat": "landscapes",
    "name": "Koya Background 23",
    "url": "https://cdn.koya.gg/gallery/l/wh-8ovykj.jpg"
  },
  {
    "id": "koya-gallery-p8gp83",
    "cat": "landscapes",
    "name": "Koya Background 24",
    "url": "https://cdn.koya.gg/gallery/l/wh-p8gp83.jpg"
  },
  {
    "id": "koya-gallery-2yoo1m",
    "cat": "landscapes",
    "name": "Koya Background 25",
    "url": "https://cdn.koya.gg/gallery/l/wh-2yoo1m.jpg"
  }
];
function levelColors(t){const item=LEVEL_GALLERY.find(x=>x.id===t);return item?.colors||["#182d5c","#7353bd"];}
function renderLevelGallery(){
 const host=$("level-template-grid");if(!host)return;
 const cat=document.querySelector("[data-gallery-cat].selected")?.dataset.galleryCat||"gradients";
 const seen=new Set(),items=LEVEL_GALLERY.filter(x=>x.cat===cat&&!seen.has(x.url||x.id)&&seen.add(x.url||x.id)).slice(0,60);
 const count=$("level-gallery-count");if(count)count.textContent=items.length+" images";
 host.innerHTML=items.map(x=>{const art=x.url?'<img class="template-art-image" data-gallery-image="'+x.id+'" src="'+x.url+'" alt="'+escapeHtml(x.name)+'" loading="lazy">':'<span class="template-gradient" style="background:linear-gradient(125deg,'+(x.colors||["#182d5c","#7353bd"]).join(",")+')"></span>';return '<div class="level-image-option"><button class="level-image-tile '+(x.id===selectedLevelTemplate?'selected':'')+'" data-template="'+x.id+'" type="button" title="'+escapeHtml(x.name)+'" aria-label="Use '+escapeHtml(x.name)+'">'+art+'</button><button class="level-image-test" data-test-template="'+x.id+'" type="button">Test</button></div>';}).join("");
 bindGalleryImageFallbacks(host,cat);
 host.querySelectorAll("[data-template]").forEach(el=>el.addEventListener("click",()=>{const item=LEVEL_GALLERY.find(x=>x.id===el.dataset.template);selectedLevelTemplate=item?.id||"aurora";host.querySelectorAll("[data-template]").forEach(y=>y.classList.toggle("selected",y===el));const selectedImg=el.querySelector("img[data-gallery-image]");$("level-background-image").value=selectedImg?.currentSrc||selectedImg?.src||item?.url||"";updateLevelPreview();}));
 host.querySelectorAll("[data-test-template]").forEach(el=>el.addEventListener("click",async()=>{if(!selectedGuild)return;const item=LEVEL_GALLERY.find(x=>x.id===el.dataset.testTemplate),status=$("leveling-status");const old=el.textContent;el.disabled=true;el.textContent="Sending…";if(status)status.textContent="Sending rank-card test…";try{const tile=el.parentElement?.querySelector("img[data-gallery-image]");const resolvedUrl=tile&&tile.style.display!=="none"?(tile.currentSrc||tile.src):"";const leveling={...readLeveling(),template:item?.id||selectedLevelTemplate,backgroundImage:resolvedUrl||item?.url||"",channelId:$("level-channel").value};await api("/api/guilds/"+selectedGuild.id+"/test-level-card",{method:"POST",body:JSON.stringify({leveling})});if(status)status.textContent="Rank-card test sent to the Level Up channel.";}catch(error){if(status)status.textContent=error.message;}finally{el.disabled=false;el.textContent=old;}}));
}
function updateLevelPreview(){
 const t=selectedLevelTemplate||"aurora",g=levelColors(t),card=$("rank-card-live");if(!card)return;
 const bg=$("level-background-image").value.trim(),image=$("rank-card-bg");
 if(image){image.onerror=()=>{image.style.display="none";};image.onload=()=>{image.style.display="block";};if(bg){image.style.display="block";image.src=bg;}else{image.removeAttribute("src");image.style.display="none";}}
 card.style.background="linear-gradient(120deg,"+g[0]+","+g[1]+")";
 card.style.color=$("level-text-color").value;card.style.fontFamily=$("level-font").value;
 card.querySelector(".rank-xp-track").style.background=$("level-xp-bg-color").value;
 card.querySelector(".rank-xp-track span").style.background=$("level-xp-color").value;
 card.querySelector(".rank-card-live>strong")?.style.setProperty("color",$("level-rank-color").value);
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
 try{await api(`/api/guilds/${selectedGuild.id}/settings`,{method:"PUT",body:JSON.stringify({dmWelcomeEnabled:$("dm-welcome-enabled").checked,dmWelcomeMessage:$("dm-welcome-message").value,dmWelcomeEmbed:$("dm-welcome-embed").checked,dmWelcomeEmbedConfig:{title:$("dm-welcome-title").value,color:$("dm-welcome-color").value,image:$("dm-welcome-image").value,thumbnail:$("dm-welcome-thumbnail").value,footer:$("dm-welcome-footer").value,timestamp:true}})});$("dm-welcome-status").textContent="DM Welcome settings saved.";}catch(e){$("dm-welcome-status").textContent=e.message;}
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
