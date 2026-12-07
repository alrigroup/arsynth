/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Verificacao VISUAL — imprime nomes exatos com delimitadores para checar acentos/emojis.
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { Client, GatewayIntentBits, ChannelType } = require('discord.js');

const GUILD_ID = '1417993044350861374';
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const roles = await guild.roles.fetch();
    const channels = await guild.channels.fetch();

    console.log('=== NOMES EXATOS DOS CARGOS (com delimitadores) ===\n');
    const ids = {
      '1492707474447536291': 'CYBERSEC',
      '1456785638773887167': 'AR PVD',
      '1456785314894053519': 'Member',
      '1456788215548608614': 'PVD Manager',
      '1492707490570440794': 'AROS'
    };
    for (const [id, label] of Object.entries(ids)) {
      const r = roles.get(id);
      console.log(`${label.padEnd(14)} | id=${id} | name=[${r ? r.name : 'AUSENTE'}]`);
    }

    const gh = roles.find((r) => r.name.includes('GitHub Relay') || r.name.includes('GITHUB RELAY'));
    console.log(`GitHub Relay   | id=${gh ? gh.id : '-'} | name=[${gh ? gh.name : 'NAO EXISTE'}]`);

    console.log('\n=== NOMES EXATOS DAS CATEGORIAS ===\n');
    const cats = channels.filter((c) => c && c.type === ChannelType.GuildCategory);
    for (const c of cats.sort((a, b) => a.position - b.position).values()) {
      console.log(`[pos ${c.position.toString().padStart(2)}] id=${c.id} | name=[${c.name}]`);
    }
  } catch (err) {
    console.error('[ERRO]', err);
  } finally {
    await client.destroy();
    process.exit(0);
  }
});

client.login(process.env.DISCORD_TOKEN).catch((e) => {
  console.error('[ERRO LOGIN]', e.message);
  process.exit(1);
});
