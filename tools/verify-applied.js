/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Verificacao pos-aplicacao — READ-ONLY, contagem independente por iteracao.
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
    const members = await guild.members.fetch();

    console.log('=== VERIFICACAO POS-APLICACAO (dados ao vivo) ===\n');

    console.log('--- CARGOS QUE DEVIAM TER SIDO RENOMEADOS ---');
    const check = {
      '1492707474447536291': 'deve ser: 🛡️・ALRI CYBERSEC',
      '1456785638773887167': 'deve ser: 🔑・AR PVD',
      '1456785314894053519': 'deve ser: 👥・Member',
      '1456788215548608614': 'deve ser: 🔑・PVD Manager'
    };
    for (const [id, expect] of Object.entries(check)) {
      const r = roles.get(id);
      console.log(r ? `  "${r.name}" (${id}) | ${expect}` : `  [AUSENTE] ${id}`);
    }

    const ghRelay = roles.find((r) => r.name === 'GitHub Relay');
    console.log(`\n  GitHub Relay: ${ghRelay ? `EXISTE (${ghRelay.id})` : 'NAO EXISTE'}`);

    console.log('\n--- CONTAGEM INDEPENDENTE DOS CARGOS CRITICOS ---');
    const critical = {
      'Member (1456785314894053519)': '1456785314894053519',
      'AR PVD (1456785638773887167)': '1456785638773887167',
      'PVD Manager (1456788215548608614)': '1456788215548608614',
      'Visitor (1552119162187284532)': '1552119162187284532'
    };
    for (const [label, roleId] of Object.entries(critical)) {
      let count = 0;
      for (const m of members.values()) {
        if (m.roles.cache.has(roleId)) count++;
      }
      console.log(`  ${label}: ${count} membros`);
    }

    console.log('\n--- CATEGORIAS 05.x AO VIVO ---');
    const cats = channels.filter((c) => c && c.type === ChannelType.GuildCategory);
    for (const c of cats.sort((a, b) => a.position - b.position).values()) {
      console.log(`  [${c.position}] ${c.name} (${c.id})`);
    }

    console.log('\n--- CANAIS DA 05.2 (CYBERSEC) ---');
    const cyCat = cats.find((c) => c.name.includes('05.2'));
    if (cyCat) {
      for (const c of channels.filter((ch) => ch && ch.parentId === cyCat.id).values()) {
        console.log(`  - #${c.name}`);
      }
    } else console.log('  Categoria 05.2 nao encontrada.');

    console.log('\n--- CANAIS DA 05.4 (GITHUB) ---');
    const ghCat = cats.find((c) => c.name.includes('05.4'));
    if (ghCat) {
      for (const c of channels.filter((ch) => ch && ch.parentId === ghCat.id).values()) {
        console.log(`  - #${c.name}`);
      }
    } else console.log('  Categoria 05.4 nao encontrada.');

    console.log('\n--- CARGOS DE WEBHOOK GITHUB (onde GitHub Relay deve estar) ---');
    for (const c of channels.filter((ch) => ch && ch.name.includes('github-webhook')).values()) {
      console.log(`  #${c.name}:`);
      for (const ow of c.permissionOverwrites.cache.values()) {
        const target = ow.type === 0 ? `role:${roles.get(ow.id)?.name || ow.id}` : `member:${ow.id}`;
        console.log(`    ${target} | allow:[${ow.allow.toArray().join(', ') || '-'}] deny:[${ow.deny.toArray().join(', ') || '-'}]`);
      }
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
