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
