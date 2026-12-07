/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const {
  Client,
  GatewayIntentBits,
  ChannelType,
  EmbedBuilder
} = require('discord.js');

const GUILD_ID = '1417993044350861374';
const WEBHOOK_NAME = 'ALRI GROUP';
const IS_DRY_RUN = process.argv.includes('--dry-run');
const APPLY = process.argv.includes('--apply');

if (!IS_DRY_RUN && !APPLY) {
  console.error('Use --dry-run first, or --apply to execute.');
  process.exit(1);
}

const COLORS = {
  primary: 0x00e5ff,
  success: 0x00ff88,
  warning: 0xffb020,
  security: 0xff4d4d,
  neutral: 0x2b2d31,
  purple: 0x9b5cff,
  discord: 0x5865f2,
  wmaros: 0x00aeef,
  community: 0x2bffb3
};

const CLEAN_CHANNELS = new Set([
  '📜・rules',
  '✅・verify-here',
  '👋・introductions',
  '🎵・music',
  '🤖・bot-commands'
]);

const MAX_DELETE_PER_CHANNEL = 5000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function embed(def) {
  const e = new EmbedBuilder()
    .setColor(def.color)
    .setTitle(def.title)
    .setDescription(def.description)
    .setFooter({ text: def.footer || 'ALRI GROUP • Official Community' })
    .setTimestamp(new Date());

  if (def.fields?.length) e.addFields(def.fields);
  if (def.thumbnail) e.setThumbnail(def.thumbnail);
  if (def.author) e.setAuthor(def.author);
  return e;
}

const POSTS = [
  {
    channel: '📌・welcome',
    embed: embed({
      color: COLORS.primary,
      title: 'Welcome to ALRI GROUP',
      description: 'Welcome to the official ALRI GROUP community.\n\nThis server is the public hub for people who follow our technology ecosystem, projects, releases, experiments and community updates.',
      fields: [
        { name: 'What is ALRI GROUP?', value: 'ALRI GROUP is a technology holding focused on software ecosystems, digital infrastructure, automation, experimental systems and advanced engineering initiatives.' },
        { name: 'What you can do here', value: '• Follow project updates\n• Discuss ALRIOS and related applications\n• Track releases and roadmap progress\n• Share feedback, ideas and bug reports\n• Connect with people interested in technology' },
        { name: 'Official Links', value: '• Website: https://alrigroup.com\n• GitHub: https://github.com/alrigroup' }
      ],
      footer: 'ALRI GROUP • Official Community'
    })
  },
  {
    channel: '📜・rules',
    embed: embed({
      color: COLORS.warning,
      title: 'Community Rules',
      description: 'This server exists to keep the ALRI GROUP community useful, respectful and safe.\n\nBy staying in this server, you agree to follow these rules.',
      fields: [
        { name: '1. Respect the community', value: 'Treat everyone with respect. Harassment, hate speech, threats, discrimination or targeted abuse are not allowed.' },
        { name: '2. No spam or self-promotion', value: 'Do not flood channels, mass mention users, advertise unrelated servers, products or links without permission.' },
        { name: '3. No scams or malicious content', value: 'Phishing links, malware, token grabbers, suspicious downloads, impersonation or scam attempts will result in removal.' },
        { name: '4. Keep topics organized', value: 'Use project channels for project discussions, community channels for general talk, and support channels for help requests.' },
        { name: '5. Protect private information', value: 'Never share passwords, tokens, private keys, personal data or confidential material. ALRI staff will never ask for your credentials.' },
        { name: '6. Follow Discord rules', value: 'All users must follow Discord Terms of Service and Community Guidelines.' }
      ],
      footer: 'ALRI GROUP • Community Rules'
    })
  },
  {
    channel: '✅・verify-here',
    embed: embed({
      color: COLORS.success,
      title: 'Verify Your Access',
      description: 'Verification will be available here in a future update.\n\nFor now, existing members already have access through the **Member** role.',
      fields: [
        { name: 'Future Flow', value: 'New members will use this channel to confirm the rules and unlock community access.' }
      ],
      footer: 'ALRI GROUP • Verification'
    })
  },
  {
    channel: '👋・introductions',
    embed: embed({
      color: COLORS.community,
      title: 'Introductions',
      description: 'Introduce yourself to the community.',
      fields: [
        { name: 'You can share', value: '• Your name or nickname\n• What you do or study\n• Your interests in technology, development, cybersecurity, Linux or design\n• Which ALRI project brought you here' },
        { name: 'Keep it simple', value: 'Be respectful, authentic and concise.' }
      ],
      footer: 'ALRI GROUP • Introductions'
    })
  },
  {
    channel: '🌐・ecosystem',
    embed: embed({
      color: COLORS.primary,
      title: 'ALRI Ecosystem',
      description: 'ALRI GROUP operates as a technology ecosystem composed of multiple initiatives, projects and internal divisions.',
      fields: [
        { name: 'ALRI Development', value: 'Software engineering, infrastructure, automation, tooling, internal systems and technical products.' },
        { name: 'ALRIOS', value: 'An experimental operating environment and runtime ecosystem focused on modular applications, tooling and system-level experimentation.' },
        { name: 'ALRI CyberSec', value: 'Security research, defensive practices, infrastructure hardening and technical security operations.' },
        { name: 'ALRI Projects', value: 'Public and experimental projects built across the ALRI ecosystem, including applications, tools, prototypes and community-driven ideas.' },
        { name: 'Community Purpose', value: 'This server connects the community with what we are building — from early ideas to public releases.' }
      ],
      footer: 'ALRI GROUP • Ecosystem Overview'
    })
  },
  {
    channel: '📢・announcements',
    embed: embed({
      color: COLORS.success,
      title: 'Official Announcements',
      description: 'Official updates from ALRI GROUP will be posted here.\n\nThis is a read-only channel used for important public communication.',
      fields: [
        { name: 'What will be posted here?', value: '• Project releases\n• Major changes\n• Public roadmap updates\n• Community announcements\n• Important notices' },
        { name: 'Posting Policy', value: 'Only official staff can post in this channel.' }
      ],
      footer: 'ALRI GROUP • Announcements'
    })
  },
  {
    channel: '🚀・roadmap',
    embed: embed({
      color: COLORS.purple,
      title: 'Public Roadmap',
      description: 'This channel is used to share high-level progress about ALRI projects.',
      fields: [
        { name: 'Roadmap updates may include', value: '• Features under development\n• Upcoming releases\n• Technical milestones\n• Experimental ideas\n• Project status changes' },
        { name: 'Important Note', value: 'Roadmap items are not guaranteed deadlines. They represent direction, priorities and development intent.' }
      ],
      footer: 'ALRI GROUP • Public Roadmap'
    })
  },
  {
    channel: '📮・contact',
    embed: embed({
      color: COLORS.primary,
      title: 'Official Contact',
      description: 'Use the official channels below to contact or follow ALRI GROUP.',
      fields: [
        { name: 'Website', value: 'https://alrigroup.com' },
        { name: 'Development and Source Code', value: 'https://github.com/alrigroup' },
        { name: 'Community Support', value: 'For community-related questions, use the support area in this Discord server.' },
        { name: 'Security Notice', value: 'ALRI staff will never ask for your password, private keys, Discord token or personal credentials.' }
      ],
      footer: 'ALRI GROUP • Official Contact'
    })
  },
  {
    channel: '💬・general',
    embed: embed({
      color: COLORS.community,
      title: 'General Chat',
      description: 'Welcome to the main community chat.\n\nUse this channel for general conversations, community interaction and casual discussion related to ALRI GROUP, technology and the ecosystem.',
      fields: [{ name: 'Keep it clean', value: 'Respect the rules, avoid spam and keep discussions useful.' }],
      footer: 'ALRI GROUP • Community'
    })
  },
  {
    channel: '💻・tech-talk',
    embed: embed({
      color: COLORS.primary,
      title: 'Tech Talk',
      description: 'A space for technical discussions across the ALRI community.',
      fields: [
        { name: 'Topics welcome here', value: '• Software development\n• Linux and operating systems\n• Cybersecurity\n• Infrastructure and automation\n• Architecture and tooling\n• ALRIOS and experimental systems' },
        { name: 'Discussion Standard', value: 'Keep discussions technical, constructive and useful.' }
      ],
      footer: 'ALRI GROUP • Tech Talk'
    })
  },
  {
    channel: '💡・suggestions',
    embed: embed({
      color: COLORS.warning,
      title: 'Suggestions',
      description: 'Share ideas, feedback and improvements for the ALRI ecosystem.',
      fields: [
        { name: 'A good suggestion includes', value: '• What problem you noticed\n• Your proposed solution\n• Why it would help the community or project\n• Examples, references or screenshots when useful' },
        { name: 'Quality Notice', value: 'Low-effort spam or unrelated suggestions may be removed.' }
      ],
      footer: 'ALRI GROUP • Suggestions'
    })
  },
  {
    channel: '🤖・bot-commands',
    embed: embed({
      color: COLORS.discord,
      title: 'Bot Commands',
      description: 'Use this channel for bot commands and automated interactions.',
      fields: [{ name: 'Why this channel exists', value: 'Keeping commands here prevents noise in the main community channels.' }],
      footer: 'ALRI GROUP • Bot Commands'
    })
  },
  {
    channel: '🎵・music',
    embed: embed({
      color: COLORS.purple,
      title: 'Music',
      description: 'Use this channel for music bot commands and music-related chat.',
      fields: [{ name: 'Rule', value: 'Keep music commands out of the general channels.' }],
      footer: 'ALRI GROUP • Music'
    })
  },
  {
    channel: '🔗・invite',
    embed: embed({
      color: COLORS.primary,
      title: 'Invite',
      description: 'Official ALRI GROUP invite and community access information will be posted here.',
      fields: [{ name: 'Notice', value: 'Do not post unrelated invite links or advertisements without permission.' }],
      footer: 'ALRI GROUP • Invite'
    })
  },
  {
    channel: '🖥️・alrios',
    embed: embed({
      color: COLORS.primary,
      title: 'ALRIOS',
      description: 'Discussion channel for ALRIOS.',
      fields: [
        { name: 'Use this space for', value: '• ALRIOS concepts\n• Runtime and system behavior\n• Tooling ideas\n• Architecture discussions\n• Questions and feedback' },
        { name: 'Feedback Standard', value: 'Keep feedback specific and technical whenever possible.' }
      ],
      footer: 'ALRI GROUP • ALRIOS'
    })
  },
  {
    channel: '📱・alrios-apps',
    embed: embed({
      color: COLORS.success,
      title: 'ALRIOS Apps',
      description: 'Channel dedicated to ALRIOS applications and `.arapp` packages.',
      fields: [
        { name: 'Use this space for', value: '• New app announcements\n• App ideas\n• App feedback\n• Package discussions\n• Compatibility notes' },
        { name: 'Security Rule', value: 'Do not upload unknown executable files or suspicious packages. Use official repositories and verified release links whenever possible.' }
      ],
      footer: 'ALRI GROUP • ALRIOS Apps'
    })
  },
  {
    channel: '🪟・wmaros-windows',
    embed: embed({
      color: COLORS.wmaros,
      title: 'WMAROS Windows',
      description: 'Discussion channel for the Windows Mod AROS project.',
      fields: [{ name: 'Use this space for', value: '• General discussion\n• Compatibility notes\n• Feature feedback\n• Setup questions\n• Project updates' }],
      footer: 'ALRI GROUP • WMAROS'
    })
  },
  {
    channel: '💬・wmaros-chat',
    embed: embed({
      color: COLORS.wmaros,
      title: 'WMAROS Chat',
      description: 'Community chat focused on WMAROS.',
      fields: [{ name: 'Purpose', value: 'Use this channel for casual discussion, questions and feedback related to the project.' }],
      footer: 'ALRI GROUP • WMAROS Chat'
    })
  },
  {
    channel: '📄・wmaros-intro',
    embed: embed({
      color: COLORS.wmaros,
      title: 'WMAROS Introduction',
      description: 'This channel contains introductory information about WMAROS.',
      fields: [{ name: 'Start Here', value: 'If you are new to the project, begin with the information and references posted in this channel.' }],
      footer: 'ALRI GROUP • WMAROS Introduction'
    })
  },
  {
    channel: '🔰・wmaros-changelog',
    embed: embed({
      color: COLORS.success,
      title: 'WMAROS Changelog',
      description: 'Official changelog and version history for WMAROS.',
      fields: [{ name: 'Updates may include', value: '• New features\n• Fixes\n• Known issues\n• Compatibility changes\n• Release notes' }],
      footer: 'ALRI GROUP • WMAROS Changelog'
    })
  },
  {
    channel: '🐛・bug-report',
    embed: embed({
      color: COLORS.security,
      title: 'Bug Reports',
      description: 'Use this channel to report bugs or technical issues.',
      fields: [
        { name: 'A good bug report includes', value: '• Project or feature affected\n• What happened\n• What you expected to happen\n• Steps to reproduce\n• Screenshots, logs or error messages when possible\n• Your environment or version' },
        { name: 'Security Notice', value: 'Do not post sensitive data, passwords, tokens or private logs.' }
      ],
      footer: 'ALRI GROUP • Bug Reports'
    })
  },
  {
    channel: '📩・open-ticket',
    embed: embed({
      color: COLORS.success,
      title: 'Open a Ticket',
      description: 'Need help or want to contact the team?\n\nUse the ticket panel below to open a private support channel.',
      fields: [
        { name: 'Use tickets for', value: '• Support requests\n• Community moderation issues\n• Partnership or contact requests\n• Project-specific help\n• Reports that should not be public' },
        { name: 'Do not use tickets for', value: 'Spam, jokes, unrelated topics or low-effort messages.' }
      ],
      footer: 'ALRI GROUP • Support'
    })
  },
  {
    channel: '❓・faq',
    embed: embed({
      color: COLORS.primary,
      title: 'FAQ',
      description: 'Frequently asked questions will be answered here.',
      fields: [
        { name: 'Common topics', value: '• What is ALRI GROUP?\n• What is ALRIOS?\n• Where can I follow project updates?\n• How do I report a bug?\n• How do I contact the team?\n• Where are the official links?' },
        { name: 'Status', value: 'This channel will be updated over time.' }
      ],
      footer: 'ALRI GROUP • FAQ'
    })
  }
];

async function countRecentMessages(channel) {
  const fetched = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  if (!fetched) return 0;
  return fetched.size;
}

async function cleanChannel(channel) {
  let deleted = 0;
  let loops = 0;

  while (deleted < MAX_DELETE_PER_CHANNEL && loops < 60) {
    loops++;
    const messages = await channel.messages.fetch({ limit: 100, cache: false }).catch(() => null);
    if (!messages || messages.size === 0) break;

    const deletable = messages.filter((m) => !m.pinned);
    if (deletable.size === 0) break;

    if (IS_DRY_RUN) {
      deleted += deletable.size;
      if (messages.size < 100) break;
      continue;
    }

    const cutoff = Date.now() - (14 * 24 * 60 * 60 * 1000);
    const recent = deletable.filter((m) => m.createdTimestamp > cutoff);
    const old = deletable.filter((m) => m.createdTimestamp <= cutoff);

    if (recent.size >= 2) {
      const removed = await channel.bulkDelete(recent, true).catch((err) => {
        console.warn(`[WARN] Bulk delete failed in #${channel.name}: ${err.message}`);
        return null;
      });
      deleted += removed?.size || 0;
    } else {
      for (const msg of recent.values()) {
        await msg.delete().then(() => { deleted++; }).catch((err) => {
          console.warn(`[WARN] Could not delete message ${msg.id} in #${channel.name}: ${err.message}`);
        });
      }
    }

    for (const msg of old.values()) {
      if (deleted >= MAX_DELETE_PER_CHANNEL) break;
      await msg.delete().then(() => { deleted++; }).catch((err) => {
        console.warn(`[WARN] Could not delete old message ${msg.id} in #${channel.name}: ${err.message}`);
      });
      await sleep(350);
    }

    await sleep(800);
    if (messages.size < 100) break;
  }

  return deleted;
}

async function hasExistingOfficialEmbed(channel, title) {
  const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
  if (!messages) return false;
  return messages.some((m) =>
    m.embeds?.some((e) => e.title === title && e.footer?.text?.startsWith('ALRI GROUP'))
  );
}

async function resolveWebhookAvatar(guild) {
  const candidates = [
    '/home/alexsar/Documents/a_ea9a29c019ac245cc15f0f23e8b52fa4.gif',
    '/home/alexsanderalri/Documents/a_ea9a29c019ac245cc15f0f23e8b52fa4.gif',
    path.resolve(__dirname, '..', 'assets', 'alri-group.gif')
  ];

  for (const candidate of candidates) {
    try {
      const fs = require('fs');
      if (fs.existsSync(candidate)) {
        const stat = fs.statSync(candidate);
        if (stat.size > 0 && stat.size <= 10 * 1024 * 1024) {
          console.log(`[AVATAR] Using local file: ${candidate}`);
          return fs.readFileSync(candidate);
        }
      }
    } catch (err) {
      console.warn(`[WARN] Could not read avatar ${candidate}: ${err.message}`);
    }
  }

  console.log('[AVATAR] Local GIF not found; using current guild icon.');
  return guild.iconURL({ extension: 'png', size: 256 }) || undefined;
}

async function sendViaTemporaryWebhook(channel, guild, embedPayload, avatar) {
  const webhook = await channel.createWebhook({
    name: WEBHOOK_NAME,
    avatar,
    reason: 'ALRI GROUP institutional embed publication'
  });

  try {
    await webhook.send({ embeds: [embedPayload] });
  } finally {
    await webhook.delete('Temporary institutional webhook cleanup').catch(() => {});
  }
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]
});

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const channels = await guild.channels.fetch();

    console.log(`[MODE] ${IS_DRY_RUN ? 'DRY-RUN' : 'APPLY'}`);
    console.log(`[GUILD] ${guild.name} (${guild.id})`);
    console.log('');

    console.log('=== CLEANUP PLAN ===');
    for (const name of CLEAN_CHANNELS) {
      const channel = channels.find((c) => c && c.name === name && c.type === ChannelType.GuildText);
      if (!channel) {
        console.log(`[MISSING] #${name}`);
        continue;
      }
      const count = await countRecentMessages(channel);
      console.log(`[${IS_DRY_RUN ? 'WOULD CLEAN' : 'CLEAN'}] #${name} recent=${count}`);
      const deleted = await cleanChannel(channel);
      console.log(`  ${IS_DRY_RUN ? 'would delete up to' : 'deleted'} ${deleted} messages`);
    }

    console.log('\n=== WEBHOOK EMBED PLAN ===');
    const webhookAvatar = await resolveWebhookAvatar(guild);
    for (const post of POSTS) {
      const channel = channels.find((c) => c && c.name === post.channel && c.type === ChannelType.GuildText);
      if (!channel) {
        console.log(`[MISSING] #${post.channel}`);
        continue;
      }

      const title = post.embed.data.title;
      const exists = await hasExistingOfficialEmbed(channel, title);
      if (exists) {
        console.log(`[SKIP EXISTS] #${post.channel} -> ${title}`);
        continue;
      }

      if (IS_DRY_RUN) {
        console.log(`[WOULD POST VIA WEBHOOK] #${post.channel} -> ${title}`);
      } else {
        await sendViaTemporaryWebhook(channel, guild, post.embed, webhookAvatar);
        console.log(`[POSTED VIA WEBHOOK] #${post.channel} -> ${title}`);
        await sleep(700);
      }
    }

    console.log('\n[DONE]');
  } catch (err) {
    console.error('[FATAL]', err);
    process.exitCode = 1;
  } finally {
    await client.destroy();
    process.exit(process.exitCode || 0);
  }
});

client.login(process.env.DISCORD_TOKEN).catch((err) => {
  console.error('[LOGIN ERROR]', err.message);
  process.exit(1);
});
