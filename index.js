
import {
  ApplicationFlagsBitField,
  Client,
  GatewayIntentBits,
  Events,
  REST,
  Routes,
  ActivityType
} from 'discord.js';

import {
  commands,
  handleCommand,
  handleButton,
  setCanReadMessages
} from './src/commands.js';

const token = (process.env.DISCORD_TOKEN || '').trim();

if (!token) {
  console.error('[ticket-bot] DISCORD_TOKEN is missing. Check FadeHost Environment Variables.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

client.once(Events.ClientReady, async (c) => {
  console.log(`[ticket-bot] online as ${c.user.tag} in ${c.guilds.cache.size} server(s)`);

  // ThunderSMP Discord status
  c.user.setActivity('thundersmp.org', {
    type: ActivityType.Watching
  });

  console.log('[ticket-bot] Activity set to Watching thundersmp.org');

  // Check Message Content intent
  const flags = c.application.flags ??
    (await c.application.fetch().catch(() => null))?.flags;

  if (flags) {
    const canRead =
      flags.has(ApplicationFlagsBitField.Flags.GatewayMessageContent) ||
      flags.has(ApplicationFlagsBitField.Flags.GatewayMessageContentLimited);

    setCanReadMessages(canRead);

    if (!canRead) {
      console.warn('[ticket-bot] Message Content intent is disabled. Enable it in Discord Developer Portal > Bot > Privileged Gateway Intents.');
    } else {
      console.log('[ticket-bot] Message Content intent enabled.');
    }
  }

  // Register slash commands
  try {
    await new REST({ version: '10' })
      .setToken(token)
      .put(Routes.applicationCommands(c.user.id), {
        body: commands
      });

    console.log('[ticket-bot] slash commands registered');
  } catch (err) {
    console.error('[ticket-bot] failed to register commands:', err.message);
  }
});

// Handle commands and ticket buttons
client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      await handleCommand(interaction);
    } else if (interaction.isButton()) {
      await handleButton(interaction);
    }
  } catch (err) {
    console.error('[ticket-bot] interaction error:', err);

    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: 'Something went wrong. Check that the bot has Manage Channels permission.',
        ephemeral: true
      }).catch(() => {});
    }
  }
});

// Discord login
client.login(token).catch((error) => {
  if (
    String(error.code) === 'TokenInvalid' ||
    String(error).includes('TOKEN_INVALID')
  ) {
    console.error('[ticket-bot] Invalid Discord token. Reset it in Discord Developer Portal and update FadeHost Environment Variables.');
  } else {
    console.error(`[ticket-bot] Could not log in: ${error.message}`);
  }

  process.exit(1);
});

// Graceful shutdown
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    client.destroy();
    process.exit(0);
  });
}
