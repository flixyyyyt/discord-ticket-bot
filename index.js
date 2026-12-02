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
import fs from "node:fs";
import { fileURLToPath } from "node:url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Environment variables
for (const key of ["DISCORD_TOKEN", "CLIENT_ID", "GUILD_ID"]) {
    if (!process.env[key]) {
        throw new Error(`Missing ${key} in environment variables.`);
    }
}

const YELLOW = 0xFFD43B;

const PANEL_CATEGORY_ID = "1568733802606501948";

const BANNER = path.join(
    __dirname,
    "assets",
    "thundersmp-season-one.webp"
);

const TIMER_KEY = "TS_AUTO_CLOSE_AT=";

function requireBannerExists() {
    if (fs.existsSync(BANNER)) return true;
    console.warn(`Banner image not found at ${BANNER}; continuing without it.`);
    return false;
}

// ==========================================
// TICKET CONFIGURATION
// ==========================================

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
            {
                id: "username",
                label: "What is ur username?",
                style: TextInputStyle.Short
            },
            {
                id: "issue",
                label: "What is ur issue?",
                style: TextInputStyle.Paragraph
            }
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
            {
                id: "username",
                label: "What is ur username?",
                style: TextInputStyle.Short
            },
            {
                id: "other_username",
                label: "What is the other persons username?",
                style: TextInputStyle.Short
            },
            {
                id: "reason",
                label: "Why are u reporting this player?",
                style: TextInputStyle.Paragraph
            }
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
            {
                id: "username",
                label: "What is ur username?",
                style: TextInputStyle.Short
            },
            {
                id: "other_username",
                label: "What is the other persons username?",
                style: TextInputStyle.Short
            },
            {
                id: "reason",
                label: "Why are u reporting this player?",
                style: TextInputStyle.Paragraph
            }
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
            {
                id: "username",
                label: "What is ur username?",
                style: TextInputStyle.Short
            },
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
            {
                id: "username",
                label: "What is ur username?",
                style: TextInputStyle.Short
            },
            {
                id: "edition",
                label: "Do you play on Java or Bedrock?",
                style: TextInputStyle.Short
            },
            {
                id: "ban_reason",
                label: "What did you get banned for?",
                style: TextInputStyle.Paragraph
            },
            {
                id: "ban_id",
                label: "What is ur ban ID?",
                style: TextInputStyle.Short
            }
        ]
    }
};

// ==========================================
// SLASH COMMANDS
// ==========================================

const ticketCmd = new SlashCommandBuilder()
    .setName("ticket")
    .setDescription("ThunderSMP ticket tools")

    .addSubcommand(sub =>
        sub.setName("panel")
            .setDescription("Post the ThunderSMP ticket panel")
    )

    .addSubcommand(sub =>
        sub.setName("add")
            .setDescription("Add a user to this ticket")
            .addUserOption(option =>
                option.setName("user")
                    .setDescription("User to add")
                    .setRequired(true)
            )
    )

    .addSubcommand(sub =>
        sub.setName("remove")
            .setDescription("Remove a user from this ticket")
            .addUserOption(option =>
                option.setName("user")
                    .setDescription("User to remove")
                    .setRequired(true)
            )
    )

    .addSubcommand(sub =>
        sub.setName("rename")
            .setDescription("Rename this ticket")
            .addStringOption(option =>
                option.setName("name")
                    .setDescription("New channel name")
                    .setRequired(true)
                    .setMaxLength(90)
            )
    );

const closeCmd = new SlashCommandBuilder()
    .setName("close")
    .setDescription("Close this ticket")
    .addStringOption(option =>
        option.setName("reason")
            .setDescription("Reason for closing")
            .setRequired(true)
            .setMaxLength(500)
    );

const requestCmd = new SlashCommandBuilder()
    .setName("request")
    .setDescription("Ticket requests")
    .addSubcommand(sub =>
        sub.setName("close")
            .setDescription("Schedule this ticket to close in 12 hours")
    );

// ==========================================
// CLIENT SETUP
// ==========================================

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds
    ]
});

const rest = new REST({
    version: "10"
}).setToken(process.env.DISCORD_TOKEN);

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function cfgFor(channel) {
    return Object.values(TICKETS).find(
        ticket => ticket.category === channel?.parentId
    );
}

function isTicket(channel) {
    return (
        channel?.type === ChannelType.GuildText &&
        Boolean(cfgFor(channel))
    );
}

function cleanName(name) {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 90) || "ticket";
}

function authorized(member, userId, channel) {
    const cfg = cfgFor(channel);

    if (!cfg) return false;

    const owner =
        channel.topic?.match(/TS_OWNER=(\d+)/)?.[1] === userId;

    const staff = cfg.staff.some(id =>
        member?.roles?.cache?.has(id)
    );

    const admin = member?.permissions?.has(
        PermissionFlagsBits.ManageChannels
    );

    return owner || staff || admin;
}

// ==========================================
// TICKET PANEL
// ==========================================

function panelEmbed() {
    const embed = new EmbedBuilder()
        .setColor(YELLOW)
        .setDescription(
            ":Thundersmp: **ThunderSMP Support :Thundersmp:**\n\n" +
            "**ThunderSMP Support tickets**\n" +
            "Welcome to the Ticket Support System! " +
            "Please choose a category below to create a ticket."
        )
        .setFooter({
            text:
                "⚠️ Do not open tickets for no reason — " +
                "abuse may result in a punishment. | Made by flixyy"
        });

    if (fs.existsSync(BANNER)) {
        embed.setImage("attachment://thundersmp-season-one.webp");
    }

    return embed;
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
// Find the configured panel category, or safely create a fallback.
// This avoids relying on a stale/wrong category ID.
async function getPanelCategory(guild) {
    await guild.channels.fetch();

    if (PANEL_CATEGORY_ID) {
        const configured = guild.channels.cache.get(PANEL_CATEGORY_ID)
            || await guild.channels.fetch(PANEL_CATEGORY_ID).catch(() => null);

        if (configured?.type === ChannelType.GuildCategory) {
            return configured;
        }

        console.warn(
            `PANEL_CATEGORY_ID ${PANEL_CATEGORY_ID} was not found as a category in guild ${guild.id}.`
        );
    }

    let category = guild.channels.cache.find(
        channel =>
            channel.type === ChannelType.GuildCategory &&
            channel.name.toLowerCase() === "ticket-panel"
    );

    if (!category) {
        category = await guild.channels.create({
            name: "ticket-panel",
            type: ChannelType.GuildCategory,
            reason: "Create missing ThunderSMP ticket panel category"
        });
        console.log(`Created fallback panel category: ${category.id}`);
    }

    return category;
}

// ==========================================
// CLOSE TICKET
// ==========================================

async function closeTicket(channel, user, reason) {
    const embed = new EmbedBuilder()
        .setColor(YELLOW)
        .setTitle("🔒 ThunderSMP Ticket Closed")
        .setDescription(
            `**Closed by:** ${user.tag || user.username}\n` +
            `**Reason:** ${reason}\n\n` +
            "This channel will be deleted in 10 seconds."
        )
        .setFooter({
            text: "ThunderSMP • Made by flixyy"
        })
        .setTimestamp();

    await channel.send({
        embeds: [embed]
    });

    setTimeout(() => {
        channel.delete(`Ticket closed: ${reason}`).catch(console.error);
    }, 10000);
}

// ==========================================
// AUTOMATIC TICKET CLOSING
// ==========================================

async function scanTimers() {
    for (const guild of client.guilds.cache.values()) {
        await guild.channels.fetch().catch(() => {});

        for (const cfg of Object.values(TICKETS)) {
            const category = guild.channels.cache.get(cfg.category);

            if (!category) continue;

            for (const channel of category.children.cache.values()) {
                if (!isTicket(channel)) continue;

                const raw = (channel.topic || "")
                    .split("|")
                    .find(part => part.startsWith(TIMER_KEY));

                const due = raw
                    ? Number(raw.slice(TIMER_KEY.length))
                    : 0;

                if (due && Date.now() >= due) {
                    const cleanTopic = (channel.topic || "")
                        .split("|")
                        .filter(part => !part.startsWith(TIMER_KEY))
                        .join("|");

                    await channel.setTopic(
                        cleanTopic.slice(0, 1024),
                        "12-hour auto-close timer expired"
                    ).catch(() => {});

                    await channel.send(
                        "⏰ The requested 12-hour ticket close timer has expired."
                    ).catch(() => {});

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

// ==========================================
// BOT READY
// ==========================================

client.once("ready", async () => {
    console.log(`✅ Logged in as ${client.user.tag}`);

    await scanTimers().catch(console.error);

    setInterval(() => {
        scanTimers().catch(console.error);
    }, 60000);
});

// ==========================================
// INTERACTION HANDLER
// ==========================================

client.on("interactionCreate", async interaction => {
    try {

        // SLASH COMMANDS
        if (interaction.isChatInputCommand()) {

            // POST TICKET PANEL
            if (
                interaction.commandName === "ticket" &&
                interaction.options.getSubcommand() === "panel"
            ) {
                if (!interaction.memberPermissions?.has(
                    PermissionFlagsBits.Administrator
                )) {
                    return interaction.reply({
                        content: "Only administrators can post the ticket panel.",
                        ephemeral: true
                    });
                }

                await interaction.deferReply({ ephemeral: true });

                const category = await getPanelCategory(interaction.guild);

                // Fetch channels so the category's children cache is populated.
                await interaction.guild.channels.fetch();

                let channel = interaction.guild.channels.cache.find(
                    ch =>
                        ch.parentId === category.id &&
                        ch.type === ChannelType.GuildText &&
                        ch.name === "open-a-ticket"
                );

                if (!channel) {
                    channel = await interaction.guild.channels.create({
                        name: "open-a-ticket",
                        type: ChannelType.GuildText,
                        parent: category.id,
                        topic: "ThunderSMP ticket panel",
                        reason: "Create ThunderSMP ticket panel channel"
                    });
                }

                const files = [];
                if (requireBannerExists()) {
                    files.push(new AttachmentBuilder(BANNER, {
                        name: "thundersmp-season-one.webp"
                    }));
                }

                await channel.send({
                    embeds: [panelEmbed()],
                    components: [menuRow()],
                    files
                });

                return interaction.editReply({
                    content: `Ticket panel posted in ${channel} (category: **${category.name}**).`
                });
            }

            // CLOSE COMMAND
            if (interaction.commandName === "close") {
                if (!isTicket(interaction.channel)) {
                    return interaction.reply({
                        content: "Use this command inside a ticket.",
                        ephemeral: true
                    });
                }

                if (!authorized(
                    interaction.member,
                    interaction.user.id,
                    interaction.channel
                )) {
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

            // REQUEST AUTOMATIC CLOSURE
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

                if (!authorized(
                    interaction.member,
                    interaction.user.id,
                    interaction.channel
                )) {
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
                    content:
                        `⏰ This ticket will automatically close ` +
                        `<t:${Math.floor(due / 1000)}:R>.`
                });
            }

            // TICKET MANAGEMENT COMMANDS
            if (interaction.commandName === "ticket") {
                const sub = interaction.options.getSubcommand();

                if (!isTicket(interaction.channel)) {
                    return interaction.reply({
                        content: "Use this command inside a ticket.",
                        ephemeral: true
                    });
                }

                if (!authorized(
                    interaction.member,
                    interaction.user.id,
                    interaction.channel
                )) {
                    return interaction.reply({
                        content: "You do not have permission to manage this ticket.",
                        ephemeral: true
                    });
                }

                // ADD USER
                if (sub === "add") {
                    const user = interaction.options.getUser("user", true);

                    await interaction.channel.permissionOverwrites.edit(
                        user.id,
                        {
                            ViewChannel: true,
                            SendMessages: true,
                            ReadMessageHistory: true,
                            AttachFiles: true,
                            EmbedLinks: true
                        }
                    );

                    return interaction.reply({
                        content: `Added ${user} to this ticket.`,
                        allowedMentions: {
                            users: [user.id]
                        }
                    });
                }

                // REMOVE USER
                if (sub === "remove") {
                    const user = interaction.options.getUser("user", true);

                    const owner =
                        interaction.channel.topic?.match(/TS_OWNER=(\d+)/)?.[1];

                    if (user.id === owner) {
                        return interaction.reply({
                            content: "You cannot remove the ticket creator.",
                            ephemeral: true
                        });
                    }

                    await interaction.channel.permissionOverwrites
                        .delete(user.id)
                        .catch(() =>
                            interaction.channel.permissionOverwrites.edit(
                                user.id,
                                { ViewChannel: false }
                            )
                        );

                    return interaction.reply({
                        content: `Removed ${user.tag} from this ticket.`
                    });
                }

                // RENAME TICKET
                if (sub === "rename") {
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
                        question.style === TextInputStyle.Paragraph
                            ? 1000
                            : 100
                    );

                modal.addComponents(
                    new ActionRowBuilder().addComponents(input)
                );
            }

            return interaction.showModal(modal);
        }
                // MODAL SUBMISSION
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

            await interaction.deferReply({
                ephemeral: true
            });

            const category = await interaction.guild.channels
                .fetch(cfg.category)
                .catch(() => null);

            if (
                !category ||
                category.type !== ChannelType.GuildCategory
            ) {
                return interaction.editReply(
                    "The ticket category is missing or its ID is incorrect."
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
                name:
                    `${type.replace("_", "-")}-` +
                    cleanName(interaction.user.username).slice(0, 35),

                type: ChannelType.GuildText,
                parent: category.id,
                permissionOverwrites: permissions,

                topic:
                    `ThunderSMP ${cfg.label} | ` +
                    `TS_OWNER=${interaction.user.id}`
            });

            const fields = cfg.questions.map(question => ({
                name:
                    question.id === "other_username"
                        ? "What is the other person's username?"
                        : question.label,

                value:
                    interaction.fields
                        .getTextInputValue(question.id)
                        .slice(0, 1024) || "Not provided",

                inline: false
            }));

            const embed = new EmbedBuilder()
                .setColor(YELLOW)
                .setTitle(`⚡ THUNDERSMP • ${cfg.label.toUpperCase()}`)
                .setDescription(
                    `Ticket opened by ${interaction.user}.\n` +
                    "The relevant staff team has been notified."
                )
                .addFields(
                    {
                        name: "Ticket Creator",
                        value:
                            `${interaction.user.tag} ` +
                            `(${interaction.user.id})`
                    },
                    ...fields
                )
                .setFooter({
                    text:
                        "⚠️ Do not open tickets for no reason — " +
                        "abuse may result in a punishment. | Made by flixyy"
                })
                .setTimestamp();

            const closeButton = new ButtonBuilder()
                .setCustomId("ts_close_button")
                .setLabel("Close Ticket")
                .setEmoji("🔒")
                .setStyle(ButtonStyle.Danger);

            if (requireBannerExists()) {
                embed.setImage("attachment://thundersmp-season-one.webp");
            }

            await channel.send({
                content:
                    `${interaction.user} ` +
                    cfg.staff.map(id => `<@&${id}>`).join(" "),

                embeds: [embed],

                components: [
                    new ActionRowBuilder().addComponents(closeButton)
                ],

                files: requireBannerExists()
                    ? [new AttachmentBuilder(BANNER, {
                        name: "thundersmp-season-one.webp"
                    })]
                    : [],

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

            if (!authorized(
                interaction.member,
                interaction.user.id,
                interaction.channel
            )) {
                return interaction.reply({
                    content:
                        "Only the ticket creator or assigned staff " +
                        "can close this ticket.",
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
            }).catch(() => {});
        } else {
            await interaction.reply({
                content: message,
                ephemeral: true
            }).catch(() => {});
        }
    }
});

// ==========================================
// REGISTER COMMANDS AND START BOT
// ==========================================

async function startBot() {
    try {
        console.log("Removing obsolete global /ticket-add command if present...");

        const globalCommands = await rest
            .get(Routes.applicationCommands(process.env.CLIENT_ID))
            .catch(() => []);

        for (const command of globalCommands) {
            if (command.name === "ticket-add") {
                await rest.delete(
                    Routes.applicationCommand(process.env.CLIENT_ID, command.id)
                );
                console.log("Removed obsolete global /ticket-add command.");
            }
        }

        console.log("Registering ThunderSMP slash commands...");

        await rest.put(
            Routes.applicationGuildCommands(
                process.env.CLIENT_ID,
                process.env.GUILD_ID
            ),
            {
                body: [
                    ticketCmd.toJSON(),
                    closeCmd.toJSON(),
                    requestCmd.toJSON()
                ]
            }
        );

        console.log("✅ Slash commands registered.");

        await client.login(process.env.DISCORD_TOKEN);

    } catch (error) {
        console.error("Failed to start bot:", error);
        process.exit(1);
    }
}

startBot();
