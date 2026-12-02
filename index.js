
import {
  Client,
  GatewayIntentBits,
  Partials,
  ActivityType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  REST,
  Routes
} from "discord.js";

import dotenv from "dotenv";
dotenv.config();

// ==========================================
// THUNDERSMP CONFIGURATION
// ==========================================

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;

const WEBSITE = "thundersmp.org";

const PANEL_CATEGORY_ID = "1568733802606501948";
const PANEL_CHANNEL_NAME = "tickets";

const ACTIVITY_CHANNEL_ID = "1562115959781724320";

const TICKET_CATEGORIES = {
  support: "1577708660052721745",
  player_report: "1577708724242612264",
  staff_report: "1577708781523968145",
  bug_report: "1577708859479302316",
  ban_appeal: "1577708908720693258"
};

const STAFF_ROLES = {
  support: [
    "1562115958275965045",
    "1562115958275965046",
    "1562115958275965048",
    "1562115958288683119"
  ],

  player_report: [
    "1562115958288683119",
    "1562115958275965047",
    "1562115958288683120",
    "1562115958288683121",
    "1562115958288683122"
  ],

  staff_report: [
    "1562115958288683121",
    "1562115958288683122",
    "1562160942450475078"
  ],

  bug_report: [
    "1562115958288683120",
    "1562115958288683121",
    "1562115958288683123",
    "1562115958288683122",
    "1562160942450475078"
  ],

  ban_appeal: [
    "1562115958275965048",
    "1562115958288683119",
    "1562115958288683120",
    "1562115958288683121",
    "1562115958288683122",
    "1562160942450475078"
  ]
};

const TICKET_TYPES = {
  support: {
    label: "General Support",
    emoji: "🎫",
    description: "Get help with something on ThunderSMP."
  },
  player_report: {
    label: "Player Report",
    emoji: "🚨",
    description: "Report a player breaking the rules."
  },
  staff_report: {
    label: "Staff Report",
    emoji: "🛡️",
    description: "Submit a report about a staff member."
  },
  bug_report: {
    label: "Bug Report",
    emoji: "🐛",
    description: "Report a bug or issue."
  },
  ban_appeal: {
    label: "Ban Appeal",
    emoji: "⚖️",
    description: "Appeal a punishment."
  }
};

const BRAND_COLOR = 0x5865F2;

// ==========================================
// CLIENT
// ==========================================

if (!TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error("Missing DISCORD_TOKEN, CLIENT_ID or GUILD_ID in environment variables.");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers
  ],
  partials: [Partials.Channel]
});

// ==========================================
// HELPERS
// ==========================================

function makeEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(BRAND_COLOR)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: "ThunderSMP • thundersmp.org" })
    .setTimestamp();
}

function getTicketInfo(channel) {
  if (!channel?.topic) return null;

  const ownerMatch = channel.topic.match(/owner:(\d+)/);
  const typeMatch = channel.topic.match(/type:([a-z_]+)/);

  if (!ownerMatch || !typeMatch) return null;

  return {
    ownerId: ownerMatch[1],
    type: typeMatch[1]
  };
}

function isTicket(channel) {
  return Boolean(getTicketInfo(channel));
}

function isTicketStaff(member, type) {
  if (!member || !type) return false;

  if (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.permissions.has(PermissionFlagsBits.ManageChannels)
  ) {
    return true;
  }

  const roles = STAFF_ROLES[type] || [];

  return roles.some(roleId => member.roles.cache.has(roleId));
}

function canManageTicket(member, channel) {
  const info = getTicketInfo(channel);

  if (!info || !member) return false;

  return (
    member.id === info.ownerId ||
    isTicketStaff(member, info.type)
  );
}

function getTicketStaffOverwrites(type) {
  return (STAFF_ROLES[type] || []).map(roleId => ({
    id: roleId,
    allow: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory,
      PermissionFlagsBits.AttachFiles,
      PermissionFlagsBits.EmbedLinks
    ]
  }));
}

function ticketButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ts_ticket_close")
      .setLabel("Close Ticket")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Danger)
  );
}

function closeRequestButtons(disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ts_close_request_confirm")
      .setLabel("Close Ticket")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled),

    new ButtonBuilder()
      .setCustomId("ts_close_request_cancel")
      .setLabel("Keep Open")
      .setEmoji("🔓")
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled)
  );
}

// ==========================================
// TICKET CLOSING
// ==========================================

async function closeTicket(channel, closedBy, reason = "No reason provided.") {
  const info = getTicketInfo(channel);

  if (!info) {
    throw new Error("This is not a recognised ticket channel.");
  }

  const creatorId = info.ownerId;

  const closeEmbed = makeEmbed(
    "🔒 Ticket Closed",
    `Your ThunderSMP ticket has been closed.\n\n` +
    `**Ticket:** ${channel.name}\n` +
    `**Closed by:** ${closedBy.tag || closedBy.username || closedBy.id}\n` +
    `**Reason:** ${reason}`
  );

  try {
    const creator = await client.users.fetch(creatorId);
    await creator.send({ embeds: [closeEmbed] });
  } catch (error) {
    console.warn(`Could not DM ticket creator ${creatorId}:`, error.message);
  }

  try {
    await channel.send({
      embeds: [
        makeEmbed(
          "🔒 Ticket Closed",
          `This ticket has been closed by ${closedBy}.\n\n` +
          `**Reason:** ${reason}\n\n` +
          "This channel will be deleted in 10 seconds."
        )
      ]
    });
  } catch (error) {
    console.warn("Could not send closing message:", error.message);
  }

  setTimeout(async () => {
    try {
      await channel.delete("ThunderSMP ticket closed");
    } catch (error) {
      console.error("Could not delete ticket channel:", error);
    }
  }, 10000);
}

// ==========================================
// TICKET PANEL
// ==========================================

async function findOrCreatePanelChannel(guild) {
  const category = await guild.channels.fetch(PANEL_CATEGORY_ID);

  if (!category || category.type !== ChannelType.GuildCategory) {
    throw new Error("The configured ticket panel category could not be found.");
  }

  let channel = guild.channels.cache.find(
    c =>
      c.name === PANEL_CHANNEL_NAME &&
      c.parentId === PANEL_CATEGORY_ID &&
      c.type === ChannelType.GuildText
  );

  if (!channel) {
    channel = await guild.channels.create({
      name: PANEL_CHANNEL_NAME,
      type: ChannelType.GuildText,
      parent: PANEL_CATEGORY_ID,
      topic: "ThunderSMP ticket panel"
    });
  }

  return channel;
}

async function postTicketPanel(guild) {
  const channel = await findOrCreatePanelChannel(guild);

  const embed = makeEmbed(
    "🎫 ThunderSMP Support",
    "Welcome to the ThunderSMP support centre!\n\n" +
    "Please select the type of ticket you would like to open below.\n\n" +
    "Our team will respond as soon as possible. Please do not open multiple tickets for the same issue."
  );

  const menu = new StringSelectMenuBuilder()
    .setCustomId("ts_ticket_select")
    .setPlaceholder("Select a ticket category...")
    .addOptions(
      Object.entries(TICKET_TYPES).map(([value, type]) => ({
        label: type.label,
        description: type.description,
        emoji: type.emoji,
        value
      }))
    );

  await channel.send({
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(menu)
    ]
  });

  return channel;
}

// ==========================================
// CREATE TICKET
// ==========================================

async function createTicket(interaction, type, description) {
  const guild = interaction.guild;
  const user = interaction.user;

  const categoryId = TICKET_CATEGORIES[type];

  if (!categoryId) {
    return interaction.reply({
      content: "That ticket category is not configured.",
      ephemeral: true
    });
  }

  const category = await guild.channels.fetch(categoryId);

  if (!category || category.type !== ChannelType.GuildCategory) {
    return interaction.reply({
      content: "The ticket category could not be found. Please contact an administrator.",
      ephemeral: true
    });
  }

  const existing = guild.channels.cache.find(channel => {
    const info = getTicketInfo(channel);
    return info?.ownerId === user.id;
  });

  if (existing) {
    return interaction.reply({
      content: `You already have an open ticket: ${existing}`,
      ephemeral: true
    });
  }

  const member = await guild.members.fetch(user.id);

  const overwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel]
    },
    {
      id: user.id,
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
        PermissionFlagsBits.ManageMessages
      ]
    },
    ...getTicketStaffOverwrites(type)
  ];

  const safeName = user.username
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .slice(0, 20);

  const channel = await guild.channels.create({
    name: `${type}-${safeName}`,
    type: ChannelType.GuildText,
    parent: categoryId,
    topic: `owner:${user.id};type:${type}`,
    permissionOverwrites: overwrites
  });

  const ticketEmbed = makeEmbed(
    `${TICKET_TYPES[type].emoji} ${TICKET_TYPES[type].label}`,
    `Welcome ${user}!\n\n` +
    "**Ticket Information**\n" +
    `**Created by:** ${user.tag}\n` +
    `**Category:** ${TICKET_TYPES[type].label}\n\n` +
    "**Description:**\n" +
    `${description}\n\n` +
    "Please wait for a member of our team to respond."
  );

  await channel.send({
    content: `${user} ${(STAFF_ROLES[type] || []).map(id => `<@&${id}>`).join(" ")}`,
    embeds: [ticketEmbed],
    components: [ticketButtons()]
  });

  await interaction.reply({
    content: `Your ticket has been created: ${channel}`,
    ephemeral: true
  });
}

// ==========================================
// SLASH COMMANDS
// ==========================================

const commands = [
  new SlashCommandBuilder()
    .setName("ticket")
    .setDescription("ThunderSMP ticket management")
    .addSubcommand(sub =>
      sub
        .setName("panel")
        .setDescription("Post the ticket panel")
    )
    .addSubcommand(sub =>
      sub
        .setName("add")
        .setDescription("Add a member to this ticket")
        .addUserOption(option =>
          option.setName("user")
            .setDescription("The member to add")
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName("remove")
        .setDescription("Remove a member from this ticket")
        .addUserOption(option =>
          option.setName("user")
            .setDescription("The member to remove")
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName("rename")
        .setDescription("Rename this ticket")
        .addStringOption(option =>
          option.setName("name")
            .setDescription("The new ticket channel name")
            .setRequired(true)
        )
    ),

  new SlashCommandBuilder()
    .setName("close")
    .setDescription("Close your ticket")
    .addStringOption(option =>
      option.setName("reason")
        .setDescription("Reason for closing the ticket")
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("request")
    .setDescription("Ticket close requests")
    .addSubcommand(sub =>
      sub
        .setName("close")
        .setDescription("Request that the ticket creator closes this ticket")
    )
];

// ==========================================
// REGISTER COMMANDS
// ==========================================

async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(TOKEN);

  // Clear old global commands.
  await rest.put(
    Routes.applicationCommands(CLIENT_ID),
    { body: [] }
  );

  // Register the current commands in the configured server.
  await rest.put(
    Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
    { body: commands.map(command => command.toJSON()) }
  );

  console.log("ThunderSMP slash commands registered.");
}

// ==========================================
// INTERACTION HANDLER
// ==========================================

client.on("interactionCreate", async interaction => {
  try {

    // --------------------------------------
    // TICKET SELECT MENU
    // --------------------------------------

    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === "ts_ticket_select"
    ) {
      const type = interaction.values[0];

      if (!TICKET_TYPES[type]) {
        return interaction.reply({
          content: "Invalid ticket category.",
          ephemeral: true
        });
      }

      const modal = new ModalBuilder()
        .setCustomId(`ts_ticket_modal_${type}`)
        .setTitle(`Create ${TICKET_TYPES[type].label}`);

      const descriptionInput = new TextInputBuilder()
        .setCustomId("description")
        .setLabel("Please describe your issue")
        .setPlaceholder("Explain what happened and include any useful information...")
        .setStyle(TextInputStyle.Paragraph)
        .setMinLength(5)
        .setMaxLength(1500)
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder().addComponents(descriptionInput)
      );

      return interaction.showModal(modal);
    }

    // --------------------------------------
    // TICKET CREATION MODAL
    // --------------------------------------

    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("ts_ticket_modal_")
    ) {
      const type = interaction.customId.replace("ts_ticket_modal_", "");
      const description = interaction.fields.getTextInputValue("description");

      return createTicket(interaction, type, description);
    }

    // --------------------------------------
    // BUTTONS
    // --------------------------------------

    if (interaction.isButton()) {
      const channel = interaction.channel;
      const info = getTicketInfo(channel);

      if (!info) {
        return interaction.reply({
          content: "This button can only be used inside a ticket.",
          ephemeral: true
        });
      }

      // ------------------------------------
      // DIRECT CLOSE BUTTON
      // ------------------------------------

      if (interaction.customId === "ts_ticket_close") {
        if (!canManageTicket(interaction.member, channel)) {
          return interaction.reply({
            content: "You do not have permission to close this ticket.",
            ephemeral: true
          });
        }

        return closeTicket(
          channel,
          interaction.user,
          "Ticket closed using the close button."
        ).then(() => {
          if (!interaction.replied && !interaction.deferred) {
            return interaction.reply({
              content: "Ticket closing...",
              ephemeral: true
            });
          }
        });
      }

      // ------------------------------------
      // CLOSE REQUEST CONFIRM
      // ONLY THE TICKET CREATOR CAN CONFIRM
      // ------------------------------------

      if (interaction.customId === "ts_close_request_confirm") {
        if (interaction.user.id !== info.ownerId) {
          return interaction.reply({
            content: "Only the original ticket creator can confirm or reject this close request.",
            ephemeral: true
          });
        }

        await interaction.update({
          embeds: [
            makeEmbed(
              "🔒 Ticket Closure Confirmed",
              `The ticket creator ${interaction.user} has confirmed that this ticket should be closed.\n\nThis channel will be deleted in 10 seconds.`
            )
          ],
          components: [closeRequestButtons(true)]
        });

        return closeTicket(
          channel,
          interaction.user,
          "The ticket creator confirmed the close request."
        );
      }

      // ------------------------------------
      // CLOSE REQUEST CANCEL
      // ONLY THE TICKET CREATOR CAN KEEP IT OPEN
      // ------------------------------------

      if (interaction.customId === "ts_close_request_cancel") {
        if (interaction.user.id !== info.ownerId) {
          return interaction.reply({
            content: "Only the original ticket creator can confirm or reject this close request.",
            ephemeral: true
          });
        }

        return interaction.update({
          embeds: [
            makeEmbed(
              "🔓 Ticket Kept Open",
              `The ticket creator ${interaction.user} has chosen to keep this ticket open.\n\nYou can continue using this ticket as normal.`
            )
          ],
          components: [closeRequestButtons(true)]
        });
      }
    }

    // --------------------------------------
    // SLASH COMMANDS
    // --------------------------------------

    if (!interaction.isChatInputCommand()) return;

    // --------------------------------------
    // /TICKET PANEL
    // --------------------------------------

    if (interaction.commandName === "ticket") {
      const subcommand = interaction.options.getSubcommand();

      if (subcommand === "panel") {
        if (!interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) {
          return interaction.reply({
            content: "You need Administrator permissions to post the ticket panel.",
            ephemeral: true
          });
        }

        await interaction.deferReply({ ephemeral: true });

        const channel = await postTicketPanel(interaction.guild);

        return interaction.editReply(
          `The ThunderSMP ticket panel has been posted in ${channel}.`
        );
      }

      // Other ticket commands require a ticket channel.
      const channel = interaction.channel;
      const info = getTicketInfo(channel);

      if (!info) {
        return interaction.reply({
          content: "This command can only be used inside a ticket.",
          ephemeral: true
        });
      }

      if (!canManageTicket(interaction.member, channel)) {
        return interaction.reply({
          content: "You do not have permission to manage this ticket.",
          ephemeral: true
        });
      }

      // ------------------------------------
      // /TICKET ADD
      // ------------------------------------

      if (subcommand === "add") {
        const user = interaction.options.getUser("user");
        const member = await interaction.guild.members.fetch(user.id);

        await channel.permissionOverwrites.edit(member.id, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
          AttachFiles: true,
          EmbedLinks: true
        });

        return interaction.reply({
          embeds: [
            makeEmbed(
              "➕ Member Added",
              `${user} has been added to this ticket.`
            )
          ]
        });
      }

      // ------------------------------------
      // /TICKET REMOVE
      // ------------------------------------

      if (subcommand === "remove") {
        const user = interaction.options.getUser("user");

        if (user.id === info.ownerId) {
          return interaction.reply({
            content: "You cannot remove the original ticket creator.",
            ephemeral: true
          });
        }

        await channel.permissionOverwrites.delete(user.id);

        return interaction.reply({
          embeds: [
            makeEmbed(
              "➖ Member Removed",
              `${user} has been removed from this ticket.`
            )
          ]
        });
      }

      // ------------------------------------
      // /TICKET RENAME
      // ------------------------------------

      if (subcommand === "rename") {
        const name = interaction.options.getString("name");

        const safeName = name
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, "-")
          .replace(/-+/g, "-")
          .slice(0, 90);

        await channel.setName(safeName);

        return interaction.reply({
          embeds: [
            makeEmbed(
              "✏️ Ticket Renamed",
              `This ticket has been renamed to **${safeName}**.`
            )
          ]
        });
      }
    }

    // --------------------------------------
    // /CLOSE
    // --------------------------------------

    if (interaction.commandName === "close") {
      const channel = interaction.channel;

      if (!isTicket(channel)) {
        return interaction.reply({
          content: "This command can only be used inside a ticket.",
          ephemeral: true
        });
      }

      if (!canManageTicket(interaction.member, channel)) {
        return interaction.reply({
          content: "You do not have permission to close this ticket.",
          ephemeral: true
        });
      }

      const reason =
        interaction.options.getString("reason") || "No reason provided.";

      await interaction.reply({
        content: "Ticket closing...",
        ephemeral: true
      });

      return closeTicket(channel, interaction.user, reason);
    }

    // --------------------------------------
    // /REQUEST CLOSE
    // --------------------------------------

    if (
      interaction.commandName === "request" &&
      interaction.options.getSubcommand() === "close"
    ) {
      const channel = interaction.channel;
      const info = getTicketInfo(channel);

      if (!info) {
        return interaction.reply({
          content: "This command can only be used inside a ticket.",
          ephemeral: true
        });
      }

      if (!canManageTicket(interaction.member, channel)) {
        return interaction.reply({
          content: "You do not have permission to request ticket closure.",
          ephemeral: true
        });
      }

      const requestEmbed = makeEmbed(
        "🔒 Ticket Closure Request",
        `A request has been made to close this ticket.\n\n` +
        `**Requested by:** ${interaction.user}\n` +
        `**Ticket creator:** <@${info.ownerId}>\n\n` +
        `The original ticket creator must choose one of the options below.\n\n` +
        "🔴 **Close Ticket** — Confirm and close this ticket.\n" +
        "🟢 **Keep Open** — Reject the request and keep the ticket open."
      );

      await channel.send({
        content: `<@${info.ownerId}>`,
        embeds: [requestEmbed],
        components: [closeRequestButtons()]
      });

      return interaction.reply({
        content: "Your close request has been sent to the ticket creator.",
        ephemeral: true
      });
    }

  } catch (error) {
    console.error("Interaction error:", error);

    if (interaction.isRepliable()) {
      const message = {
        content: "Something went wrong while processing that action. Please try again.",
        ephemeral: true
      };

      try {
        if (interaction.deferred) {
          await interaction.editReply(message);
        } else if (!interaction.replied) {
          await interaction.reply(message);
        }
      } catch {
        // The interaction may have expired.
      }
    }
  }
});

// ==========================================
// WELCOME MESSAGE
// ==========================================

client.on("guildMemberAdd", async member => {
  try {
    const channel = await member.guild.channels.fetch(ACTIVITY_CHANNEL_ID);

    if (!channel || !channel.isTextBased()) return;

    const welcomeEmbed = new EmbedBuilder()
      .setColor(BRAND_COLOR)
      .setAuthor({
        name: "ThunderSMP • New Member",
        iconURL: member.guild.iconURL({ size: 256 }) || undefined
      })
      .setTitle("⚡ Welcome to ThunderSMP!")
      .setDescription(
        `Welcome ${member}!\n\n` +
        "We're glad to have you here. Make sure to read the server rules and enjoy your time on ThunderSMP!\n\n" +
        `**Username:** ${member.user.tag}\n` +
        `**Member number:** ${member.guild.memberCount}`
      )
      .setThumbnail(member.user.displayAvatarURL({ size: 512 }))
      .setFooter({ text: "thundersmp.org" })
      .setTimestamp();

    await channel.send({
      embeds: [welcomeEmbed]
    });

  } catch (error) {
    console.error("Welcome message error:", error);
  }
});

// ==========================================
// READY
// ==========================================

client.once("ready", async () => {
  console.log(`Logged in as ${client.user.tag}`);

  client.user.setPresence({
    activities: [
      {
        name: WEBSITE,
        type: ActivityType.Watching
      }
    ],
    status: "online"
  });

  try {
    await registerCommands();
    console.log("ThunderSMP bot is ready.");
  } catch (error) {
    console.error("Could not register slash commands:", error);
  }
});

// ==========================================
// LOGIN
// ==========================================

client.login(TOKEN);
