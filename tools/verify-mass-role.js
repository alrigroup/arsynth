/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Verificacao independente de composicao de cargo — conta membros via iteracao direta.
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { Client, GatewayIntentBits } = require('discord.js');

const GUILD_ID = '1417993044350861374';
const CHECK_ROLES = {
  'AR PVD': '1456785638773887167',
  'Member': '1456785314894053519',
  'Visitor': '1552119162187284532',
  'perm.music': '1456784498359091207',
  'PVD Manager': '1456788215548608614'
};

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers] });

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);

    console.log('[INFO] Baixando todos os membros da guild (pode demorar)...');
    const allMembers = await guild.members.fetch();
    console.log(`[INFO] Total baixado: ${allMembers.size} membros\n`);

    for (const [label, roleId] of Object.entries(CHECK_ROLES)) {
      let count = 0;
      const sample = [];
      for (const m of allMembers.values()) {
        if (m.roles.cache.has(roleId)) {
          count++;
          if (sample.length < 5) sample.push(m.user.tag);
        }
      }
      console.log(`Cargo "${label}" (${roleId}): ${count} membros`);
      if (sample.length) console.log(`  amostra: ${sample.join(', ')}`);
    }

    console.log('\n[FIM] Contagem independente concluida.');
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
