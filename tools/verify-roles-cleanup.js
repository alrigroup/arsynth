/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Verificacao pos-limpeza de cargos — READ-ONLY.
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { Client, GatewayIntentBits } = require('discord.js');

const GUILD_ID = '1417993044350861374';

const DELETED = [
  ['1492707490570440794', 'AROS'],
  ['1492707492684107898', 'ARFS'],
  ['1492707479564455956', 'ARCSRT'],
  ['1492707482479624432', 'ARCSBT'],
  ['1492707485377757347', 'ARCSPT'],
  ['1492707497973383329', 'AR3D'],
  ['1492707500775047249', 'ARGDEV'],
  ['1456786978405093616', 'AR AUXILIAR'],
  ['1552134235047854172', 'GitHub Relay (dup)']
];

const WEBHOOKS = ['1544561624722047046', '1546558213695213709'];
const WMAROS = '1466077267422871696';

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers] });

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const roles = await guild.roles.fetch();
    const channels = await guild.channels.fetch();
    const members = await guild.members.fetch();

    console.log('=== 1. CARGOS QUE DEVIAM SER APAGADOS ===\n');
    for (const [id, name] of DELETED) {
      const r = roles.get(id);
      console.log(`  [${r ? 'AINDA EXISTE' : 'APAGADO OK'}] ${name} (${id})${r ? ' name=[' + r.name + ']' : ''}`);
    }

    console.log('\n=== 2. CARGO GitHub ALRI ===\n');
    const gh = roles.find((r) => r.name === 'GitHub ALRI');
    console.log(gh ? `  EXISTE | id=${gh.id} | pos=${gh.position} | membros=${gh.members.size}` : '  NAO EXISTE');

    console.log('\n=== 3. OVERWRITES DOS WEBHOOKS ===\n');
    for (const id of WEBHOOKS) {
      const ch = channels.get(id);
      if (!ch) { console.log(`  [AUSENTE] ${id}`); continue; }
      console.log(`  #${ch.name}:`);
      for (const ow of ch.permissionOverwrites.cache.values()) {
        const t = ow.type === 0 ? `role:${roles.get(ow.id)?.name || ow.id}` : `member:${ow.id}`;
        console.log(`    ${t} | allow:[${ow.allow.toArray().join(', ') || '-'}] deny:[${ow.deny.toArray().join(', ') || '-'}]`);
      }
    }

    console.log('\n=== 4. #wmaros-windows (grant orfao AROS removido?) ===\n');
    const wm = channels.get(WMAROS);
    if (wm) {
      console.log(`  #${wm.name}:`);
      for (const ow of wm.permissionOverwrites.cache.values()) {
        const t = ow.type === 0 ? `role:${roles.get(ow.id)?.name || ow.id}` : `member:${ow.id}`;
        console.log(`    ${t}`);
      }
    }

    console.log('\n=== 5. CARGOS ESSENCIAIS PRESERVADOS ===\n');
    const keep = {
      'Member': '1456785314894053519',
      'Visitor': '1552119162187284532',
      'AR PVD': '1456785638773887167',
      'PVD Manager': '1456788215548608614',
      'ALRI CYBERSEC': '1492707474447536291'
    };
    for (const [label, id] of Object.entries(keep)) {
      const r = roles.get(id);
      let count = 0;
      if (r) for (const m of members.values()) if (m.roles.cache.has(id)) count++;
      console.log(`  ${label.padEnd(16)} | ${r ? 'name=[' + r.name + '] pos=' + r.position : 'AUSENTE'} | membros=${count}`);
    }

    const dividers = roles.filter((r) => r.name.includes('------>'));
    console.log(`\n  Divisores esteticos: ${dividers.size} (devem ser 10)`);

    console.log(`\n  Total de cargos agora: ${roles.size}`);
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
