
import dotenv from "dotenv";
import {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder
} from "discord.js";

import path from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

for (const key of ["DISCORD_TOKEN", "CLIENT_ID", "GUILD_ID"]) {
  if (!process.env[key]) {
    throw new Error(`Missing ${key} in environment variables.`);
  }
}

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;

// Optional: put your panel category ID in FadeHost variables.
// If missing or invalid, the bot will find/create "ticket-panel".
const PANEL_CATEGORY_ID = process.env.PANEL_CATEGORY_ID || "";

const YELLOW = 0xFFD43B;
const TIMER_KEY = "TS_AUTO_CLOSE_AT=";
const BANNER = path.join(__dirname, "assets", "thundersmp-season-one.webp");

const TICKETS = {
  support: {
    label: "Support",
    emoji: "💬",
    description: "Get help with an issue or question.",
    category: "1577708660052721745",
    staff: [
      "1562115958275965045",
      "1562115958275965046",
      "1562115958275965048",
      "1562115958288683119"
    ],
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
    staff: [
      "1562115958288683119",
      "1562115958275965047",
      "1562115958288683120",
      "1562115958288683121",
      "1562115958288683122"
    ],
    questions: [
      { id: "username", label: "What is ur username?", style: TextInputStyle.Short },
      { id: "other_username", label: "What is the other person's username?", style: TextInputStyle.Short },
      { id: "reason", label: "Why are you reporting this player?", style: TextInputStyle.Paragraph }
    ]
  },

  staff_report: {
    label: "Staff Reports",
    emoji: "🛡️",
    description: "Report a member of the staff team.",
    category: "1577708781523968143",
    staff: [
      "1562115958288683121",
      "1562115958288683122",
      "1562160942450475078"
    ],
    questions: [
      { id: "username", label: "What is ur username?", style: TextInputStyle.Short },
      { id: "other_username", label: "What is the other person's username?", style: TextInputStyle.Short },
      { id: "reason", label: "Why are you reporting this staff member?", style: TextInputStyle.Paragraph }
    ]
  },

  bug_report: {
    label: "Bug Report",
    emoji: "🐛",
    description: "Report a server bug or issue.",
    category: "1577708859479302316",
    staff: [
      "1562115958288683120",
      "1562115958288683121",
      "1562115958288683123",
      "1562115958288683122",
      "1562160942450475078"
    ],
    questions: [
      { id: "username", label: "What is ur username?", style: TextInputStyle.Short },
      {
        id: "edition",
        label: "Which platform?",
        placeholder: "Bedrock or Java?",
        style: TextInputStyle.Short
      }
    ]
  },

  ban_appeal: {
    label: "Unban Appeal",
    emoji: "🔨",
    description: "Appeal a ban or punishment.",
    category: "1577708908720693258",
    staff: [
      "1562115958275965048",
      "1562115958288683119",
      "1562115958288683120",
      "1562115958288683121",
      "1562115958288683122",
      "1562160942450475078"
    ],
    questions: [
      { id: "username", label: "What is ur username?", style: TextInputStyle.Short },
      { id: "edition", label: "Do you play on Java or Bedrock?", style: TextInputStyle.Short },
      { id: "ban_reason", label: "What did you get banned for?", style: TextInputStyle.Paragraph },
      { id: "ban_id", label: "What is your ban ID?", style: TextInputStyle.Short }
    ]
  }
};

// -------------------- SLASH COMMANDS --------------------

const ticketCmd = new SlashCommandBuilder()
  .setName("ticket")
  .setDescription("ThunderSMP ticket tools")
  .addSubcommand(s =>
    s.setName("panel").setDescription("Post the ThunderSMP ticket panel")
  )
  .addSubcommand(s =>
    s.setName("add")
      .setDescription("Add a user to this ticket")
      .addUserOption(o =>
        o.setName("user").setDescription("User to add").setRequired(true)
      )
  )
  .addSubcommand(s =>
    s.setName("remove")
      .setDescription("Remove a user from this ticket")
      .addUserOption(o =>
        o.setName("user").setDescription("User to remove").setRequired(true)
      )
  )
  .addSubcommand(s =>
    s.setName("rename")
      .setDescription("Rename this ticket")
      .addStringOption(o =>
        o.setName("name")
          .setDescription("New channel name")
          .setRequired(true)
          .setMaxLength(90)
      )
  );

const closeCmd = new SlashCommandBuilder()
  .setName("close")
  .setDescription("Close this ticket")
  .addStringOption(o =>
    o.setName("reason")
      .setDescription("Reason for closing")
      .setRequired(true)
      .setMaxLength(500)
  );

const requestCmd = new SlashCommandBuilder()
  .setName("request")
  .setDescription("Ticket requests")
  .addSubcommand(s =>
    s.setName("close").setDescription("Schedule this ticket to close in 12 hours")
  );

const COMMANDS = [
  ticketCmd.toJSON(),
  closeCmd.toJSON(),
  requestCmd.toJSON()
];

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const rest = new REST({ version: "10" }).setToken(TOKEN);

// -------------------- HELPERS --------------------

function cfgFor(channel) {
  return Object.values(TICKETS).find(t => t.category === channel?.parentId);
}

function isTicket(channel) {
  return channel?.type === ChannelType.GuildText && Boolean(cfgFor(channel));
}

function cleanName(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 90) || "ticket";
}

function authorized(member, userId, channel) {
  const cfg = cfgFor(channel);
  if (!cfg) return false;

  const owner = channel.topic?.match(/TS_OWNER=(\d+)/)?.[1] === userId;
  const staff = cfg.staff.some(id => member?.roles?.cache?.has(id));
  const admin = member?.permissions?.has(PermissionFlagsBits.ManageChannels);

  return owner || staff || admin;
}

function panelEmbed() {
  return new EmbedBuilder()
    .setColor(YELLOW)
    .setDescription(
      ":Thundersmp: **ThunderSMP Support :Thundersmp:**\n\n" +
      "**ThunderSMP Support tickets**\n" +
      "Welcome to the Ticket Support System! Please choose a category below to create a ticket."
    )
    .setImage("attachment://thundersmp-season-one.webp")
    .setFooter({
      text: "⚠️ Do not open tickets for no reason — abuse may result in a punishment. | Made by flixyy"
    });
}

function menuRow() {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId("ts_ticket_select")
      .setPlaceholder("Choose a ticket category...")
      .setMinValues(1)
      .setMaxValues(1)
      .addOptions(
        Object.entries(TICKETS).map(([value, ticket]) => ({
          label: ticket.label,
          value,
          description: ticket.description,
          emoji: ticket.emoji
        }))
      )
  );
}

async function getPanelCategory(guild) {
  // First try the category ID supplied in FadeHost variables.
  if (PANEL_CATEGORY_ID) {
    const existing = await guild.channels.fetch(PANEL_CATEGORY_ID).catch(() => null);

    if (existing?.type === ChannelType.GuildCategory) {
      return existing;
    }

    console.warn("PANEL_CATEGORY_ID is invalid or is not a category. Using fallback.");
  }

  // Try to find an existing category by name.
  await guild.channels.fetch().catch(() => null);

  let category = guild.channels.cache.find(
    channel =>
      channel.type === ChannelType.GuildCategory &&
      channel.name.toLowerCase() === "ticket-panel"
  );

  // Create it if it does not exist.
  if (!category) {
    category = await guild.channels.create({
      name: "ticket-panel",
      type: ChannelType.GuildCategory
    });
    console.log("Created the ticket-panel category.");
  }

  return category;
}

async function closeTicket(channel, user, reason) {
  const embed = new EmbedBuilder()
    .setColor(YELLOW)
    .setTitle("🔒 ThunderSMP Ticket Closed")
    .setDescription(
      `**Closed by:** ${user.tag || user.username}\n` +
      `**Reason:** ${reason}\n\n` +
      "This channel will be deleted in 10 seconds."
    )
    .setFooter({ text: "ThunderSMP • Made by flixyy" })
    .setTimestamp();

  await channel.send({ embeds: [embed] });

  setTimeout(() => {
    channel.delete(`Ticket closed: ${reason}`).catch(console.error);
  }, 10000);
}

// -------------------- REMOVE OLD COMMANDS --------------------

async function removeOldCommands() {
  // Remove the old global /ticket-add command, if it exists.
  const globalCommands = await rest
    .get(Routes.applicationCommands(CLIENT_ID))
    .catch(() => []);

  for (const command of globalCommands) {
    if (command.name === "ticket-add") {
      await rest.delete(
        Routes.applicationCommand(CLIENT_ID, command.id)
      ).catch(console.error);

      console.log("Removed old global /ticket-add command.");
    }
  }

  // Remove the old guild /ticket-add command, if it exists.
  const guildCommands = await rest.get(
    Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID)
  );

  for (const command of guildCommands) {
    if (command.name === "ticket-add") {
      await rest.delete(
        Routes.applicationGuildCommand(CLIENT_ID, GUILD_ID, command.id)
      ).catch(console.error);

      console.log("Removed old guild /ticket-add command.");
    }
  }
}

// -------------------- AUTO CLOSE --------------------

async function scanTimers() {
  for (const guild of client.guilds.cache.values()) {
    await guild.channels.fetch().catch(() => null);

    for (const cfg of Object.values(TICKETS)) {
      const category = guild.channels.cache.get(cfg.category);
      if (!category || category.type !== ChannelType.GuildCategory) continue;

      for (const channel of category.children.cache.values()) {
        if (!isTicket(channel)) continue;

        const raw = (channel.topic || "")
          .split("|")
          .find(part => part.startsWith(TIMER_KEY));

        const due = raw ? Number(raw.slice(TIMER_KEY.length)) : 0;

        if (due && Date.now() >= due) {
          const cleanTopic = (channel.topic || "")
            .split("|")
            .filter(part => !part.startsWith(TIMER_KEY))
            .join("|");

          await channel.setTopic(
            cleanTopic.slice(0, 1024),
            "12-hour auto-close timer expired"
          ).catch(() => null);

          await channel.send(
            "⏰ The requested 12-hour ticket close timer has expired."
          ).catch(() => null);

          await closeTicket(
            channel,
            client.user,
            "The requested 12-hour auto-close timer expired."
          ).catch(console.error);
        }
      }
    }
  }
}

// -------------------- BOT READY --------------------

client.once("ready", async () => {
  console.log(`Logged in as ${client.user.tag}`);

  await scanTimers().catch(console.error);

  setInterval(() => {
    scanTimers().catch(console.error);
  }, 60000);
});

// -------------------- INTERACTIONS --------------------

client.on("interactionCreate", async interaction => {
  try {
    // Slash commands
    if (interaction.isChatInputCommand()) {

      // POST TICKET PANEL
      if (
        interaction.commandName === "ticket" &&
        interaction.options.getSubcommand() === "panel"
      ) {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
          return interaction.reply({
            content: "Only administrators can post the ticket panel.",
            ephemeral: true
          });
        }

        await interaction.deferReply({ ephemeral: true });

        const category = await getPanelCategory(interaction.guild);

        let channel = category.children.cache.find(
          child =>
            child.type === ChannelType.GuildText &&
            child.name === "open-a-ticket"
        );

        if (!channel) {
          channel = await interaction.guild.channels.create({
            name: "open-a-ticket",
            type: ChannelType.GuildText,
            parent: category.id,
            topic: "ThunderSMP ticket panel"
          });
        }

        const files = [];

        try {
          files.push(
            new AttachmentBuilder(BANNER, {
              name: "thundersmp-season-one.webp"
            })
          );
        } catch (error) {
          console.error("Could not attach banner:", error);
        }

        await channel.send({
          embeds: [panelEmbed()],
          components: [menuRow()],
          files
        });

        return interaction.editReply(
          `Ticket panel posted in ${channel}.`
        );
      }

      // CLOSE TICKET
      if (interaction.commandName === "close") {
        if (!isTicket(interaction.channel)) {
          return interaction.reply({
            content: "Use this command inside a ticket.",
            ephemeral: true
          });
        }

        if (!authorized(interaction.member, interaction.user.id, interaction.channel)) {
          return interaction.reply({
            content: "You do not have permission to close this ticket.",
            ephemeral: true
          });
        }

        await interaction.reply({
          content: "Closing ticket...",
          ephemeral: true
        });

        return closeTicket(
          interaction.channel,
          interaction.user,
          interaction.options.getString("reason", true)
        );
      }

      // REQUEST AUTO CLOSE
      if (
        interaction.commandName === "request" &&
        interaction.options.getSubcommand() === "close"
      ) {
        if (!isTicket(interaction.channel)) {
          return interaction.reply({
            content: "Use this command inside a ticket.",
            ephemeral: true
          });
        }

        if (!authorized(interaction.member, interaction.user.id, interaction.channel)) {
          return interaction.reply({
            content: "You cannot schedule this ticket's closure.",
            ephemeral: true
          });
        }

        const due = Date.now() + 12 * 60 * 60 * 1000;

        const parts = (interaction.channel.topic || "")
          .split("|")
          .filter(part => !part.startsWith(TIMER_KEY));

        parts.push(TIMER_KEY + due);

        await interaction.channel.setTopic(
          parts.join("|").slice(0, 1024),
          "12-hour auto close scheduled"
        );

        return interaction.reply({
          content: `⏰ This ticket will automatically close <t:${Math.floor(due / 1000)}:R>.`
        });
      }

      // TICKET ADD / REMOVE / RENAME
      if (interaction.commandName === "ticket") {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === "panel") return;

        if (!isTicket(interaction.channel)) {
          return interaction.reply({
            content: "Use this command inside a ticket.",
            ephemeral: true
          });
        }

        if (!authorized(interaction.member, interaction.user.id, interaction.channel)) {
          return interaction.reply({
            content: "You do not have permission to manage this ticket.",
            ephemeral: true
          });
        }

        if (subcommand === "add") {
          const user = interaction.options.getUser("user", true);

          await interaction.channel.permissionOverwrites.edit(user.id, {
            ViewChannel: true,
            SendMessages: true,
            ReadMessageHistory: true,
            AttachFiles: true,
            EmbedLinks: true
          });

          return interaction.reply({
            content: `Added ${user} to this ticket.`,
            allowedMentions: { users: [user.id] }
          });
        }

        if (subcommand === "remove") {
          const user = interaction.options.getUser("user", true);
          const owner = interaction.channel.topic?.match(/TS_OWNER=(\d+)/)?.[1];

          if (user.id === owner) {
            return interaction.reply({
              content: "You cannot remove the ticket creator.",
              ephemeral: true
            });
          }

          await interaction.channel.permissionOverwrites
            .delete(user.id)
            .catch(() =>
              interaction.channel.permissionOverwrites.edit(user.id, {
                ViewChannel: false
              })
            );

          return interaction.reply({
            content: `Removed ${user.tag} from this ticket.`
          });
        }

        if (subcommand === "rename") {
          const name = cleanName(
            interaction.options.getString("name", true)
          );

          await interaction.channel.setName(name);

          return interaction.reply({
            content: `Ticket renamed to **${name}**.`
          });
        }
      }
    }

    // TICKET CATEGORY SELECT MENU
    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === "ts_ticket_select"
    ) {
      const type = interaction.values[0];
      const cfg = TICKETS[type];

      if (!cfg) {
        return interaction.reply({
          content: "Invalid ticket type.",
          ephemeral: true
        });
      }

      const modal = new ModalBuilder()
        .setCustomId(`ts_modal:${type}`)
        .setTitle(`${cfg.label} Ticket`);

      for (const question of cfg.questions) {
        const input = new TextInputBuilder()
          .setCustomId(question.id)
          .setLabel(question.label.slice(0, 45))
          .setStyle(question.style)
          .setPlaceholder(question.placeholder || question.label)
          .setRequired(true)
          .setMaxLength(
            question.style === TextInputStyle.Paragraph ? 1000 : 100
          );

        modal.addComponents(
          new ActionRowBuilder().addComponents(input)
        );
      }

      return interaction.showModal(modal);
    }

    // TICKET MODAL SUBMISSION
    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("ts_modal:")
    ) {
      const type = interaction.customId.split(":")[1];
      const cfg = TICKETS[type];

      if (!cfg) {
        return interaction.reply({
          content: "Invalid ticket type.",
          ephemeral: true
        });
      }

      await interaction.deferReply({ ephemeral: true });

      const category = await interaction.guild.channels
        .fetch(cfg.category)
        .catch(() => null);

      if (!category || category.type !== ChannelType.GuildCategory) {
        return interaction.editReply(
          `The ${cfg.label} ticket category is missing or its category ID is incorrect.`
        );
      }

      const permissions = [
        {
          id: interaction.guild.roles.everyone.id,
          deny: [PermissionFlagsBits.ViewChannel]
        },
        {
          id: interaction.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.EmbedLinks
          ]
        },
        {
          id: client.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.EmbedLinks
          ]
        },
        ...cfg.staff.map(id => ({
          id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.EmbedLinks
          ]
        }))
      ];

      const channel = await interaction.guild.channels.create({
        name: `${type.replace("_", "-")}-${cleanName(interaction.user.username).slice(0, 35)}`,
        type: ChannelType.GuildText,
        parent: category.id,
        permissionOverwrites: permissions,
        topic: `ThunderSMP ${cfg.label} | TS_OWNER=${interaction.user.id}`
      });

      const fields = cfg.questions.map(question => ({
        name: question.id === "other_username"
          ? "What is the other person's username?"
          : question.label,
        value: interaction.fields.getTextInputValue(question.id).slice(0, 1024) || "Not provided",
        inline: false
      }));

      const embed = new EmbedBuilder()
        .setColor(YELLOW)
        .setTitle(`⚡ THUNDERSMP • ${cfg.label.toUpperCase()}`)
        .setDescription(
          `Ticket opened by ${interaction.user}.\nThe relevant staff team has been notified.`
        )
        .addFields(
          {
            name: "Ticket Creator",
            value: `${interaction.user.tag} (${interaction.user.id})`
          },
          ...fields
        )
        .setImage("attachment://thundersmp-season-one.webp")
        .setFooter({
          text: "⚠️ Do not open tickets for no reason — abuse may result in a punishment. | Made by flixyy"
        })
        .setTimestamp();

      const closeButton = new ButtonBuilder()
        .setCustomId("ts_close_button")
        .setLabel("Close Ticket")
        .setEmoji("🔒")
        .setStyle(ButtonStyle.Danger);

      const files = [];

      try {
        files.push(
          new AttachmentBuilder(BANNER, {
            name: "thundersmp-season-one.webp"
          })
        );
      } catch (error) {
        console.error("Could not attach banner:", error);
      }

      await channel.send({
        content: `${interaction.user} ${cfg.staff.map(id => `<@&${id}>`).join(" ")}`,
        embeds: [embed],
        components: [
          new ActionRowBuilder().addComponents(closeButton)
        ],
        files,
        allowedMentions: {
          users: [interaction.user.id],
          roles: cfg.staff
        }
      });

      return interaction.editReply(
        `Your ticket has been created: ${channel}`
      );
    }

    // CLOSE BUTTON
    if (
      interaction.isButton() &&
      interaction.customId === "ts_close_button"
    ) {
      if (!isTicket(interaction.channel)) {
        return interaction.reply({
          content: "This is not a ticket channel.",
          ephemeral: true
        });
      }

      if (!authorized(interaction.member, interaction.user.id, interaction.channel)) {
        return interaction.reply({
          content: "Only the ticket creator or assigned staff can close this ticket.",
          ephemeral: true
        });
      }

      await interaction.reply({
        content: "Closing ticket...",
        ephemeral: true
      });

      return closeTicket(
        interaction.channel,
        interaction.user,
        "Closed using the close button."
      );
    }

  } catch (error) {
    console.error("Interaction error:", error);

    const message = "Something went wrong. Check the bot console.";

    if (interaction.deferred || interaction.replied) {
      await interaction.followUp({
        content: message,
        ephemeral: true
      }).catch(() => null);
    } else {
      await interaction.reply({
        content: message,
        ephemeral: true
      }).catch(() => null);
    }
  }
});

// -------------------- START BOT --------------------

async function startBot() {
  console.log("Removing old commands...");

  await removeOldCommands();

  console.log("Registering current ticket commands...");

  await rest.put(
    Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
    { body: COMMANDS }
  );

  console.log("ThunderSMP commands registered.");

  await client.login(TOKEN);
}

startBot().catch(error => {
  console.error("Bot startup failed:", error);
  process.exit(1);
});
