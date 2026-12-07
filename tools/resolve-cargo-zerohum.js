/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { Client, GatewayIntentBits } = require('discord.js');

const GUILD_ID = '1417993044350861374';
const UNKNOWN_ROLE_ID = '1550011211649912873';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const roles = await guild.roles.fetch();

    console.log('=== RESOLUCAO DE CARGOS DESCONHECIDOS ===\n');

    const unknown = roles.get(UNKNOWN_ROLE_ID);
    console.log(`Cargo ${UNKNOWN_ROLE_ID}:`);
    if (unknown) {
      console.log(`  Nome: ${unknown.name}`);
      console.log(`  Cor: ${unknown.hexColor}`);
      console.log(`  Posicao: ${unknown.position}`);
      console.log(`  Hoist: ${unknown.hoist}`);
      console.log(`  Managed: ${unknown.managed}`);
      console.log(`  Membros: ${unknown.members.size}`);
      console.log(`  Permissoes: ${unknown.permissions.toArray().join(', ') || '(nenhuma)'}`);
    } else {
      console.log('  NAO ENCONTRADO — cargo deletado.');
    }

    console.log('\n=== CARGOS RELEVANTES (Cybersec / Dev / GitHub) ===\n');
    for (const r of roles.values()) {
      const n = r.name.toUpperCase();
      if (n.includes('CYBERSEC') || n.includes('DEVELOPMENT') || n.includes('GITHUB') || n.includes('RELAY') || n.includes('DEV')) {
        console.log(`- ${r.name} (ID: ${r.id}, pos: ${r.position}, managed: ${r.managed}) | perms: ${r.permissions.toArray().join(', ') || '-'}`);
      }
    }
  } catch (err) {
    console.error('[ERRO]', err.message);
  } finally {
    await client.destroy();
    process.exit(0);
  }
});

client.login(process.env.DISCORD_TOKEN).catch(err => {
  console.error('[ERRO LOGIN]', err.message);
  process.exit(1);
});
