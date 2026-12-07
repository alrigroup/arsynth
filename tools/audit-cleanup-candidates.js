/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

'use strict';

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { Client, GatewayIntentBits, ChannelType } = require('discord.js');

const GUILD_ID = '1417993044350861374';

const TARGET_NAMES = [
  '📜・rules',
  '✅・verify-here',
  '👋・introductions',
  '🎵・music',
  '🤖・bot-commands',
  '🔗・invite',
  '❓・faq',
  '📩・open-ticket'
];

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages]
});

function fmtDate(ts) {
  if (!ts) return null;
  return new Date(ts).toISOString();
}

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const channels = await guild.channels.fetch();
    const report = [];

    for (const name of TARGET_NAMES) {
      const ch = channels.find((c) => c && c.name === name && c.type === ChannelType.GuildText);
      if (!ch) {
        report.push({ name, found: false });
        continue;
      }

      let messages = [];
      let pins = [];
      let fetchError = null;

      try {
        const fetched = await ch.messages.fetch({ limit: 100 });
        messages = [...fetched.values()];
      } catch (err) {
        fetchError = err.message;
      }

      try {
        const fetchedPins = await ch.messages.fetchPinned();
        pins = [...fetchedPins.values()];
      } catch (_) {
        pins = [];
      }

      const botMessages = messages.filter((m) => m.author?.bot).length;
      const humanMessages = messages.length - botMessages;
      const attachments = messages.reduce((acc, m) => acc + (m.attachments?.size || 0), 0);
      const embeds = messages.reduce((acc, m) => acc + (m.embeds?.length || 0), 0);
      const newest = messages[0] || null;
      const oldest = messages[messages.length - 1] || null;

      report.push({
        name: ch.name,
        id: ch.id,
        category: ch.parent?.name || null,
        found: true,
        fetchError,
        recentSampleSize: messages.length,
        pinnedMessages: pins.length,
        recentHumanMessages: humanMessages,
        recentBotMessages: botMessages,
        recentAttachments: attachments,
        recentEmbeds: embeds,
        newestMessageAt: fmtDate(newest?.createdTimestamp),
        oldestSampleMessageAt: fmtDate(oldest?.createdTimestamp),
        topic: ch.topic || null
      });
    }

    const outPath = path.resolve(__dirname, 'cleanup-candidates-report.json');
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));

    console.log('=== CLEANUP CANDIDATES REPORT ===\n');
    for (const item of report) {
      if (!item.found) {
        console.log(`[MISSING] #${item.name}`);
        continue;
      }
      console.log(`#${item.name} (${item.id})`);
      console.log(`  Category: ${item.category}`);
      console.log(`  Recent sample: ${item.recentSampleSize} messages | human=${item.recentHumanMessages} bot=${item.recentBotMessages}`);
      console.log(`  Pins: ${item.pinnedMessages} | attachments=${item.recentAttachments} embeds=${item.recentEmbeds}`);
      console.log(`  Newest: ${item.newestMessageAt || '-'} | Oldest in sample: ${item.oldestSampleMessageAt || '-'}`);
      if (item.fetchError) console.log(`  Fetch error: ${item.fetchError}`);
      console.log('');
    }

    console.log(`[OK] Full JSON report written to ${outPath}`);
  } catch (err) {
    console.error('[FATAL]', err);
  } finally {
    await client.destroy();
    process.exit(0);
  }
});

client.login(process.env.DISCORD_TOKEN).catch((err) => {
  console.error('[LOGIN ERROR]', err.message);
  process.exit(1);
});
