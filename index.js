require("dotenv").config();
const {
  Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, ChannelType,
  PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder,
  ModalBuilder, TextInputBuilder, TextInputStyle, ButtonBuilder, ButtonStyle,
  AttachmentBuilder
} = require("discord.js");
const path = require("node:path");

for (const key of ["DISCORD_TOKEN", "CLIENT_ID", "GUILD_ID"]) {
  if (!process.env[key]) throw new Error(`Missing ${key} in .env`);
}
const YELLOW = 0xFFD43B;
const PANEL_CATEGORY_ID = "1568733802606501948";
const BANNER = path.join(__dirname, "assets", "thundersmp-season-one.webp");
const TIMER_KEY = "TS_AUTO_CLOSE_AT=";

const TICKETS = {
  support: { label: "Support", emoji: "💬", description: "Get help with an issue or question.", category: "1577708660052721745",
    staff: ["1562115958275965045","1562115958275965046","1562115958275965048","1562115958288683119"],
    questions: [{id:"username",label:"What is ur username?",style:TextInputStyle.Short},{id:"issue",label:"What is ur issue?",style:TextInputStyle.Paragraph}] },
  player_report: { label: "Player Reports", emoji: "👤", description: "Report a player breaking the rules.", category: "1577708724242612264",
    staff: ["1562115958288683119","1562115958275965047","1562115958288683120","1562115958288683121","1562115958288683122"],
    questions: [{id:"username",label:"What is ur username?",style:TextInputStyle.Short},{id:"other_username",label:"What is the over persons username?",style:TextInputStyle.Short},{id:"reason",label:"why are u reporting this player?",style:TextInputStyle.Paragraph}] },
  staff_report: { label: "Staff Reports", emoji: "🛡️", description: "Report a member of the staff team.", category: "1577708781523968143",
    staff: ["1562115958288683121","1562115958288683122","1562160942450475078"],
    questions: [{id:"username",label:"What is ur username?",style:TextInputStyle.Short},{id:"other_username",label:"What is the over persons username?",style:TextInputStyle.Short},{id:"reason",label:"why are u reporting this player?",style:TextInputStyle.Paragraph}] },
  bug_report: { label: "Bug Report", emoji: "🐛", description: "Report a server bug or issue.", category: "1577708859479302316",
    staff: ["1562115958288683120","1562115958288683121","1562115958288683123","1562115958288683122","1562160942450475078"],
    questions: [{id:"username",label:"What is ur username?",style:TextInputStyle.Short},{id:"edition",label:"Which platform?",placeholder:"Did you discover this bug on bedrock or java?",style:TextInputStyle.Short}] },
  ban_appeal: { label: "Unban Appeal", emoji: "🔨", description: "Appeal a ban or punishment.", category: "1577708908720693258",
    staff: ["1562115958275965048","1562115958288683119","1562115958288683120","1562115958288683121","1562115958288683122","1562160942450475078"],
    questions: [{id:"username",label:"What is ur username?",style:TextInputStyle.Short},{id:"edition",label:"Do you play on java or bedrock?",style:TextInputStyle.Short},{id:"ban_reason",label:"What did you get banned for?",style:TextInputStyle.Paragraph},{id:"ban_id",label:"What is ur ban id?",style:TextInputStyle.Short}] }
};

const ticketCmd = new SlashCommandBuilder().setName("ticket").setDescription("ThunderSMP ticket tools")
  .addSubcommand(s=>s.setName("panel").setDescription("Post the ThunderSMP ticket panel"))
  .addSubcommand(s=>s.setName("add").setDescription("Add a user to this ticket").addUserOption(o=>o.setName("user").setDescription("User to add").setRequired(true)))
  .addSubcommand(s=>s.setName("remove").setDescription("Remove a user from this ticket").addUserOption(o=>o.setName("user").setDescription("User to remove").setRequired(true)))
  .addSubcommand(s=>s.setName("rename").setDescription("Rename this ticket").addStringOption(o=>o.setName("name").setDescription("New channel name").setRequired(true).setMaxLength(90)));
const closeCmd = new SlashCommandBuilder().setName("close").setDescription("Close this ticket")
  .addStringOption(o=>o.setName("reason").setDescription("Reason for closing").setRequired(true).setMaxLength(500));
const requestCmd = new SlashCommandBuilder().setName("request").setDescription("Ticket requests")
  .addSubcommand(s=>s.setName("close").setDescription("Schedule this ticket to close in 12 hours"));

const client = new Client({intents:[GatewayIntentBits.Guilds]});
const rest = new REST({version:"10"}).setToken(process.env.DISCORD_TOKEN);

function cfgFor(ch) { return Object.values(TICKETS).find(t=>t.category===ch?.parentId); }
function isTicket(ch) { return ch?.type===ChannelType.GuildText && Boolean(cfgFor(ch)); }
function cleanName(s) { return s.toLowerCase().replace(/[^a-z0-9-]/g,"-").replace(/-+/g,"-").replace(/^-|-$/g,"").slice(0,90)||"ticket"; }
function authorized(member, userId, ch) {
  const cfg=cfgFor(ch); if(!cfg) return false;
  const owner=ch.topic?.match(/TS_OWNER=(\d+)/)?.[1]===userId;
  const staff=cfg.staff.some(id=>member?.roles?.cache?.has(id));
  const admin=member?.permissions?.has(PermissionFlagsBits.ManageChannels);
  return owner||staff||admin;
}
function panelEmbed() {
  return new EmbedBuilder().setColor(YELLOW)
    .setDescription(":Thundersmp: **ThunderSMP Support :Thundersmp:**\n\n**ThunderSMP Support tickets**\nWelcome to the Ticket Support System! Please choose a category below to create a ticket.")
    .setImage("attachment://thundersmp-season-one.webp")
    .setFooter({text:"⚠️ Do not open tickets for no reason — abuse may result in a punishment. | Made by flixyy"});
}
function menuRow() {
  return new ActionRowBuilder().addComponents(new StringSelectMenuBuilder()
    .setCustomId("ts_ticket_select").setPlaceholder("Choose a ticket category...").setMinValues(1).setMaxValues(1)
    .addOptions(Object.entries(TICKETS).map(([value,t])=>({label:t.label,value,description:t.description,emoji:t.emoji}))));
}
async function closeTicket(ch, user, reason) {
  const e=new EmbedBuilder().setColor(YELLOW).setTitle("🔒 ThunderSMP Ticket Closed")
    .setDescription(`**Closed by:** ${user.tag||user.username}\n**Reason:** ${reason}\n\nThis channel will be deleted in 10 seconds.`)
    .setFooter({text:"ThunderSMP • Made by flixyy"}).setTimestamp();
  await ch.send({embeds:[e]});
  setTimeout(()=>ch.delete(`Ticket closed: ${reason}`).catch(()=>{}),10000);
}
async function scanTimers() {
  for(const guild of client.guilds.cache.values()) {
    await guild.channels.fetch().catch(()=>{});
    for(const cfg of Object.values(TICKETS)) {
      const cat=guild.channels.cache.get(cfg.category);
      if(!cat) continue;
      for(const ch of cat.children.cache.values()) {
        if(!isTicket(ch)) continue;
        const raw=(ch.topic||"").split("|").find(x=>x.startsWith(TIMER_KEY));
        const due=raw?Number(raw.slice(TIMER_KEY.length)):0;
        if(due && Date.now()>=due) {
          const cleanTopic=(ch.topic||"").split("|").filter(x=>!x.startsWith(TIMER_KEY)).join("|");
          await ch.setTopic(cleanTopic.slice(0,1024),"12-hour auto-close timer expired").catch(()=>{});
          await ch.send("⏰ The requested 12-hour ticket close timer has expired.").catch(()=>{});
          await closeTicket(ch,client.user,"The requested 12-hour auto-close timer expired.").catch(()=>{});
        }
      }
    }
  }
}

client.once("ready",async()=>{
  console.log(`Logged in as ${client.user.tag}`);
  await scanTimers().catch(console.error);
  setInterval(()=>scanTimers().catch(console.error),60000);
});

client.on("interactionCreate",async i=>{
 try {
  if(i.isChatInputCommand()) {
    if(i.commandName==="ticket" && i.options.getSubcommand()==="panel") {
      if(!i.memberPermissions?.has(PermissionFlagsBits.Administrator)) return i.reply({content:"Only administrators can post the ticket panel.",ephemeral:true});
      const cat=await i.guild.channels.fetch(PANEL_CATEGORY_ID).catch(()=>null);
      if(!cat||cat.type!==ChannelType.GuildCategory) return i.reply({content:"Ticket panel category not found. Check its ID.",ephemeral:true});
      let ch=cat.children.cache.find(c=>c.type===ChannelType.GuildText&&c.name==="open-a-ticket");
      if(!ch) ch=await i.guild.channels.create({name:"open-a-ticket",type:ChannelType.GuildText,parent:cat.id,topic:"ThunderSMP ticket panel"});
      await ch.send({embeds:[panelEmbed()],components:[menuRow()],files:[new AttachmentBuilder(BANNER,{name:"thundersmp-season-one.webp"})]});
      return i.reply({content:`Ticket panel posted in ${ch}.`,ephemeral:true});
    }
    if(i.commandName==="close") {
      if(!isTicket(i.channel)) return i.reply({content:"Use this command inside a ticket.",ephemeral:true});
      if(!authorized(i.member,i.user.id,i.channel)) return i.reply({content:"You do not have permission to close this ticket.",ephemeral:true});
      await i.reply({content:"Closing ticket...",ephemeral:true});
      return closeTicket(i.channel,i.user,i.options.getString("reason",true));
    }
    if(i.commandName==="request"&&i.options.getSubcommand()==="close") {
      if(!isTicket(i.channel)) return i.reply({content:"Use this command inside a ticket.",ephemeral:true});
      if(!authorized(i.member,i.user.id,i.channel)) return i.reply({content:"You cannot schedule this ticket's closure.",ephemeral:true});
      const due=Date.now()+12*60*60*1000;
      const parts=(i.channel.topic||"").split("|").filter(x=>!x.startsWith(TIMER_KEY));
      parts.push(TIMER_KEY+due);
      await i.channel.setTopic(parts.join("|").slice(0,1024),"12-hour auto close scheduled");
      return i.reply({content:`⏰ This ticket will automatically close <t:${Math.floor(due/1000)}:R>.`});
    }
    if(i.commandName==="ticket") {
      const sub=i.options.getSubcommand();
      if(!isTicket(i.channel)) return i.reply({content:"Use this command inside a ticket.",ephemeral:true});
      if(!authorized(i.member,i.user.id,i.channel)) return i.reply({content:"You do not have permission to manage this ticket.",ephemeral:true});
      if(sub==="add") {
        const u=i.options.getUser("user",true);
        await i.channel.permissionOverwrites.edit(u.id,{ViewChannel:true,SendMessages:true,ReadMessageHistory:true,AttachFiles:true,EmbedLinks:true});
        return i.reply({content:`Added ${u} to this ticket.`,allowedMentions:{users:[u.id]}});
      }
      if(sub==="remove") {
        const u=i.options.getUser("user",true), owner=i.channel.topic?.match(/TS_OWNER=(\d+)/)?.[1];
        if(u.id===owner) return i.reply({content:"You cannot remove the ticket creator.",ephemeral:true});
        await i.channel.permissionOverwrites.delete(u.id).catch(()=>i.channel.permissionOverwrites.edit(u.id,{ViewChannel:false}));
        return i.reply({content:`Removed ${u.tag} from this ticket.`});
      }
      if(sub==="rename") {
        const name=cleanName(i.options.getString("name",true));
        await i.channel.setName(name);
        return i.reply({content:`Ticket renamed to **${name}**.`});
      }
    }
  }

  if(i.isStringSelectMenu()&&i.customId==="ts_ticket_select") {
    const type=i.values[0], cfg=TICKETS[type];
    if(!cfg) return i.reply({content:"Invalid ticket type.",ephemeral:true});
    const modal=new ModalBuilder().setCustomId(`ts_modal:${type}`).setTitle(`${cfg.label} Ticket`);
    for(const q of cfg.questions) {
      const input=new TextInputBuilder().setCustomId(q.id).setLabel(q.label.slice(0,45))
        .setStyle(q.style).setPlaceholder(q.placeholder||q.label).setRequired(true)
        .setMaxLength(q.style===TextInputStyle.Paragraph?1000:100);
      modal.addComponents(new ActionRowBuilder().addComponents(input));
    }
    return i.showModal(modal);
  }

  if(i.isModalSubmit()&&i.customId.startsWith("ts_modal:")) {
    const type=i.customId.split(":")[1], cfg=TICKETS[type];
    if(!cfg) return i.reply({content:"Invalid ticket type.",ephemeral:true});
    await i.deferReply({ephemeral:true});
    const cat=await i.guild.channels.fetch(cfg.category).catch(()=>null);
    if(!cat||cat.type!==ChannelType.GuildCategory) return i.editReply("The ticket category is missing or its ID is incorrect.");
    const perms=[
      {id:i.guild.roles.everyone.id,deny:[PermissionFlagsBits.ViewChannel]},
      {id:i.user.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.AttachFiles,PermissionFlagsBits.EmbedLinks]},
      {id:client.user.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.ManageChannels,PermissionFlagsBits.AttachFiles,PermissionFlagsBits.EmbedLinks]},
      ...cfg.staff.map(id=>({id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.AttachFiles,PermissionFlagsBits.EmbedLinks]}))
    ];
    const ch=await i.guild.channels.create({name:`${type.replace("_","-")}-${cleanName(i.user.username).slice(0,35)}`,type:ChannelType.GuildText,parent:cat.id,permissionOverwrites:perms,topic:`ThunderSMP ${cfg.label} | TS_OWNER=${i.user.id}`});
    const fields=cfg.questions.map(q=>({name:q.id==="other_username"?"What is the other person's username?":q.label,value:i.fields.getTextInputValue(q.id).slice(0,1024)||"Not provided",inline:false}));
    const embed=new EmbedBuilder().setColor(YELLOW).setTitle(`⚡ THUNDERSMP • ${cfg.label.toUpperCase()}`)
      .setDescription(`Ticket opened by ${i.user}.\nThe relevant staff team has been notified.`)
      .addFields({name:"Ticket Creator",value:`${i.user.tag} (${i.user.id})`},...fields)
      .setImage("attachment://thundersmp-season-one.webp")
      .setFooter({text:"⚠️ Do not open tickets for no reason — abuse may result in a punishment. | Made by flixyy"}).setTimestamp();
    const closeBtn=new ButtonBuilder().setCustomId("ts_close_button").setLabel("Close Ticket").setEmoji("🔒").setStyle(ButtonStyle.Danger);
    await ch.send({content:`${i.user} ${cfg.staff.map(id=>`<@&${id}>`).join(" ")}`,embeds:[embed],components:[new ActionRowBuilder().addComponents(closeBtn)],files:[new AttachmentBuilder(BANNER,{name:"thundersmp-season-one.webp"})],allowedMentions:{users:[i.user.id],roles:cfg.staff}});
    return i.editReply(`Your ticket has been created: ${ch}`);
  }

  if(i.isButton()&&i.customId==="ts_close_button") {
    if(!isTicket(i.channel)) return i.reply({content:"This is not a ticket channel.",ephemeral:true});
    if(!authorized(i.member,i.user.id,i.channel)) return i.reply({content:"Only the ticket creator or assigned staff can close this ticket.",ephemeral:true});
    await i.reply({content:"Closing ticket...",ephemeral:true});
    return closeTicket(i.channel,i.user,"Closed using the close button.");
  }
 } catch(err) {
  console.error(err);
  const msg="Something went wrong. Check the bot console.";
  if(i.deferred||i.replied) await i.followUp({content:msg,ephemeral:true}).catch(()=>{});
  else await i.reply({content:msg,ephemeral:true}).catch(()=>{});
 }
});

(async()=>{
 await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID,process.env.GUILD_ID),{body:[ticketCmd.toJSON(),closeCmd.toJSON(),requestCmd.toJSON()]});
 console.log("Registered ThunderSMP ticket slash commands.");
 await client.login(process.env.DISCORD_TOKEN);
})();
