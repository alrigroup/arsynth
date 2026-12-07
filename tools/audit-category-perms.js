/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Auditoria READ-ONLY de overwrites efetivos por categoria.
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { Client, GatewayIntentBits, ChannelType, PermissionFlagsBits } = require('discord.js');

const GUILD_ID = '1417993044350861374';
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers] });

function permList(bitfield) {
  try { return bitfield.toArray().join(', ') || '-'; } catch { return '-'; }
}

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const roles = await guild.roles.fetch();
    const channels = await guild.channels.fetch();

    const cats = channels
      .filter((c) => c && c.type === ChannelType.GuildCategory)
      .sort((a, b) => a.position - b.position);

    for (const cat of cats.values()) {
      console.log('\n======================================================');
      console.log(`CATEGORIA: ${cat.name} (${cat.id}) pos=${cat.position}`);
      console.log('======================================================');

      if (cat.permissionOverwrites.cache.size === 0) {
        console.log('  OVERWRITES: NENHUM (herda de @everyone global)');
      } else {
        for (const ow of cat.permissionOverwrites.cache.values()) {
          const t = ow.type === 0 ? `role:${roles.get(ow.id)?.name || ow.id}` : `member:${ow.id}`;
          console.log(`  ${t}`);
          console.log(`    allow:[${permList(ow.allow)}]`);
          console.log(`    deny: [${permList(ow.deny)}]`);
        }
      }

      const kids = channels.filter((c) => c && c.parentId === cat.id);
      for (const ch of kids.values()) {
        const localOw = ch.permissionOverwrites.cache.size;
        console.log(`    - #${ch.name} (${ch.id}) | overwrites locais: ${localOw}`);
      }
    }

    console.log('\n\n=== CHECK DIRETO: Member consegue ver 02 e 03? ===\n');
    const memberRole = guild.roles.resolve('1456785314894053519');
    if (!memberRole) {
      console.log('Cargo Member AUSENTE.');
    } else {
      for (const cname of ['02 — COMMUNITY', '03 — PROJECTS']) {
        const cat = channels.find((c) => c && c.type === ChannelType.GuildCategory && c.name.includes(cname));
        if (!cat) { console.log(`${cname}: categoria nao encontrada`); continue; }
        const perms = cat.permissionsFor(memberRole);
        const canView = perms.has(PermissionFlagsBits.ViewChannel);
        const canSend = perms.has(PermissionFlagsBits.SendMessages);
        console.log(`${cat.name}: Member pode VER=${canView} ENVIAR=${canSend}`);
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
