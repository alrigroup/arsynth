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

const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error('[ERRO] DISCORD_TOKEN ausente no .env');
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const CHANNEL_TYPE_MAP = {
  [ChannelType.GuildText]: 'GUILD_TEXT',
  [ChannelType.GuildVoice]: 'GUILD_VOICE',
  [ChannelType.GuildCategory]: 'GUILD_CATEGORY',
  [ChannelType.GuildAnnouncement]: 'GUILD_ANNOUNCEMENT',
  [ChannelType.GuildStageVoice]: 'GUILD_STAGE_VOICE',
  [ChannelType.GuildForum]: 'GUILD_FORUM',
  [ChannelType.GuildMedia]: 'GUILD_MEDIA',
  [ChannelType.AnnouncementThread]: 'ANNOUNCEMENT_THREAD',
  [ChannelType.PublicThread]: 'PUBLIC_THREAD',
  [ChannelType.PrivateThread]: 'PRIVATE_THREAD'
};

client.once('ready', async () => {
  try {
    console.log(`[AUTH] Logado como ${client.user.tag} (${client.user.id})`);
    const oAuthGuilds = await client.guilds.fetch();

    if (oAuthGuilds.size === 0) {
      console.warn('[AVISO] O bot nao esta em nenhum servidor.');
      process.exit(0);
    }

    for (const [, partialGuild] of oAuthGuilds) {
      const guild = await partialGuild.fetch();
      console.log(`\n======================================================`);
      console.log(`MAPEANDO GUILD: ${guild.name} (ID: ${guild.id})`);
      console.log(`Membros: ${guild.memberCount} | Owner: ${guild.ownerId}`);
      console.log(`======================================================\n`);

      const rolesCache = await guild.roles.fetch();
      const channelsCache = await guild.channels.fetch();

      const roles = rolesCache
        .sort((a, b) => b.position - a.position)
        .map(r => ({
          id: r.id,
          name: r.name,
          color: r.hexColor,
          position: r.position,
          hoist: r.hoist,
          mentionable: r.mentionable,
          managed: r.managed,
          permissions: r.permissions.toArray().sort()
        }));

      const categories = channelsCache
        .filter(c => c && c.type === ChannelType.GuildCategory)
        .sort((a, b) => a.position - b.position)
        .map(c => ({
          id: c.id,
          name: c.name,
          position: c.position
        }));

      const channels = channelsCache
        .filter(c => c && c.type !== ChannelType.GuildCategory)
        .sort((a, b) => a.position - b.position)
        .map(c => ({
          id: c.id,
          name: c.name,
          type: CHANNEL_TYPE_MAP[c.type] || `UNKNOWN_${c.type}`,
          position: c.position,
          parentId: c.parentId,
          parentName: c.parent ? c.parent.name : null,
          topic: c.topic || null,
          nsfw: !!c.nsfw,
          slowmode: c.rateLimitPerUser || 0,
          permissionOverwrites: c.permissionOverwrites
            ? c.permissionOverwrites.cache.map(ow => ({
                id: ow.id,
                kind: ow.type === 0 ? 'role' : 'member',
                allow: ow.allow.toArray().sort(),
                deny: ow.deny.toArray().sort()
              }))
            : []
        }));

      const report = {
        scanTimestamp: new Date().toISOString(),
        guild: {
          id: guild.id,
          name: guild.name,
          description: guild.description || null,
          memberCount: guild.memberCount,
          ownerId: guild.ownerId,
          createdAt: guild.createdAt.toISOString(),
          verificationLevel: guild.verificationLevel,
          explicitContentFilter: guild.explicitContentFilter,
          preferredLocale: guild.preferredLocale
        },
        roles,
        categories,
        channels
      };

      const outPath = path.resolve(__dirname, `server-mapping-${guild.id}.json`);
      fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
      console.log(`[SUCESSO] Relatorio completo gravado em: ${outPath}`);
    }
  } catch (err) {
    console.error('[FALHA NO MAPEAMENTO]', err);
  } finally {
    await client.destroy();
    process.exit(0);
  }
});

client.login(token).catch(err => {
  console.error('[ERRO DE CONEXAO]', err.message);
  process.exit(1);
});
