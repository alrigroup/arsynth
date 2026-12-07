/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Diagnostico de composicao de membros por cargo — READ-ONLY.
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { Client, GatewayIntentBits, ChannelType } = require('discord.js');

const GUILD_ID = '1417993044350861374';
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers] });

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const roles = await guild.roles.fetch();

    console.log('=== CARGOS ORDENADOS POR NUMERO DE MEMBROS ===\n');
    const sorted = [...roles.values()].sort((a, b) => b.members.size - a.members.size);
    for (const r of sorted) {
      if (r.members.size > 0) {
        console.log(`[${r.members.size.toString().padStart(3)} membros] ${r.name} (ID: ${r.id})`);
      }
    }

    console.log('\n=== CARGOS COM ZERO MEMBROS ===\n');
    const empty = sorted.filter((r) => r.members.size === 0);
    console.log(`Total: ${empty.length}`);
    for (const r of empty) {
      console.log(`[0] ${r.name} (ID: ${r.id})`);
    }

    console.log('\n=== TOTAL DE MEMBROS DA GUILD ===\n');
    console.log(`Guild memberCount (API): ${guild.memberCount}`);

    // Amostra: pegar 5 membros aleatorios e listar cargos
    const members = await guild.members.fetch({ limit: 10 });
    console.log('\n=== AMOSTRA DE 10 MEMBROS E SEUS CARGOS ===\n');
    let i = 0;
    for (const m of members.values()) {
      if (i++ >= 10) break;
      const roleNames = m.roles.cache.filter((r) => r.name !== '@everyone').map((r) => r.name);
      console.log(`- ${m.user.tag}: [${roleNames.join(', ') || 'apenas @everyone'}]`);
    }

    console.log('\n=== CANAIS DA CATEGORIA 05.0 (EXEC OFFICE) AO VIVO ===\n');
    const channels = await guild.channels.fetch();
    const execCat = channels.find((c) => c && c.type === ChannelType.GuildCategory && c.name.includes('05.0'));
    if (execCat) {
      console.log(`Categoria: ${execCat.name} (${execCat.id})`);
      for (const c of channels.filter((ch) => ch && ch.parentId === execCat.id).values()) {
        console.log(`  - #${c.name}`);
      }
    }
  } catch (err) {
    console.error('[ERRO]', err);
  } finally {
    await client.destroy();
    process.exit(0);
  }
});

client.login(process.env.DISCORD_TOKEN).catch(e => {
  console.error('[ERRO LOGIN]', e.message);
  process.exit(1);
});
