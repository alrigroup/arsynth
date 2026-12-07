/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const {
  Client,
  GatewayIntentBits,
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder
} = require('discord.js');

const GUILD_ID = '1417993044350861374';
const LOG_CHANNEL_ID = '1544573268831244308';
const IS_DRY_RUN = process.argv.includes('--dry-run');

const E = {
  everyone: '1417993044350861374',
  owner: '1456787637888352400',
  coo: '1456788135294800131',
  director: '1456791311351808142',
  developer: '1492707487990677614',
  cybersec: '1492707474447536291',
  githubRelayOld: '1492707490570440794'
};

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function log(channel, title, desc, color = 0x00aaff) {
  console.log(`[${IS_DRY_RUN ? 'DRY' : 'EXEC'}] ${title} :: ${desc}`);
  if (IS_DRY_RUN || !channel) return;
  try {
    const embed = new EmbedBuilder().setTitle(title).setDescription(desc).setColor(color).setTimestamp();
    await channel.send({ embeds: [embed] });
    await sleep(400);
  } catch (e) {
    console.error(`[LOG FAIL] ${e.message}`);
  }
}

function buildOverwrites(guild, roleIds, allowSend = true) {
  const allowPerms = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory];
  if (allowSend) allowPerms.push(PermissionFlagsBits.SendMessages);

  const everyoneRole = guild.roles.everyone;
  const result = [
    {
      id: everyoneRole.id,
      deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
    }
  ];

  for (const rid of roleIds) {
    const role = guild.roles.resolve(rid);
    if (!role) {
      throw new Error(`Cargo ${rid} nao resolvido no cache. Abortando por seguranca.`);
    }
    result.push({ id: role.id, allow: allowPerms });
  }
  return result;
}

async function sanitizeCategory(guild, logChannel, target) {
  const cat = await guild.channels.fetch(target.categoryId).catch(() => null);
  if (!cat || cat.type !== ChannelType.GuildCategory) {
    await log(logChannel, '❌ Categoria Ausente', `\`${target.oldName}\` (${target.categoryId}) nao encontrada.`, 0xff0000);
    return;
  }

  if (cat.name !== target.newName) {
    if (!IS_DRY_RUN) await cat.setName(target.newName);
    await log(logChannel, '📁 Categoria Renomeada', `\`${cat.name}\` → \`${target.newName}\``);
    await sleep(800);
  } else {
    await log(logChannel, '⏭️ Categoria Ja Padronizada', `\`${cat.name}\` sem alteracao.`);
  }

  const catOverwrites = buildOverwrites(guild, target.accessRoleIds, target.allowSend);
  if (!IS_DRY_RUN) await cat.permissionOverwrites.set(catOverwrites);
  await log(
    logChannel,
    '🔐 Overwrites na Categoria',
    `**${target.newName}** — heranca ativa. @everyone deny View. ${target.accessRoleIds.length} cargo(s) com allow.`
  );
  await sleep(800);

  const allChannels = await guild.channels.fetch();
  const children = allChannels.filter((c) => c && c.parentId === target.categoryId);

  for (const ch of children.values()) {
    if (target.keepLocal && target.keepLocal.some((n) => ch.name.includes(n))) {
      await log(logChannel, '🔒 Canal com Overwrite Proprio Preservado', `<#${ch.id}> mantem regra local.`);
      continue;
    }
    if (ch.permissionOverwrites.cache.size > 0) {
      if (!IS_DRY_RUN) await ch.permissionOverwrites.set([]);
      await log(logChannel, '🧹 Overwrite Local Removido', `<#${ch.id}> agora herda da categoria.`);
      await sleep(600);
    }
  }

  const fresh = await guild.channels.fetch();
  for (const item of target.renames || []) {
    const ch = fresh.find((c) => c && c.parentId === target.categoryId && c.name.toLowerCase() === item.from.toLowerCase());
    if (!ch) {
      await log(logChannel, '⚠️ Canal Ausente', `\`${item.from}\` nao encontrado em ${target.newName}.`, 0xffaa00);
      continue;
    }
    if (ch.name === item.to) continue;
    if (!IS_DRY_RUN) await ch.setName(item.to);
    await log(logChannel, '🔄 Canal Renomeado', `\`${ch.name}\` → \`${item.to}\``);
    await sleep(800);
  }
}

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    // CRITICO: popular cache de roles ANTES de montar overwrites
    await guild.roles.fetch();
    await guild.channels.fetch();

    const logChannel = await guild.channels.fetch(LOG_CHANNEL_ID).catch(() => null);

    await log(
      logChannel,
      '⚙️ [SANITIZACAO v2] Categorias Internas',
      `**Modo:** ${IS_DRY_RUN ? 'DRY-RUN' : 'LIVE'}\n**Fix:** resolucao de cargos via cache antes de overwrites.\n**Escopo:** renomeacao + heranca. SEM delecao de cargos nesta rodada.`,
      0xffaa00
    );

    // 1. Renomear cargo CYBERSEC e AR PVD
    const cybersecRole = guild.roles.resolve(E.cybersec);
    if (cybersecRole && cybersecRole.name !== '🛡️・ALRI CYBERSEC') {
      if (!IS_DRY_RUN) await cybersecRole.setName('🛡️・ALRI CYBERSEC');
      await log(logChannel, '🔄 Cargo Renomeado', `\`${cybersecRole.name}\` → \`🛡️・ALRI CYBERSEC\``);
      await sleep(700);
    }

    const pvdRole = guild.roles.resolve('1456785638773887167');
    if (pvdRole && pvdRole.name !== '🔑・AR PVD') {
      if (!IS_DRY_RUN) await pvdRole.setName('🔑・AR PVD');
      await log(logChannel, '🔄 Cargo Renomeado', `\`${pvdRole.name}\` → \`🔑・AR PVD\``);
      await sleep(700);
    }

    const memberRole = guild.roles.resolve('1456785314894053519');
    if (memberRole && memberRole.name !== '👥・Member') {
      if (!IS_DRY_RUN) await memberRole.setName('👥・Member');
      await log(logChannel, '🔄 Cargo Renomeado', `\`${memberRole.name}\` → \`👥・Member\``);
      await sleep(700);
    }

    const pvdMgr = guild.roles.resolve('1456788215548608614');
    if (pvdMgr && pvdMgr.name !== '🔑・PVD Manager') {
      if (!IS_DRY_RUN) await pvdMgr.setName('🔑・PVD Manager');
      await log(logChannel, '🔄 Cargo Renomeado', `\`${pvdMgr.name}\` → \`🔑・PVD Manager\``);
      await sleep(700);
    }

    // 2. Criar @GitHub Relay limpo (se nao existir)
    let ghRelay = guild.roles.cache.find((r) => r.name === 'GitHub Relay');
    if (!ghRelay) {
      if (!IS_DRY_RUN) {
        ghRelay = await guild.roles.create({
          name: 'GitHub Relay',
          color: '#5865F2',
          reason: 'Cargo operacional para webhooks GitHub (substitui AROS)'
        });
      }
      await log(logChannel, '🛡️ Cargo Criado', 'Cargo `GitHub Relay` criado para webhooks.');
      await sleep(900);
    }

    // 3. Sanitizar categorias internas
    const TARGETS = [
      {
        categoryId: '1492711318598451422',
        oldName: 'ALRI CYBERSECURITY',
        newName: '🔒・05.2 — ALRI CYBERSEC',
        accessRoleIds: [E.cybersec, E.owner, E.coo, E.director],
        allowSend: true,
        renames: [{ from: 'chat-cybersec', to: '🛡️・cybersec-chat' }]
      },
      {
        categoryId: '1501322337528844358',
        oldName: 'ALRI GITHUB',
        newName: '🔒・05.4 — GITHUB RELAY',
        accessRoleIds: [E.owner, E.coo, E.director],
        allowSend: false,
        keepLocal: ['github-webhook', 'github-sc-zerohum'],
        renames: []
      }
    ];

    for (const t of TARGETS) {
      await sanitizeCategory(guild, logChannel, t);
      await sleep(1200);
    }

    await log(
      logChannel,
      '🎉 [SANITIZACAO v2] Concluida',
      'Renomeacoes aplicadas. Heranca por categoria ativa.\n• 05.2 CYBERSEC\n• 05.4 GITHUB RELAY\n• Cargo GitHub Relay criado\n• PVD intocado.\n\n⚠️ Delecoes pendentes de confirmacao: Visitor vs Member, divisores esteticos.',
      0x00ff88
    );

    console.log('[CONCLUIDO]');
  } catch (err) {
    console.error('[ERRO CRITICO]', err);
  } finally {
    await client.destroy();
    process.exit(0);
  }
});

client.login(process.env.DISCORD_TOKEN).catch((err) => {
  console.error('[ERRO CONEXAO]', err.message);
  process.exit(1);
});
