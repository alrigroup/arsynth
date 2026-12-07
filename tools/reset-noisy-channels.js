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
const { Client, GatewayIntentBits, ChannelType } = require('discord.js');

const GUILD_ID = '1417993044350861374';
const TARGET_NAMES = ['🎵・music', '🤖・bot-commands'];

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);

    for (const name of TARGET_NAMES) {
      const channels = await guild.channels.fetch();
      const original = channels.find(
        (channel) => channel && channel.type === ChannelType.GuildText && channel.name === name
      );

      if (!original) {
        console.log(`[MISSING] #${name}`);
        continue;
      }

      const originalId = original.id;
      const originalPosition = original.rawPosition;
      const originalParentId = original.parentId;

      const clone = await original.clone({
        name: original.name,
        reason: 'ALRI GROUP channel cleanup before institutional embed publication'
      });

      if (originalParentId && clone.parentId !== originalParentId) {
        await clone.setParent(originalParentId, { lockPermissions: false });
      }
      await clone.setPosition(originalPosition);

      await original.delete('ALRI GROUP cleanup: channel replaced by clean clone');

      console.log(`[RESET] #${name}: old=${originalId} new=${clone.id}`);
    }
  } catch (error) {
    console.error('[FATAL]', error);
    process.exitCode = 1;
  } finally {
    await client.destroy();
    process.exit(process.exitCode || 0);
  }
});

client.login(process.env.DISCORD_TOKEN).catch((error) => {
  console.error('[LOGIN ERROR]', error.message);
  process.exit(1);
});
