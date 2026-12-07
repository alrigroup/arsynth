/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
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
    const channels = await guild.channels.fetch();

    console.log('=== ESTADO AO VIVO — CARGOS ===\n');
    const watch = [
      '1456788215548608614', // PVD Manager (ex-Community)
      '1456785314894053519', // Member
      '1492707474447536291', // Cybersec
      '1456785638773887167', // AR PVD
      '1492707490570440794', // AROS
      '1492707487990677614'  // ALRI DEV cargo
    ];
    for (const id of watch) {
      const r = roles.get(id);
      console.log(r ? `[${r.position}] \`${r.name}\` (${id}) | membros: ${r.members.size}` : `[AUSENTE] ${id}`);
    }
    const ghRelay = roles.find((r) => r.name === 'GitHub Relay');
    console.log(`\nCargo "GitHub Relay": ${ghRelay ? `EXISTE (${ghRelay.id})` : 'NAO EXISTE'}`);

    const dividers = roles.filter((r) => r.name.includes('------>'));
    console.log(`Divisores esteticos: ${dividers.size}`);

    console.log('\n=== ESTADO AO VIVO — CATEGORIAS 05.x ===\n');
    const cats = channels.filter((c) => c && c.type === ChannelType.GuildCategory);
    for (const c of cats.sort((a, b) => a.position - b.position).values()) {
      console.log(`[${c.position}] ${c.name} (${c.id})`);
    }

    console.log('\n=== CANAIS DA 05.4 (GITHUB) AO VIVO ===\n');
    const ghCat = cats.find((c) => c.name.includes('GITHUB'));
    if (ghCat) {
      console.log(`Categoria: ${ghCat.name} (${ghCat.id})`);
      for (const c of channels.filter((ch) => ch && ch.parentId === ghCat.id).values()) {
        console.log(`  - #${c.name}`);
      }
    }

    console.log('\n=== CANAIS DA CATEGORIA 05.1 (DEV) AO VIVO ===\n');
    const devCat = cats.find((c) => c.name.includes('05.1') || c.name.includes('ALRI DEV'));
    if (devCat) {
      console.log(`Categoria: ${devCat.name} (${devCat.id})`);
      for (const c of channels.filter((ch) => ch && ch.parentId === devCat.id).values()) {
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
