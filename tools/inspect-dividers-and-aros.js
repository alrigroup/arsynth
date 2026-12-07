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
const AROS_ROLE_ID = '1492707490570440794';

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers] });

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const roles = await guild.roles.fetch();
    const channels = await guild.channels.fetch();

    console.log('=== DIVISORES ESTETICOS (------> X <------) ===\n');
    const dividers = roles.filter(r => r.name.includes('------>'));
    console.log(`Total: ${dividers.size}\n`);
    for (const r of dividers.sort((a, b) => b.position - a.position).values()) {
      console.log(`[Pos ${r.position.toString().padStart(2)}] "${r.name}" (ID: ${r.id}) | membros: ${r.members.size} | perms: ${r.permissions.toArray().length}`);
    }

    console.log('\n\n=== CARGO AROS (@GitHub Relay?) ===\n');
    const aros = roles.get(AROS_ROLE_ID);
    if (aros) {
      console.log(`Nome: ${aros.name}`);
      console.log(`Posicao: ${aros.position}`);
      console.log(`Managed: ${aros.managed}`);
      console.log(`Membros: ${aros.members.size}`);
      if (aros.members.size > 0) {
        for (const m of aros.members.values()) {
          console.log(`  - ${m.user.tag} (bot: ${m.user.bot})`);
        }
      }
      console.log(`Permissoes: ${aros.permissions.toArray().join(', ') || '(nenhuma)'}`);
    } else {
      console.log('Cargo AROS NAO ENCONTRADO (ja deletado?)');
    }

    console.log('\n\n=== ONDE O CARGO AROS E USADO COMO OVERWRITE ===\n');
    const allCh = await guild.channels.fetch();
    for (const ch of allCh.values()) {
      if (!ch || !ch.permissionOverwrites) continue;
      const ow = ch.permissionOverwrites.cache.get(AROS_ROLE_ID);
      if (ow) {
        console.log(`Canal #${ch.name} (${ch.id}) [${ch.parent ? ch.parent.name : 'sem cat'}]`);
        console.log(`  ALLOW: [${ow.allow.toArray().join(', ') || '-'}]`);
        console.log(`  DENY:  [${ow.deny.toArray().join(', ') || '-'}]`);
      }
    }

    console.log('\n\n=== CANAIS DA CATEGORIA 05.4 GITHUB RELAY (ao vivo) ===\n');
    const ghCat = channels.find(c => c && c.type === ChannelType.GuildCategory && c.name.includes('GITHUB'));
    if (ghCat) {
      console.log(`Categoria: ${ghCat.name} (${ghCat.id})`);
      const kids = channels.filter(c => c && c.parentId === ghCat.id);
      for (const c of kids.values()) {
        console.log(`  - #${c.name} (${c.id})`);
        if (c.permissionOverwrites) {
          for (const ow of c.permissionOverwrites.cache.values()) {
            const target = ow.type === 0 ? `role:${roles.get(ow.id)?.name || ow.id}` : `member:${ow.id}`;
            console.log(`      ${target} | allow:[${ow.allow.toArray().join(', ') || '-'}] deny:[${ow.deny.toArray().join(', ') || '-'}]`);
          }
        }
      }
    } else {
      console.log('Categoria GITHUB nao encontrada.');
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
