import "dotenv/config";
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, Client,
  EmbedBuilder, Events, GatewayIntentBits, PermissionFlagsBits, REST, Routes
} from "discord.js";

const { DISCORD_TOKEN: TOKEN, CLIENT_ID, GUILD_ID } = process.env;
const OWNER_IDS = (process.env.OWNER_IDS || "").split(",").map(x => x.trim()).filter(Boolean);
if (!TOKEN || !CLIENT_ID || !GUILD_ID) throw new Error("Missing DISCORD_TOKEN, CLIENT_ID or GUILD_ID");

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const sections = [
  ["📢 INFORMATION", false, [["announcements","إعلانات Zeus Store الرسمية."],["rules","قوانين وتعليمات السيرفر."],["store-info","معلومات المتجر والخدمات."]]],
  ["🛒 STORE", false, [["steam","أسعار وبطاقات Steam."],["playstation","بطاقات وخدمات PlayStation."],["xbox","بطاقات وخدمات Xbox."],["gift-cards","بطاقات الهدايا والخدمات الرقمية."]]],
  ["💳 PAYMENTS", false, [["payment-methods","طرق الدفع المعتمدة."],["payment-proof","إثباتات الدفع والطلبات."]]],
  ["🎫 SUPPORT", false, [["create-ticket","فتح تذكرة دعم أو شراء."],["support","دعم العملاء والأسئلة العامة."]]],
  ["💬 COMMUNITY", false, [["general","الدردشة العامة."],["gaming","نقاشات الألعاب."],["feedback","آراء واقتراحات العملاء."]]],
  ["🔒 STAFF", true, [["staff-chat","دردشة الإدارة والموظفين."],["order-log","سجل الطلبات."],["ticket-log","سجل التذاكر."]]]
];
const roles = [
  ["👑 Zeus Owner", "F5B942", PermissionFlagsBits.Administrator],
  ["🛡️ Zeus Staff", "2563EB", PermissionFlagsBits.ViewChannel|PermissionFlagsBits.SendMessages|PermissionFlagsBits.ReadMessageHistory|PermissionFlagsBits.EmbedLinks|PermissionFlagsBits.ManageMessages],
  ["💎 Customer", "22C55E", PermissionFlagsBits.ViewChannel|PermissionFlagsBits.SendMessages|PermissionFlagsBits.ReadMessageHistory]
];
const commands = [
  {name:"setup",description:"إنشاء وترتيب سيرفر Zeus Store تلقائياً."},
  {name:"sync",description:"مزامنة هيكل Zeus Store وإنشاء الناقص."},
  {name:"panel",description:"إرسال لوحة التذاكر."},
  {name:"ping",description:"فحص حالة البوت."}
];

function allowed(i){ return OWNER_IDS.length ? OWNER_IDS.includes(i.user.id) : i.memberPermissions?.has(PermissionFlagsBits.Administrator); }
async function role(g,d){
  let r=g.roles.cache.find(x=>x.name===d[0]);
  if(!r) r=await g.roles.create({name:d[0],color:d[1],permissions:d[2],reason:"Zeus Store setup"});
  return r;
}
async function category(g,name,staffRole){
  let c=g.channels.cache.find(x=>x.type===ChannelType.GuildCategory&&x.name===name);
  if(!c)c=await g.channels.create({name,type:ChannelType.GuildCategory,reason:"Zeus Store setup"});
  if(name==="🔒 STAFF") await c.permissionOverwrites.edit(g.roles.everyone,{ViewChannel:false}).catch(()=>{}), await c.permissionOverwrites.edit(staffRole,{ViewChannel:true,SendMessages:true,ReadMessageHistory:true}).catch(()=>{});
  return c;
}
async function text(g,parent,name,topic,staffRole){
  let c=g.channels.cache.find(x=>x.type===ChannelType.GuildText&&x.name===name);
  if(!c)c=await g.channels.create({name,type:ChannelType.GuildText,parent:parent.id,topic,reason:"Zeus Store setup"});
  else {await c.setParent(parent.id).catch(()=>{}); if(topic) await c.setTopic(topic).catch(()=>{});}
  if(parent.name==="🔒 STAFF"){
    await c.permissionOverwrites.edit(g.roles.everyone,{ViewChannel:false}).catch(()=>{});
    await c.permissionOverwrites.edit(staffRole,{ViewChannel:true,SendMessages:true,ReadMessageHistory:true}).catch(()=>{});
  }
  return c;
}
async function panel(c){
  const e=new EmbedBuilder().setColor(0xF5B942).setTitle("⚡ ZEUS STORE — الدعم والطلبات").setDescription("اضغط الزر لفتح تذكرة خاصة مع فريق Zeus Store.\n\n🛒 شراء\n💳 مشكلة دفع\n🛠️ دعم فني\n📦 متابعة طلب").setFooter({text:"ZEUS STORE • Fast • Secure • Digital"});
  const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("open_ticket").setLabel("فتح تذكرة").setEmoji("🎫").setStyle(ButtonStyle.Primary));
  await c.send({embeds:[e],components:[row]});
}
async function setup(g){
  await g.channels.fetch(); await g.roles.fetch();
  const rs={}; for(const d of roles) rs[d[0]]=await role(g,d);
  const staff=rs["🛡️ Zeus Staff"]; let n=0;
  for(const [name,privateSec,chans] of sections){const cat=await category(g,name,staff); for(const [cn,topic] of chans){await text(g,cat,cn,topic,staff);n++;}}
  const tc=g.channels.cache.find(x=>x.type===ChannelType.GuildText&&x.name==="create-ticket"); if(tc) await panel(tc);
  return n;
}
async function openTicket(i){
  const g=i.guild, u=i.user;
  const old=g.channels.cache.find(c=>c.type===ChannelType.GuildText&&c.topic===`Zeus ticket:${u.id}`);
  if(old)return i.reply({content:`لديك تذكرة مفتوحة: ${old}`,ephemeral:true});
  const parent=g.channels.cache.find(c=>c.type===ChannelType.GuildCategory&&c.name==="🎫 SUPPORT");
  const staff=g.roles.cache.find(r=>r.name==="🛡️ Zeus Staff");
  const ow=[{id:g.roles.everyone.id,deny:[PermissionFlagsBits.ViewChannel]},{id:u.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.AttachFiles]},{id:client.user.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.ManageChannels]}];
  if(staff)ow.push({id:staff.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.AttachFiles]});
  const c=await g.channels.create({name:`ticket-${u.id}`,type:ChannelType.GuildText,parent:parent?.id,topic:`Zeus ticket:${u.id}`,permissionOverwrites:ow,reason:"Zeus Store ticket"});
  const e=new EmbedBuilder().setColor(0x2563EB).setTitle("🎫 تذكرة Zeus Store").setDescription(`أهلاً ${u} 👋\nاكتب طلبك بالتفصيل وسيقوم فريق الدعم بالرد عليك.`);
  const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("close_ticket").setLabel("إغلاق التذكرة").setEmoji("🔒").setStyle(ButtonStyle.Danger));
  await c.send({content:`${u}${staff?` <@&${staff.id}>`:""}`,embeds:[e],components:[row]});
  await i.reply({content:`✅ تم فتح تذكرتك: ${c}`,ephemeral:true});
}
async function closeTicket(i){
  if(!i.channel?.name.startsWith("ticket-"))return i.reply({content:"هذا ليس روم تذكرة.",ephemeral:true});
  if(!i.memberPermissions?.has(PermissionFlagsBits.ManageChannels)&&i.channel.topic!==`Zeus ticket:${i.user.id}`)return i.reply({content:"❌ ليس لديك صلاحية.",ephemeral:true});
  await i.reply("🔒 سيتم إغلاق التذكرة..."); setTimeout(()=>i.channel.delete("Ticket closed").catch(()=>{}),1500);
}
client.once(Events.ClientReady,async c=>{console.log(`Online as ${c.user.tag}`); const rest=new REST({version:"10"}).setToken(TOKEN); await rest.put(Routes.applicationGuildCommands(CLIENT_ID,GUILD_ID),{body:commands}); console.log("Commands registered");});
client.on(Events.InteractionCreate,async i=>{try{
  if(i.isButton()){if(i.customId==="open_ticket")return openTicket(i);if(i.customId==="close_ticket")return closeTicket(i);return;}
  if(!i.isChatInputCommand())return;
  if(i.commandName==="ping")return i.reply({content:`🏓 Pong! ${client.ws.ping}ms`,ephemeral:true});
  if(!allowed(i))return i.reply({content:"❌ هذا الأمر للإدارة فقط.",ephemeral:true});
  if(i.commandName==="setup"||i.commandName==="sync"){await i.deferReply({ephemeral:true});const n=await setup(i.guild);return i.editReply(`✅ تم ترتيب Zeus Store. تمت مزامنة ${n} قناة.\nلن يتم حذف القنوات الموجودة.`);}
  if(i.commandName==="panel"){const c=i.guild.channels.cache.find(x=>x.type===ChannelType.GuildText&&x.name==="create-ticket");if(!c)return i.reply({content:"شغّل /setup أولاً.",ephemeral:true});await panel(c);return i.reply({content:"✅ تم إرسال لوحة التذاكر.",ephemeral:true});}
}catch(e){console.error(e);if(i.deferred||i.replied)await i.editReply("❌ حدث خطأ. تحقق من صلاحيات البوت.");else await i.reply({content:"❌ حدث خطأ.",ephemeral:true});}});
client.login(TOKEN);
