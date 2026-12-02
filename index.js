
import "dotenv/config";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ActivityType,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  ModalBuilder,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
} from "discord.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// FadeHost Variables:
// DISCORD_TOKEN
// CLIENT_ID
// GUILD_ID

// EXISTING CHANNEL FOR THE TICKET PANEL
const PANEL_CATEGORY_ID = "1568733802606501948";
const PANEL_CHANNEL_NAME = "tickets";

// CHANNEL FOR WELCOME / ACTIVITY ANNOUNCEMENTS
const ACTIVITY_CHANNEL_ID = "1562115959781724320";

// BOT STATUS
const WEBSITE = "thundersmp.org";

// OPTIONAL PANEL AND TICKET BANNER
const BANNER_PATH = path.join(
  __dirname,
  "assets",
  "thundersmp-season-one.webp"
);

const YELLOW = 0xffd43b;
const AUTO_DELETE_DELAY_MS = 10_000;

// TICKET CATEGORIES AND STAFF ROLES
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
      "1562115958288683119",
    ],
    questions: [
      {
        id: "username",
        label: "What is your username?",
        style: TextInputStyle.Short,
      },
      {
        id: "issue",
        label: "What is your issue?",
        style: TextInputStyle.Paragraph,
      },
    ],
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
      "1562115958288683122",
    ],
    questions: [
      {
        id: "username",
        label: "What is your username?",
        style: TextInputStyle.Short,
      },
      {
        id: "other_username",
        label: "Other player's username?",
        style: TextInputStyle.Short,
      },
      {
        id: "reason",
        label: "Why are you reporting this player?",
        style: TextInputStyle.Paragraph,
      },
    ],
  },

  staff_report: {
    label: "Staff Reports",
    emoji: "🛡️",
    description: "Report a member of the staff team.",
    category: "1577708781523968143",
    staff: [
      "1562115958288683121",
      "1562115958288683122",
      "1562160942450475078",
    ],
    questions: [
      {
        id: "username",
        label: "What is your username?",
        style: TextInputStyle.Short,
      },
      {
        id: "other_username",
        label: "Staff member's username?",
        style: TextInputStyle.Short,
      },
      {
        id: "reason",
        label: "Why are you reporting this staff member?",
        style: TextInputStyle.Paragraph,
      },
    ],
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
      "1562160942450475078",
    ],
    questions: [
      {
        id: "username",
        label: "What is your username?",
        style: TextInputStyle.Short,
      },
      {
        id: "edition",
        label: "Which platform do you play on?",
        placeholder: "Java or Bedrock",
        style: TextInputStyle.Short,
      },
    ],
  },

  ban_appeal: {
    label: "Ban Appeal",
    emoji: "🔨",
    description: "Appeal a ban or punishment.",
    category: "1577708908720693258",
    staff: [
      "1562115958275965048",
      "1562115958288683119",
      "1562115958288683120",
      "1562115958288683121",
      "1562115958288683122",
      "1562160942450475078",
    ],
    questions: [
      {
        id: "username",
        label: "What is your Minecraft username?",
        style: TextInputStyle.Short,
      },
      {
        id: "edition",
        label: "Do you play Java or Bedrock?",
        style: TextInputStyle.Short,
      },
      {
        id: "ban_reason",
        label: "What did you get banned for?",
        style: TextInputStyle.Paragraph,
      },
      {
        id: "ban_id",
        label: "What is your ban ID?",
        style: TextInputStyle.Short,
      },
    ],
  },
};

// CHECK REQUIRED ENVIRONMENT VARIABLES
for (const key of [
  "DISCORD_TOKEN",
  "CLIENT_ID",
  "GUILD_ID",
]) {
  if (!process.env[key]) {
    throw new Error(
      `Missing ${key}. Add it in FadeHost > Variables.`
    );
  }
}

// DISCORD CLIENT
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
  ],
});

const rest = new REST({ version: "10" }).setToken(
  process.env.DISCORD_TOKEN
);

// ======================================================
// SLASH COMMANDS
// ======================================================

const ticketCommand = new SlashCommandBuilder()
  .setName("ticket")
  .setDescription("ThunderSMP ticket commands")

  .addSubcommand((s) =>
    s
      .setName("panel")
      .setDescription("Post the ticket panel in #tickets")
  )

  .addSubcommand((s) =>
    s
      .setName("add")
      .setDescription("Add a member to this ticket")
      .addUserOption((o) =>
        o
          .setName("user")
          .setDescription("Member to add")
          .setRequired(true)
      )
  )

  .addSubcommand((s) =>
    s
      .setName("remove")
      .setDescription("Remove a member from this ticket")
      .addUserOption((o) =>
        o
          .setName("user")
          .setDescription("Member to remove")
          .setRequired(true)
      )
  )

  .addSubcommand((s) =>
    s
      .setName("rename")
      .setDescription("Rename this ticket")
      .addStringOption((o) =>
        o
          .setName("name")
          .setDescription("New channel name")
          .setRequired(true)
          .setMaxLength(90)
      )
  );

const closeCommand = new SlashCommandBuilder()
  .setName("close")
  .setDescription("Close this ticket")
  .addStringOption((o) =>
    o
      .setName("reason")
      .setDescription("Reason for closing")
      .setRequired(true)
      .setMaxLength(500)
  );

const requestCommand = new SlashCommandBuilder()
  .setName("request")
  .setDescription("Ticket requests")
  .addSubcommand((s) =>
    s
      .setName("close")
      .setDescription("Request to close this ticket")
  );

// ======================================================
// HELPER FUNCTIONS
// ======================================================

function ticketConfig(channel) {
  return (
    Object.values(TICKETS).find(
      (t) => t.category === channel?.parentId
    ) ?? null
  );
}

function isTicket(channel) {
  return (
    channel?.type === ChannelType.GuildText &&
    Boolean(ticketConfig(channel))
  );
}

function safeChannelName(value) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 90) || "ticket"
  );
}

function ticketOwnerId(channel) {
  return (
    channel.topic?.match(/TS_OWNER=(\d+)/)?.[1] ??
    null
  );
}

async function memberCanManageTicket(
  guild,
  userId,
  channel
) {
  const config = ticketConfig(channel);

  if (!config) return false;

  if (ticketOwnerId(channel) === userId) {
    return true;
  }

  const member = await guild.members
    .fetch(userId)
    .catch(() => null);

  if (!member) return false;

  if (
    member.permissions.has(
      PermissionFlagsBits.Administrator
    ) ||
    member.permissions.has(
      PermissionFlagsBits.ManageChannels
    )
  ) {
    return true;
  }

  return config.staff.some((roleId) =>
    member.roles.cache.has(roleId)
  );
}

async function fetchCategory(
  guild,
  categoryId,
  label
) {
  const category = await guild.channels
    .fetch(categoryId)
    .catch(() => null);

  if (
    !category ||
    category.type !== ChannelType.GuildCategory
  ) {
    throw new Error(
      `${label} category ${categoryId} was not found or is not a category. Check that it belongs to this server.`
    );
  }

  return category;
}

// ======================================================
// TICKET PANEL
// ======================================================

function panelEmbed() {
  const embed = new EmbedBuilder()
    .setColor(YELLOW)
    .setTitle("⚡ ThunderSMP Support Centre")
    .setDescription(
      "**Need a hand? We've got you.**\n\n" +
      "Welcome to the official ThunderSMP support centre.\n\n" +
      "Choose the option that best matches what you need help with. Our team will be with you as soon as possible.\n\n" +
      "Please provide clear and honest information so we can help you as quickly as possible."
    )
    .setFooter({
      text: "ThunderSMP • thundersmp.org",
    })
    .setTimestamp();

  if (fs.existsSync(BANNER_PATH)) {
    embed.setImage(
      "attachment://thundersmp-season-one.webp"
    );
  }

  return embed;
}

function ticketMenu() {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId("ts_ticket_select")
      .setPlaceholder(
        "Select what you need help with..."
      )
      .addOptions(
        Object.entries(TICKETS).map(
          ([value, config]) => ({
            label: config.label,
            value,
            description: config.description,
            emoji: config.emoji,
          })
        )
      )
  );
}

async function postTicketPanel(guild) {
  const category = await fetchCategory(
    guild,
    PANEL_CATEGORY_ID,
    "Panel"
  );

  await guild.channels.fetch();

  const channel = guild.channels.cache.find(
    (c) =>
      c.type === ChannelType.GuildText &&
      c.parentId === category.id &&
      c.name === PANEL_CHANNEL_NAME
  );

  if (!channel) {
    throw new Error(
      `I couldn't find an existing #${PANEL_CHANNEL_NAME} text channel inside category ${PANEL_CATEGORY_ID}. The bot will not create another panel channel.`
    );
  }

  const files = fs.existsSync(BANNER_PATH)
    ? [
        new AttachmentBuilder(BANNER_PATH, {
          name: "thundersmp-season-one.webp",
        }),
      ]
    : [];

  await channel.send({
    embeds: [panelEmbed()],
    components: [ticketMenu()],
    files,
  });

  return channel;
}

// ======================================================
// CLOSE REQUEST EMBED AND BUTTONS
// ======================================================

function closeRequestEmbed(requester) {
  return new EmbedBuilder()
    .setColor(YELLOW)
    .setTitle("⚡ ThunderSMP • Ticket Closure Request")
    .setDescription(
      `${requester} has requested to close this ticket.\n\n` +
      "Before this ticket is closed, please review the request below.\n\n" +
      "**Would you like to confirm the closure or keep this ticket open?**"
    )
    .setThumbnail(
      requester.displayAvatarURL({ size: 256 })
    )
    .addFields({
      name: "Requested By",
      value: `${requester}`,
      inline: true,
    })
    .setFooter({
      text: "ThunderSMP • thundersmp.org",
    })
    .setTimestamp();
}

function closeRequestButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ts_close_request_confirm")
      .setLabel("Confirm Close")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Danger),

    new ButtonBuilder()
      .setCustomId("ts_close_request_cancel")
      .setLabel("Keep Open")
      .setEmoji("↩️")
      .setStyle(ButtonStyle.Secondary)
  );
}

async function sendCloseRequest(
  channel,
  requester
) {
  const recent = await channel.messages
    .fetch({ limit: 30 })
    .catch(() => null);

  const pending = recent?.find(
    (m) =>
      m.author.id === client.user.id &&
      m.components.length &&
      m.embeds[0]?.title ===
        "⚡ ThunderSMP • Ticket Closure Request"
  );

  if (pending) return false;

  await channel.send({
    embeds: [closeRequestEmbed(requester)],
    components: [closeRequestButtons()],
    allowedMentions: {
      users: [requester.id],
    },
  });

  return true;
}

// ======================================================
// TICKET CLOSING AND DM
// ======================================================

async function closeTicket(
  channel,
  closedBy,
  reason
) {
  const ownerId = ticketOwnerId(channel);
  const config = ticketConfig(channel);
  const owner = ownerId
    ? await client.users.fetch(ownerId).catch(() => null)
    : null;

  const openedAt = Math.floor(
    channel.createdTimestamp / 1000
  );

  const closedAt = Math.floor(Date.now() / 1000);

  const ticketType = config?.label ?? "Support";
  const ticketName = channel.name;

  // DM SENT TO THE TICKET CREATOR
  const closedEmbed = new EmbedBuilder()
    .setColor(YELLOW)
    .setTitle("🔒 Your ThunderSMP Ticket Is Closed")
    .setDescription(
      `Your **${ticketType}** ticket has now been closed.\n\n` +
      "Thank you for contacting the ThunderSMP team. We appreciate you taking the time to reach out.\n\n" +
      "Should you need any more help, you're always welcome to open another ticket."
    )
    .addFields(
      {
        name: "📋 Ticket Information",
        value:
          `**Category:** ${ticketType}\n` +
          `**Ticket Name:** #${ticketName}\n` +
          `**Opened:** <t:${openedAt}:f>`,
        inline: false,
      },
      {
        name: "🔒 Closure Information",
        value:
          `**Closed By:** ${closedBy}\n` +
          `**Closed:** <t:${closedAt}:f>\n` +
          `**Reason:** ${String(reason).slice(0, 900)}`,
        inline: false,
      }
    )
    .setFooter({
      text: "ThunderSMP • thundersmp.org",
    })
    .setTimestamp();

  if (owner) {
    closedEmbed.setThumbnail(
      owner.displayAvatarURL({ size: 256 })
    );
  }

  // SEND THE DM BEFORE DELETING THE CHANNEL
  if (owner) {
    await owner
      .send({
        embeds: [closedEmbed],
      })
      .catch((error) => {
        console.warn(
          `Could not DM ticket owner ${ownerId}:`,
          error.message
        );
      });
  }

  // SEND A CLOSURE MESSAGE IN THE TICKET
  const channelEmbed = new EmbedBuilder()
    .setColor(YELLOW)
    .setTitle("🔒 Ticket Closed")
    .setDescription(
      `This ticket has been closed by ${closedBy}.\n\n` +
      `**Reason:** ${String(reason).slice(0, 900)}\n\n` +
      "The channel will be deleted shortly."
    )
    .setFooter({
      text: "ThunderSMP • thundersmp.org",
    })
    .setTimestamp();

  await channel
    .send({
      embeds: [channelEmbed],
    })
    .catch(() => null);

  // DELETE CHANNEL AFTER 10 SECONDS
  setTimeout(() => {
    channel
      .delete(
        `Ticket closed by ${
          closedBy.tag ??
          closedBy.username ??
          "system"
        }: ${reason}`
      )
      .catch((error) =>
        console.error(
          "Ticket deletion failed:",
          error
        )
      );
  }, AUTO_DELETE_DELAY_MS);
}

// ======================================================
// CUSTOM WELCOME EMBED
// ======================================================

function welcomeEmbed(member) {
  return new EmbedBuilder()
    .setColor(YELLOW)
    .setTitle("⚡ Welcome to ThunderSMP!")
    .setDescription(
      `A new player has joined the adventure!\n\n` +
      `Everyone, welcome **${member.displayName}** to ThunderSMP!\n\n` +
      "We're glad to have you here. Get involved, meet the community, and enjoy your time on the server.\n\n" +
      "**Have a great time!**"
    )
    .setThumbnail(
      member.user.displayAvatarURL({
        size: 512,
        extension: "png",
      })
    )
    .addFields(
      {
        name: "👤 Player",
        value: `${member} • ${member.user.tag}`,
        inline: false,
      },
      {
        name: "🏆 Member Number",
        value: `#${member.guild.memberCount}`,
        inline: true,
      }
    )
    .setFooter({
      text: "ThunderSMP • thundersmp.org",
    })
    .setTimestamp();
}

// ======================================================
// ERROR HANDLER
// ======================================================

async function replyError(interaction, error) {
  console.error("Interaction failed:", error);

  const message =
    error?.message?.includes("category") ||
    error?.message?.includes("existing #tickets")
      ? error.message
      : "Something went wrong. Check the FadeHost console for the error details.";

  if (interaction.deferred || interaction.replied) {
    await interaction
      .followUp({
        content: message,
        ephemeral: true,
      })
      .catch(() => null);
  } else {
    await interaction
      .reply({
        content: message,
        ephemeral: true,
      })
      .catch(() => null);
  }
}

// ======================================================
// BOT READY AND ACTIVITY
// ======================================================

client.once("ready", () => {
  console.log(
    `ThunderSMP bot online as ${client.user.tag}`
  );

  // WATCHING THUNDERSMP.ORG
  client.user.setPresence({
    activities: [
      {
        name: WEBSITE,
        type: ActivityType.Watching,
      },
    ],
    status: "online",
  });

  console.log(
    `Bot activity set to Watching ${WEBSITE}`
  );

  console.log(
    `Welcome announcements will be sent to ${ACTIVITY_CHANNEL_ID}`
  );
});

// ======================================================
// NEW MEMBER WELCOME EVENT
// ======================================================

client.on("guildMemberAdd", async (member) => {
  try {
    const channel = await member.guild.channels
      .fetch(ACTIVITY_CHANNEL_ID)
      .catch(() => null);

    if (
      !channel ||
      channel.type !== ChannelType.GuildText
    ) {
      return console.warn(
        `Activity channel ${ACTIVITY_CHANNEL_ID} was not found or is not a text channel.`
      );
    }

    await channel.send({
      embeds: [welcomeEmbed(member)],
      allowedMentions: {
        users: [member.id],
      },
    });
  } catch (error) {
    console.error(
      "Welcome message failed:",
      error
    );
  }
});

// ======================================================
// INTERACTION HANDLER
// ======================================================

client.on("interactionCreate", async (interaction) => {
  try {

    // ----------------------------------------------
    // SLASH COMMANDS
    // ----------------------------------------------

    if (interaction.isChatInputCommand()) {

      // /ticket COMMANDS
      if (interaction.commandName === "ticket") {
        const sub =
          interaction.options.getSubcommand();

        // /ticket panel
        if (sub === "panel") {
          if (
            !interaction.memberPermissions?.has(
              PermissionFlagsBits.Administrator
            )
          ) {
            return interaction.reply({
              content:
                "Only administrators can post the ticket panel.",
              ephemeral: true,
            });
          }

          await interaction.deferReply({
            ephemeral: true,
          });

          const channel = await postTicketPanel(
            interaction.guild
          );

          return interaction.editReply(
            `Ticket panel posted in ${channel}.`
          );
        }

        // OTHER TICKET COMMANDS REQUIRE A TICKET CHANNEL
        if (!isTicket(interaction.channel)) {
          return interaction.reply({
            content:
              "Use this command inside a ticket.",
            ephemeral: true,
          });
        }

        if (
          !(await memberCanManageTicket(
            interaction.guild,
            interaction.user.id,
            interaction.channel
          ))
        ) {
          return interaction.reply({
            content:
              "You don't have permission to manage this ticket.",
            ephemeral: true,
          });
        }

        // /ticket add
        if (sub === "add") {
          const user = interaction.options.getUser(
            "user",
            true
          );

          await interaction.channel.permissionOverwrites.edit(
            user.id,
            {
              ViewChannel: true,
              SendMessages: true,
              ReadMessageHistory: true,
              AttachFiles: true,
              EmbedLinks: true,
            }
          );

          return interaction.reply({
            content: `Added ${user} to this ticket.`,
            allowedMentions: {
              users: [user.id],
            },
          });
        }

        // /ticket remove
        if (sub === "remove") {
          const user = interaction.options.getUser(
            "user",
            true
          );

          if (
            user.id === ticketOwnerId(
              interaction.channel
            )
          ) {
            return interaction.reply({
              content:
                "You can't remove the ticket creator.",
              ephemeral: true,
            });
          }

          await interaction.channel.permissionOverwrites
            .delete(user.id)
            .catch(() => null);

          return interaction.reply({
            content: `Removed ${user.username} from this ticket.`,
          });
        }

        // /ticket rename
        if (sub === "rename") {
          const name = safeChannelName(
            interaction.options.getString(
              "name",
              true
            )
          );

          await interaction.channel.setName(name);

          return interaction.reply({
            content: `Ticket renamed to **${name}**.`,
          });
        }
      }

      // /close
      if (interaction.commandName === "close") {
        if (!isTicket(interaction.channel)) {
          return interaction.reply({
            content:
              "Use this command inside a ticket.",
            ephemeral: true,
          });
        }

        if (
          !(await memberCanManageTicket(
            interaction.guild,
            interaction.user.id,
            interaction.channel
          ))
        ) {
          return interaction.reply({
            content:
              "You don't have permission to close this ticket.",
            ephemeral: true,
          });
        }

        await interaction.reply({
          content: "Closing this ticket...",
          ephemeral: true,
        });

        return closeTicket(
          interaction.channel,
          interaction.user,
          interaction.options.getString(
            "reason",
            true
          )
        );
      }

      // /request close
      if (
        interaction.commandName === "request" &&
        interaction.options.getSubcommand() === "close"
      ) {
        if (!isTicket(interaction.channel)) {
          return interaction.reply({
            content:
              "Use this command inside a ticket.",
            ephemeral: true,
          });
        }

        if (
          !(await memberCanManageTicket(
            interaction.guild,
            interaction.user.id,
            interaction.channel
          ))
        ) {
          return interaction.reply({
            content:
              "You don't have permission to request this ticket's closure.",
            ephemeral: true,
          });
        }

        const sent = await sendCloseRequest(
          interaction.channel,
          interaction.user
        );

        return interaction.reply({
          content: sent
            ? "Your closure request has been sent."
            : "There is already a pending closure request in this ticket.",
          ephemeral: true,
        });
      }
    }

    // ----------------------------------------------
    // TICKET DROPDOWN
    // ----------------------------------------------

    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === "ts_ticket_select"
    ) {
      const type = interaction.values[0];
      const config = TICKETS[type];

      if (!config) {
        return interaction.reply({
          content: "Invalid ticket category.",
          ephemeral: true,
        });
      }

      const modal = new ModalBuilder()
        .setCustomId(`ts_ticket_modal:${type}`)
        .setTitle(`${config.label} Ticket`);

      for (const q of config.questions) {
        const input = new TextInputBuilder()
          .setCustomId(q.id)
          .setLabel(q.label.slice(0, 45))
          .setStyle(q.style)
          .setRequired(true)
          .setMaxLength(
            q.style === TextInputStyle.Paragraph
              ? 1000
              : 100
          );

        if (q.placeholder) {
          input.setPlaceholder(
            q.placeholder.slice(0, 100)
          );
        }

        modal.addComponents(
          new ActionRowBuilder().addComponents(input)
        );
      }

      return interaction.showModal(modal);
    }

    // ----------------------------------------------
    // TICKET FORM SUBMISSION
    // ----------------------------------------------

    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith(
        "ts_ticket_modal:"
      )
    ) {
      const type =
        interaction.customId.split(":")[1];

      const config = TICKETS[type];

      if (!config) {
        return interaction.reply({
          content: "Invalid ticket category.",
          ephemeral: true,
        });
      }

      await interaction.deferReply({
        ephemeral: true,
      });

      // FETCH THE SELECTED TICKET CATEGORY
      const category = await fetchCategory(
        interaction.guild,
        config.category,
        `${config.label} ticket`
      );

      await interaction.guild.channels.fetch();

      // PREVENT DUPLICATE TICKETS
      const existing =
        interaction.guild.channels.cache.find(
          (c) =>
            c.type === ChannelType.GuildText &&
            c.parentId === category.id &&
            ticketOwnerId(c) === interaction.user.id
        );

      if (existing) {
        return interaction.editReply(
          `You already have an open ticket: ${existing}`
        );
      }

      // TICKET PERMISSIONS
      const overwrites = [
        {
          id: interaction.guild.roles.everyone.id,
          deny: [
            PermissionFlagsBits.ViewChannel,
          ],
        },
        {
          id: interaction.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.EmbedLinks,
          ],
        },
        {
          id: client.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.EmbedLinks,
          ],
        },
        ...config.staff.map((roleId) => ({
          id: roleId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.EmbedLinks,
          ],
        })),
      ];

      // CREATE TICKET IN THE CORRECT CATEGORY
      const channel =
        await interaction.guild.channels.create({
          name:
            `${type.replaceAll("_", "-")}-` +
            safeChannelName(
              interaction.user.username
            ).slice(0, 35),

          type: ChannelType.GuildText,
          parent: category.id,
          permissionOverwrites: overwrites,

          topic:
            `ThunderSMP ${config.label} | ` +
            `TS_OWNER=${interaction.user.id}`,

          reason:
            `${config.label} ticket opened by ` +
            interaction.user.tag,
        });

      // FORM ANSWERS
      const answers = config.questions.map((q) => ({
        name: q.label,
        value:
          interaction.fields
            .getTextInputValue(q.id)
            .slice(0, 1024) || "Not provided",
        inline: false,
      }));

      // TICKET EMBED
      const embed = new EmbedBuilder()
        .setColor(YELLOW)
        .setTitle(
          `⚡ THUNDERSMP • ${config.label.toUpperCase()}`
        )
        .setDescription(
          `Welcome ${interaction.user}!\n\n` +
          "Your ticket is now open. Our team has been notified and will assist you as soon as possible."
        )
        .addFields(
          {
            name: "Ticket Creator",
            value:
              `${interaction.user.tag} ` +
              `(${interaction.user.id})`,
          },
          ...answers
        )
        .setFooter({
          text: "ThunderSMP • thundersmp.org",
        })
        .setTimestamp();

      const files = fs.existsSync(BANNER_PATH)
        ? [
            new AttachmentBuilder(BANNER_PATH, {
              name: "thundersmp-season-one.webp",
            }),
          ]
        : [];

      if (files.length) {
        embed.setImage(
          "attachment://thundersmp-season-one.webp"
        );
      }

      // CLOSE BUTTON
      const closeButton = new ButtonBuilder()
        .setCustomId("ts_close_ticket")
        .setLabel("Close Ticket")
        .setEmoji("🔒")
        .setStyle(ButtonStyle.Danger);

      // SEND TICKET MESSAGE
      await channel.send({
        content:
          `${interaction.user} ` +
          config.staff
            .map((id) => `<@&${id}>`)
            .join(" "),

        embeds: [embed],

        components: [
          new ActionRowBuilder().addComponents(
            closeButton
          ),
        ],

        files,

        allowedMentions: {
          users: [interaction.user.id],
          roles: config.staff,
        },
      });

      return interaction.editReply(
        `Your ticket has been created: ${channel}`
      );
    }

    // ----------------------------------------------
    // BUTTONS
    // ----------------------------------------------

    if (interaction.isButton()) {

      // CLOSE TICKET BUTTON
      if (
        interaction.customId === "ts_close_ticket"
      ) {
        if (!isTicket(interaction.channel)) {
          return interaction.reply({
            content:
              "This isn't a ticket channel.",
            ephemeral: true,
          });
        }

        if (
          !(await memberCanManageTicket(
            interaction.guild,
            interaction.user.id,
            interaction.channel
          ))
        ) {
          return interaction.reply({
            content:
              "Only the ticket creator or assigned staff can close this ticket.",
            ephemeral: true,
          });
        }

        await interaction.reply({
          content: "Closing this ticket...",
          ephemeral: true,
        });

        return closeTicket(
          interaction.channel,
          interaction.user,
          "Closed using the ticket close button."
        );
      }

      // CLOSE REQUEST BUTTONS
      if (
        [
          "ts_close_request_confirm",
          "ts_close_request_cancel",
        ].includes(interaction.customId)
      ) {
        if (!isTicket(interaction.channel)) {
          return interaction.reply({
            content:
              "This ticket is no longer available.",
            ephemeral: true,
          });
        }

        if (
          !(await memberCanManageTicket(
            interaction.guild,
            interaction.user.id,
            interaction.channel
          ))
        ) {
          return interaction.reply({
            content:
              "Only the ticket creator or assigned staff can respond to this request.",
            ephemeral: true,
          });
        }

        // CANCEL CLOSURE
        if (
          interaction.customId ===
          "ts_close_request_cancel"
        ) {
          await interaction.update({
            embeds: [
              new EmbedBuilder()
                .setColor(YELLOW)
                .setTitle(
                  "⚡ ThunderSMP • Closure Request Cancelled"
                )
                .setDescription(
                  `The closure request was cancelled by ${interaction.user}.\n\n` +
                  "This ticket will remain open. You can continue using it as normal."
                )
                .setFooter({
                  text: "ThunderSMP • thundersmp.org",
                })
                .setTimestamp(),
            ],
            components: [],
          });

          return;
        }

        // CONFIRM CLOSURE
        await interaction.update({
          embeds: [
            new EmbedBuilder()
              .setColor(YELLOW)
              .setTitle(
                "🔒 ThunderSMP • Closure Confirmed"
              )
              .setDescription(
                `The ticket closure has been confirmed by ${interaction.user}.\n\n` +
                "The ticket is now being closed. A closure summary will be sent to the ticket creator."
              )
              .setFooter({
                text: "ThunderSMP • thundersmp.org",
              })
              .setTimestamp(),
          ],
          components: [],
        });

        return closeTicket(
          interaction.channel,
          interaction.user,
          "Closure request confirmed."
        );
      }
    }

  } catch (error) {
    await replyError(interaction, error);
  }
});

// ======================================================
// REGISTER COMMANDS AND START BOT
// ======================================================

async function start() {
  console.log(
    "Removing old global slash-command registrations..."
  );

  // REMOVE OLD GLOBAL COMMANDS
  await rest.put(
    Routes.applicationCommands(process.env.CLIENT_ID),
    {
      body: [],
    }
  );

  console.log(
    "Registering current ThunderSMP guild commands..."
  );

  // REPLACE THE GUILD COMMAND LIST WITH THESE COMMANDS
  await rest.put(
    Routes.applicationGuildCommands(
      process.env.CLIENT_ID,
      process.env.GUILD_ID
    ),
    {
      body: [
        ticketCommand.toJSON(),
        closeCommand.toJSON(),
        requestCommand.toJSON(),
      ],
    }
  );

  console.log("ThunderSMP commands registered.");

  await client.login(
    process.env.DISCORD_TOKEN
  );
}

start().catch((error) => {
  console.error(
    "Bot failed to start:",
    error
  );

  process.exit(1);
});
