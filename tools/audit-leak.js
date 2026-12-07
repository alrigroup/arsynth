'use strict';
require('dotenv').config();
const { Client, GatewayIntentBits, PermissionFlagsBits, ChannelType } = require('discord.js');
console.log('Script starting...');
const c = new Client({ intents: [GatewayIntentBits.Guilds] });

async function run() {
  try {
    console.log('Bot logged in as:', c.user.tag);
    const guild = await c.guilds.fetch('1417993044350861374');
    await guild.roles.fetch();
    await guild.channels.fetch();

    console.log('=== GUILD INFO ===');
    console.log('Name:', guild.name);
    console.log('Total channels:', guild.channels.cache.size);
    console.log('Total roles:', guild.roles.cache.size);

    const everyoneRole = guild.roles.everyone;
    const memberRole = guild.roles.cache.find(r => r.name.toLowerCase().includes('member'));

    console.log('@everyone ID:', everyoneRole.id);
    console.log('Member Role:', memberRole ? `${memberRole.name} (${memberRole.id})` : 'NOT FOUND');

    console.log('\n=== VERIFICANDO CANAIS SENSIVEIS ===');
    const targetChannels = guild.channels.cache.filter(ch => 
      ch.type !== ChannelType.GuildCategory && (
        ch.name.includes('keys') || 
        ch.name.includes('board') || 
        ch.name.includes('admin') || 
        ch.name.includes('holding') ||
        ch.name.includes('cybersec') ||
        ch.name.includes('pvd') ||
        (ch.parent && (ch.parent.name.includes('OFFICE') || ch.parent.name.includes('DIRECTORY') || ch.parent.name.includes('CYBERSEC')))
      )
    );

    for (const [id, ch] of targetChannels) {
      console.log(`\n--------------------------------------------------`);
      console.log(`Canal: #${ch.name} (${ch.id}) | Tipo: ${ch.type}`);
      console.log(`Categoria: ${ch.parent ? ch.parent.name + ' (' + ch.parentId + ')' : 'SEM CATEGORIA'}`);
      
      const chOverwrites = ch.permissionOverwrites.cache.map(ow => {
        const target = ow.type === 0 ? (guild.roles.cache.get(ow.id)?.name || ow.id) : ('Membro:' + ow.id);
        return `[${target}] ALLOW: [${ow.allow.toArray().join(', ')}] | DENY: [${ow.deny.toArray().join(', ')}]`;
      });
      console.log('Overwrites no canal:', chOverwrites.length ? chOverwrites : '(nenhum, herda)');

      if (ch.parent) {
        const catOverwrites = ch.parent.permissionOverwrites.cache.map(ow => {
          const target = ow.type === 0 ? (guild.roles.cache.get(ow.id)?.name || ow.id) : ('Membro:' + ow.id);
          return `[${target}] ALLOW: [${ow.allow.toArray().join(', ')}] | DENY: [${ow.deny.toArray().join(', ')}]`;
        });
        console.log('Overwrites na categoria:', catOverwrites.length ? catOverwrites : '(nenhum)');
      }

      const canEveryone = ch.permissionsFor(everyoneRole).has(PermissionFlagsBits.ViewChannel);
      const canMember = memberRole ? ch.permissionsFor(memberRole).has(PermissionFlagsBits.ViewChannel) : false;
      console.log(`>> VISIBILIDADE:`);
      console.log(`   @everyone pode ver? ${canEveryone}`);
      console.log(`   Member pode ver?    ${canMember}`);
    }

    console.log('\n=== CARGOS COM ADMINISTRATOR ===');
    for (const [id, r] of guild.roles.cache.sort((a,b) => b.position - a.position)) {
      if (r.permissions.has(PermissionFlagsBits.Administrator)) {
        console.log(`- pos ${r.position}: ${r.name} (${r.id}) [ADMIN]`);
      }
    }

    console.log('\n=== CARGOS COM VIEW_CHANNEL GLOBAL ===');
    for (const [id, r] of guild.roles.cache.sort((a,b) => b.position - a.position)) {
      if (r.permissions.has(PermissionFlagsBits.ViewChannel)) {
        console.log(`- pos ${r.position}: ${r.name} (${r.id}) [ViewChannel=true]`);
      }
    }

  } catch (err) {
    console.error('ERRO:', err);
  } finally {
    c.destroy();
    process.exit(0);
  }
}

c.once('clientReady', run);
c.once('ready', run);
c.login(process.env.DISCORD_TOKEN).catch(e => {
  console.error('LOGIN ERROR:', e);
  process.exit(1);
});
