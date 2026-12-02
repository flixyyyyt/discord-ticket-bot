import "dotenv/config";
import {
  ActionRowBuilder,
  AttachmentBuilder,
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

/*
 * FADEHOST VARIABLES REQUIRED:
 * DISCORD_TOKEN
 * CLIENT_ID
 * GUILD_ID
 *
 * The ticket panel is posted in the EXISTING #tickets channel.
 * PANEL_CATEGORY_ID is the category containing that channel.
 */

const PANEL_CATEGORY_ID = "1568733802606501948";
const PANEL_CHANNEL_NAME = "tickets";

const BANNER_PATH = path.join(
  __dirname,
  "assets",
  "thundersmp-season-one.webp"
);

const AUTO_CLOSE_MS = 12 * 60 * 60 * 1000;
const TIMER_PREFIX = "TS_AUTO_CLOSE_AT=";
const YELLOW = 0xffd43b;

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

// Check required FadeHost variables
for (const key of ["DISCORD_TOKEN", "CLIENT_ID", "GUILD_ID"]) {
  if (!process.env[key]) {
    throw new Error(
      `Missing ${key}. Add it in FadeHost > Variables.`
    );
  }
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

const rest = new REST({ version: "10" }).setToken(
  process.env.DISCORD_TOKEN
);

// /ticket commands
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

// /close command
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

// /request close command
const requestCommand = new SlashCommandBuilder()
  .setName("request")
  .setDescription("Ticket requests")
  .addSubcommand((s) =>
    s
      .setName("close")
      .setDescription("Close this ticket in 12 hours")
  );

// Find the ticket type from its parent category
function ticketConfig(channel) {
  return (
    Object.values(TICKETS).find(
      (t) => t.category === channel?.parentId
    ) ?? null
  );
}

// Check whether a channel is a ticket
function isTicket(channel) {
  return (
    channel?.type === ChannelType.GuildText &&
    Boolean(ticketConfig(channel))
  );
}

// Make a valid Discord channel name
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

// Check whether a member can manage a ticket
async function memberCanManageTicket(
  guild,
  userId,
  channel
) {
  const config = ticketConfig(channel);

  if (!config) return false;

  const ownerId = channel.topic?.match(
    /TS_OWNER=(\d+)/
  )?.[1];

  if (ownerId === userId) return true;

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

// Fetch and validate a category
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
      `${label} category ID ${categoryId} was not found or is not a category. Check the ID and make sure it belongs to this server.`
    );
  }

  return category;
}

// Ticket panel embed
function ticketPanelEmbed() {
  const embed = new EmbedBuilder()
    .setColor(YELLOW)
    .setTitle("⚡ ThunderSMP Support")
    .setDescription(
      "**Welcome to the ThunderSMP ticket system!**\n\n" +
        "Choose the category that best matches your issue from the menu below.\n\n" +
        "Please provide accurate information and do not open tickets unnecessarily."
    )
    .setFooter({
      text: "ThunderSMP • Made by flixyy",
    });

  if (fs.existsSync(BANNER_PATH)) {
    embed.setImage(
      "attachment://thundersmp-season-one.webp"
    );
  }

  return embed;
}

// Ticket category dropdown menu
function ticketMenu() {
  const menu = new StringSelectMenuBuilder()
    .setCustomId("ts_ticket_select")
    .setPlaceholder("Choose a ticket category...")
    .addOptions(
      Object.entries(TICKETS).map(
        ([value, config]) => ({
          label: config.label,
          value,
          description: config.description,
          emoji: config.emoji,
        })
      )
    );

  return new ActionRowBuilder().addComponents(menu);
}

// Post the panel in the existing #tickets channel
async function postTicketPanel(guild) {
  const category = await fetchCategory(
    guild,
    PANEL_CATEGORY_ID,
    "Ticket panel"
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
      `Could not find an existing #${PANEL_CHANNEL_NAME} text channel inside category ${category.id}. Make sure the channel is named tickets and is inside that category.`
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
    embeds: [ticketPanelEmbed()],
    components: [ticketMenu()],
    files,
  });

  return channel;
}

// Close and delete a ticket
async function closeTicket(channel, user, reason) {
  const embed = new EmbedBuilder()
    .setColor(YELLOW)
    .setTitle("🔒 ThunderSMP Ticket Closed")
    .setDescription(
      `**Closed by:** ${user.tag ?? user.username}\n` +
        `**Reason:** ${reason}\n\n` +
        "This channel will be deleted in 10 seconds."
    )
    .setFooter({
      text: "ThunderSMP • Made by flixyy",
    })
    .setTimestamp();

  await channel.send({
    embeds: [embed],
  });

  setTimeout(() => {
    channel
      .delete(`Ticket closed: ${reason}`)
      .catch((error) =>
        console.error("Ticket delete failed:", error)
      );
  }, 10_000);
}

// Check scheduled auto-close timers
async function scanAutoCloseTimers() {
  for (const guild of client.guilds.cache.values()) {
    await guild.channels.fetch().catch(() => null);

    for (const channel of guild.channels.cache.values()) {
      if (!isTicket(channel) || !channel.topic) {
        continue;
      }

      const timer = channel.topic
        .split("|")
        .find((part) =>
          part.startsWith(TIMER_PREFIX)
        );

      if (!timer) continue;

      const dueAt = Number(
        timer.slice(TIMER_PREFIX.length)
      );

      if (
        !Number.isFinite(dueAt) ||
        dueAt <= 0 ||
        Date.now() < dueAt
      ) {
        continue;
      }

      const newTopic = channel.topic
        .split("|")
        .filter(
          (part) =>
            !part.startsWith(TIMER_PREFIX)
        )
        .join("|");

      await channel
        .setTopic(
          newTopic.slice(0, 1024),
          "Ticket auto-close timer expired"
        )
        .catch(() => null);

      await closeTicket(
        channel,
        client.user,
        "The requested 12-hour auto-close timer expired."
      ).catch(console.error);
    }
  }
}

// Handle errors
async function replyError(interaction, error) {
  console.error("Interaction failed:", error);

  const message = error?.message?.includes(
    "category ID"
  ) || error?.message?.includes(
    "Could not find an existing"
  )
    ? error.message
    : "Something went wrong. Check the FadeHost console for the full error.";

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

// Bot ready event
client.once("ready", () => {
  console.log(`Bot online as ${client.user.tag}`);

  console.log(
    `Ticket panel will be posted in #${PANEL_CHANNEL_NAME}`
  );

  console.log(
    `Panel category configured as ${PANEL_CATEGORY_ID}`
  );

  scanAutoCloseTimers().catch(console.error);

  setInterval(() => {
    scanAutoCloseTimers().catch(console.error);
  }, 60_000);
});

// Handle Discord interactions
client.on("interactionCreate", async (interaction) => {
  try {
    // SLASH COMMANDS
    if (interaction.isChatInputCommand()) {
      // /ticket panel
      if (
        interaction.commandName === "ticket" &&
        interaction.options.getSubcommand() === "panel"
      ) {
        if (
          !interaction.memberPermissions?.has(
            PermissionFlagsBits.Administrator
          )
        ) {
          return interaction.reply({
            content:
              "Only server administrators can post the ticket panel.",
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

      // /close
      if (interaction.commandName === "close") {
        if (!isTicket(interaction.channel)) {
          return interaction.reply({
            content: "Use this command inside a ticket.",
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
              "You do not have permission to close this ticket.",
            ephemeral: true,
          });
        }

        await interaction.reply({
          content: "Closing ticket...",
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
            content: "Use this command inside a ticket.",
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
              "You do not have permission to schedule this ticket's closure.",
            ephemeral: true,
          });
        }

        const dueAt = Date.now() + AUTO_CLOSE_MS;

        const parts = (
          interaction.channel.topic ?? ""
        )
          .split("|")
          .filter(
            (p) => !p.startsWith(TIMER_PREFIX)
          );

        parts.push(`${TIMER_PREFIX}${dueAt}`);

        await interaction.channel.setTopic(
          parts.join("|").slice(0, 1024),
          "12-hour ticket auto-close scheduled"
        );

        return interaction.reply({
          content:
            `⏰ This ticket will automatically close <t:${Math.floor(
              dueAt / 1000
            )}:R>.`,
        });
      }

      // /ticket add, /ticket remove, /ticket rename
      if (interaction.commandName === "ticket") {
        const subcommand =
          interaction.options.getSubcommand();

        if (
          !["add", "remove", "rename"].includes(
            subcommand
          )
        ) {
          return;
        }

        if (!isTicket(interaction.channel)) {
          return interaction.reply({
            content: "Use this command inside a ticket.",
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
              "You do not have permission to manage this ticket.",
            ephemeral: true,
          });
        }

        // /ticket add
        if (subcommand === "add") {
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
        if (subcommand === "remove") {
          const user = interaction.options.getUser(
            "user",
            true
          );

          const ownerId =
            interaction.channel.topic?.match(
              /TS_OWNER=(\d+)/
            )?.[1];

          if (user.id === ownerId) {
            return interaction.reply({
              content:
                "You cannot remove the ticket creator.",
              ephemeral: true,
            });
          }

          await interaction.channel.permissionOverwrites
            .delete(user.id)
            .catch(async () => {
              await interaction.channel.permissionOverwrites.edit(
                user.id,
                {
                  ViewChannel: false,
                }
              );
            });

          return interaction.reply({
            content: `Removed ${user.username} from this ticket.`,
          });
        }

        // /ticket rename
        if (subcommand === "rename") {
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
    }

    // TICKET DROPDOWN MENU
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

      for (const question of config.questions) {
        const input = new TextInputBuilder()
          .setCustomId(question.id)
          .setLabel(question.label.slice(0, 45))
          .setStyle(question.style)
          .setRequired(true)
          .setMaxLength(
            question.style === TextInputStyle.Paragraph
              ? 1000
              : 100
          );

        if (question.placeholder) {
          input.setPlaceholder(
            question.placeholder.slice(0, 100)
          );
        }

        modal.addComponents(
          new ActionRowBuilder().addComponents(input)
        );
      }

      return interaction.showModal(modal);
    }

    // TICKET FORM SUBMISSION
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

      // Fetch the correct destination category
      const category = await fetchCategory(
        interaction.guild,
        config.category,
        `${config.label} ticket`
      );

      // Prevent duplicate open tickets in this category
      await interaction.guild.channels.fetch();

      const existing = interaction.guild.channels.cache.find(
        (c) =>
          c.type === ChannelType.GuildText &&
          c.parentId === category.id &&
          c.topic?.includes(
            `TS_OWNER=${interaction.user.id}`
          )
      );

      if (existing) {
        return interaction.editReply(
          `You already have an open ticket: ${existing}`
        );
      }

      // Ticket permissions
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

      // Create ticket in the selected category
      const channel = await interaction.guild.channels.create({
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

      // Collect form answers
      const answers = config.questions.map(
        (question) => ({
          name: question.label,
          value:
            interaction.fields
              .getTextInputValue(question.id)
              .slice(0, 1024) || "Not provided",
          inline: false,
        })
      );

      // Ticket embed
      const embed = new EmbedBuilder()
        .setColor(YELLOW)
        .setTitle(
          `⚡ THUNDERSMP • ${config.label.toUpperCase()}`
        )
        .setDescription(
          `Ticket opened by ${interaction.user}.\n` +
          "The relevant staff team has been notified."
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
          text: "ThunderSMP • Made by flixyy",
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

      // Close ticket button
      const closeButton = new ButtonBuilder()
        .setCustomId("ts_close_ticket")
        .setLabel("Close Ticket")
        .setEmoji("🔒")
        .setStyle(ButtonStyle.Danger);

      // Send ticket message and notify staff
      await channel.send({
        content:
          `${interaction.user} ` +
          config.staff.map((id) => `<@&${id}>`).join(" "),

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

    // CLOSE TICKET BUTTON
    if (
      interaction.isButton() &&
      interaction.customId === "ts_close_ticket"
    ) {
      if (!isTicket(interaction.channel)) {
        return interaction.reply({
          content: "This is not a ticket channel.",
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
        content: "Closing ticket...",
        ephemeral: true,
      });

      return closeTicket(
        interaction.channel,
        interaction.user,
        "Closed using the close button."
      );
    }
  } catch (error) {
    await replyError(interaction, error);
  }
});

// Register commands and start bot
async function start() {
  console.log(
    "Registering ThunderSMP slash commands..."
  );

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

  console.log(
    "Slash commands registered for guild",
    process.env.GUILD_ID
  );

  await client.login(
    process.env.DISCORD_TOKEN
  );
}

start().catch((error) => {
  console.error("Bot failed to start:", error);
  process.exit(1);
});
