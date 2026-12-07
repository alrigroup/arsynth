/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 */

'use strict';

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { Client, GatewayIntentBits } = require('discord.js');

const GUILD_ID = '1417993044350861374';
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers] });

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const rolesCache = await guild.roles.fetch();
    const membersCache = await guild.members.fetch();

    console.log(`[CONECTADO] Guild: ${guild.name} | Total Cargos: ${rolesCache.size} | Total Membros: ${membersCache.size}`);

    const rolesList = rolesCache
      .sort((a, b) => b.position - a.position)
      .map(r => {
        const memberCount = r.members.size;
        return {
          id: r.id,
          name: r.name,
          color: r.hexColor,
          position: r.position,
          hoist: r.hoist,
          mentionable: r.mentionable,
          managed: r.managed,
          memberCount: memberCount,
          permissions: r.permissions.toArray().sort()
        };
      });

    // Diagnosticar canais da categoria ALRI GROUP
    const channels = await guild.channels.fetch();
    const alriGroupCat = channels.find(c => c && c.name.includes('ALRI GROUP') && c.type === 4);
    const alriGroupChannels = alriGroupCat
      ? channels.filter(c => c && c.parentId === alriGroupCat.id).map(c => ({ id: c.id, name: c.name, type: c.type }))
      : [];

    const report = {
      timestamp: new Date().toISOString(),
      guildId: guild.id,
      guildName: guild.name,
      totalRoles: rolesList.length,
      alriGroupCategoryChannels: alriGroupChannels,
      roles: rolesList
    };

    const outPath = path.resolve(__dirname, 'roles-live-audit.json');
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
    console.log(`[SUCESSO] Auditoria completa salva em ${outPath}`);

  } catch (err) {
    console.error('[ERRO FATAL]', err);
  } finally {
    await client.destroy();
    process.exit(0);
  }
});

client.login(process.env.DISCORD_TOKEN).catch(e => {
  console.error('[ERRO LOGIN]', e.message);
  process.exit(1);
});
