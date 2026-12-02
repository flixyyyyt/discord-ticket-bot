require("dotenv").config();
const {
  Client, GatewayIntentBits, Partials, REST, Routes,
  SlashCommandBuilder, ChannelType, PermissionFlagsBits,
  EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder,
  ModalBuilder, TextInputBuilder, TextInputStyle, ButtonBuilder,
  ButtonStyle, AttachmentBuilder
} = require("discord.js");
const path = require("node:path");

const requiredEnv = ["DISCORD_TOKEN", "CLIENT_ID", "GUILD_ID"];
for (const key of requiredEnv) {
  if (!process.env[key]) {
    console.error(`Missing ${key} in .env`);
    process.exit(1);
  }
}

const YELLOW = 0xFFD43B;
const BANNER_PATH = path.join(__dirname, "assets", "thundersmp-season-one.webp");
const PANEL_CATEGORY_ID = "1568733802606501948";

const TICKETS = {
  support: {
    label: "Support",
    emoji: "💬",
    description: "Get help with an issue or question.",
    category: "1577708660052721745",
    staff: ["1562115958275965045", "1562115958275965046", "1562115958275965048", "1562115958288683119"],
    questions: [
      { id: "username", label: "What is ur username?", style: TextInputStyle.Short },
      { id: "issue", label: "What is ur issue?", style: TextInputStyle.Paragraph }
    ]
  },
  player_report: {
    label: "Player Reports",
    emoji: "👤",
    description: "Report a player breaking the rules.",
    category: "1577708724242612264",
    staff: ["1562115958288683119", "1562115958275965047", "1562115958288683120", "1562115958288683121", "1562115958288683122"],
    questions: [
      { id: "username", label: "What is ur username?", style: TextInputStyle.Short },
      { id: "other_username", label: "What is the over persons username?", style: TextInputStyle.Short },
      { id: "reason", label: "why are u reporting this player?", style: TextInputStyle.Paragraph }
    ]
  },
  staff_report: {
    label: "Staff Reports",
    emoji: "🛡️",
    description: "Report a member of the staff team.",
    category: "1577708781523968143",
    staff: ["1562115958288683121", "1562115958288683122", "1562160942450475078"],
    questions: [
      { id: "username", label: "What is ur username?", style: TextInputStyle.Short },
      { id: "other_username", label: "What is the over persons username?", style: TextInputStyle.Short },
      { id: "reason", label: "why are u reporting this player?", style: TextInputStyle.Paragraph }
    ]
  },
  bug_report: {
    label: "Bug Report",
    emoji: "🐛",
    description: "Report a server bug or issue.",
    category: "1577708859479302316",
    staff: ["1562115958288683120", "1562115958288683121", "1562115958288683123", "1562115958288683122", "1562160942450475078"],
    questions: [
      { id: "username", label: "What is ur username?", style: TextInputStyle.Short },
      { id: "edition", label: "Which platform?", placeholder: "Did you discover this bug on bedrock or java?", style: TextInputStyle.Short }
    ]
  },
  ban_appeal: {
    label: "Unban Appeal",
    emoji: "🔨",
    description: "Appeal a ban or punishment.",
    category: "1577708908720693258",
    staff: ["1562115958275965048", "1562115958288683119", "1562115958288683120", "1562115958288683121", "1562115958288683122", "1562160942450475078"],
    questions: [
      { id: "username", label: "What is ur username?", style: TextInputStyle.Short },
      { id: "edition", label: "Do you play on java or bedrock?", style: TextInputStyle.Short },
      { id: "ban_reason", label: "What did you get banned for?", style: TextInputStyle.Paragraph },
      { id: "ban_id", label: "What is ur ban id?", style: TextInputStyle.Short }
    ]
  }
};

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
  partials: [Partials.Channel]
});

const panelCommand = new SlashCommandBuilder()
  .setName("ticket-panel")
  .setDescription("Post the ThunderSMP ticket panel")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);
  await rest.put(
    Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
    { body: [panelCommand.toJSON()] }
  );
  console.log("Registered /ticket-panel");
}

function buildPanelEmbed() {
  return new EmbedBuilder()
    .setColor(YELLOW)
    .setTitle("⚡ THUNDERSMP SUPPORT TICKETS")
    .setDescription(
      "Welcome to **ThunderSMP Season One** ticket support!\n\n" +
      "Please select the category that best matches your issue from the dropdown below.\n" +
      "A private ticket will be created and the relevant staff team will be notified.\n\n" +
      "⚠️ Please do not open unnecessary tickets or spam the support team."
    )
    .setImage("attachment://thundersmp-season-one.webp")
    .setFooter({ text: "THUNDERSMP • SEASON ONE" });
}

function buildMenu() {
  const menu = new StringSelectMenuBuilder()
    .setCustomId("thundersmp_ticket_select")
    .setPlaceholder("Choose a ticket category...")
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(Object.entries(TICKETS).map(([value, item]) => ({
      label: item.label,
      value,
      description: item.description,
      emoji: item.emoji
    })));
  return new ActionRowBuilder().addComponents(menu);
}

function safeChannelPart(value) {
  return value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 18) || "player";
}

client.once("ready", () => {
  console.log(`Logged in as ${client.user.tag}`);
});

client.on("interactionCreate", async interaction => {
  try {
    if (interaction.isChatInputCommand() && interaction.commandName === "ticket-panel") {
      const panelCategory = await interaction.guild.channels.fetch(PANEL_CATEGORY_ID).catch(() => null);
      if (!panelCategory || panelCategory.type !== ChannelType.GuildCategory) {
        return interaction.reply({
          content: "I couldn't find the configured ThunderSMP ticket-panel category. Check the category ID in index.js.",
          ephemeral: true
        });
      }

      let panelChannel = panelCategory.children.cache.find(ch => ch.type === ChannelType.GuildText && ch.name === "open-a-ticket");
      if (!panelChannel) {
        panelChannel = await interaction.guild.channels.create({
          name: "open-a-ticket",
          type: ChannelType.GuildText,
          parent: panelCategory.id,
          topic: "Open a ThunderSMP Season One support ticket here."
        });
      }

      const banner = new AttachmentBuilder(BANNER_PATH, { name: "thundersmp-season-one.webp" });
      await panelChannel.send({
        embeds: [buildPanelEmbed()],
        components: [buildMenu()],
        files: [banner]
      });
      return interaction.reply({ content: `ThunderSMP ticket panel posted in ${panelChannel}.`, ephemeral: true });
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "thundersmp_ticket_select") {
      const type = interaction.values[0];
      const config = TICKETS[type];
      if (!config) return interaction.reply({ content: "That ticket category is not valid.", ephemeral: true });

      const modal = new ModalBuilder()
        .setCustomId(`thundersmp_modal:${type}`)
        .setTitle(`${config.label} Ticket`);

      for (const q of config.questions) {
        const input = new TextInputBuilder()
          .setCustomId(q.id)
          .setLabel(q.label.slice(0, 45))
          .setStyle(q.style)
          .setPlaceholder(q.placeholder || q.label)
          .setRequired(true)
          .setMaxLength(q.style === TextInputStyle.Paragraph ? 1000 : 100);
        modal.addComponents(new ActionRowBuilder().addComponents(input));
      }
      return interaction.showModal(modal);
    }

    if (interaction.isModalSubmit() && interaction.customId.startsWith("thundersmp_modal:")) {
      const type = interaction.customId.split(":")[1];
      const config = TICKETS[type];
      if (!config) return interaction.reply({ content: "That ticket category is not valid.", ephemeral: true });

      await interaction.deferReply({ ephemeral: true });

      const category = await interaction.guild.channels.fetch(config.category).catch(() => null);
      if (!category || category.type !== ChannelType.GuildCategory) {
        return interaction.editReply("The configured ticket category is missing or is not a category. Please contact an administrator.");
      }

      const staffRoles = config.staff;
      const permissionOverwrites = [
        { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
          id: interaction.user.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks]
        },
        {
          id: client.user.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks]
        },
        ...staffRoles.map(roleId => ({
          id: roleId,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks]
        }))
      ];

      const channel = await interaction.guild.channels.create({
        name: `${type.replace("_", "-")}-${safeChannelPart(interaction.user.username)}`,
        type: ChannelType.GuildText,
        parent: category.id,
        permissionOverwrites,
        topic: `ThunderSMP ${config.label} ticket • Opened by ${interaction.user.tag} (${interaction.user.id})`
      });

      const answers = config.questions.map(q => ({
        name: q.label,
        value: interaction.fields.getTextInputValue(q.id).slice(0, 1024) || "Not provided",
        inline: false
      }));

      const detailsEmbed = new EmbedBuilder()
        .setColor(YELLOW)
        .setTitle(`⚡ THUNDERSMP • ${config.label.toUpperCase()}`)
        .setDescription(`Ticket opened by ${interaction.user}.\nPlease wait for the relevant staff team to respond.`)
        .addFields(
          { name: "Ticket Creator", value: `${interaction.user.tag} (${interaction.user.id})`, inline: false },
          ...answers
        )
        .setFooter({ text: "THUNDERSMP • SEASON ONE" })
        .setTimestamp();

      const closeButton = new ButtonBuilder()
        .setCustomId("thundersmp_close_ticket")
        .setLabel("Close Ticket")
        .setEmoji("🔒")
        .setStyle(ButtonStyle.Danger);

      const roleMentions = staffRoles.map(id => `<@&${id}>`).join(" ");
      await channel.send({
        content: `${interaction.user} ${roleMentions}`,
        embeds: [detailsEmbed],
        components: [new ActionRowBuilder().addComponents(closeButton)],
        allowedMentions: { users: [interaction.user.id], roles: staffRoles }
      });

      return interaction.editReply(`Your ${config.label.toLowerCase()} ticket has been created: ${channel}`);
    }

    if (interaction.isButton() && interaction.customId === "thundersmp_close_ticket") {
      const channel = interaction.channel;
      const member = interaction.member;
      const isOwner = channel.topic?.includes(`(${interaction.user.id})`);
      const canManage = member.permissions?.has(PermissionFlagsBits.ManageChannels);
      const isAssignedStaff = Object.values(TICKETS).some(t =>
        t.staff.some(roleId => member.roles?.cache?.has(roleId))
      );

      if (!isOwner && !canManage && !isAssignedStaff) {
        return interaction.reply({ content: "Only the ticket creator or assigned staff can close this ticket.", ephemeral: true });
      }

      await interaction.reply({ content: "🔒 This ticket is being closed. This channel will be deleted in 5 seconds." });
      setTimeout(() => channel.delete("ThunderSMP ticket closed").catch(() => {}), 5000);
    }
  } catch (error) {
    console.error(error);
    const message = "Something went wrong. Please check the bot console and configuration.";
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp({ content: message, ephemeral: true }).catch(() => {});
    } else {
      await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
    }
  }
});

(async () => {
  await registerCommands();
  await client.login(process.env.DISCORD_TOKEN);
})();
