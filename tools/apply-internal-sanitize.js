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
  developer: '1456796725980172351',   // </>・ALRI DEVELOPMENT (cargo)
  cybersec: '1492707474447536291',    // cargo cybersec
  githubRelay: '1492707490570440794', // @GitHub Relay
  legacyUnknown: '1550011211649912873'
};

const TARGETS = [
  {
    key: 'DEV',
    categoryId: '1456796725980172351',
    oldNameIncludes: 'ALRI DEVELOPMENT',
    newName: '🔒・05.1 — ALRI DEV',
    accessRoleIds: [E.developer, E.owner, E.coo, E.director],
    allowedChannels: 'all',
    renames: [
      { from: '🖥️・ALRI DEV CALL', to: '🖥️・dev-call' }
    ]
  },
  {
    key: 'CYBERSEC',
    categoryId: '1492711318598451422',
    oldNameIncludes: 'CYBERSECURITY',
    newName: '🔒・05.2 — ALRI CYBERSEC',
    accessRoleIds: [E.cybersec, E.owner, E.coo, E.director],
    allowedChannels: 'all',
    renames: [
      { from: 'chat-cybersec', to: '🛡️・cybersec-chat' }
    ]
  },
  {
    key: 'GITHUB',
    categoryId: '1501322337528844358',
    oldNameIncludes: 'ALRI GITHUB',
    newName: '🔒・05.4 — GITHUB RELAY',
    accessRoleIds: [E.githubRelay, E.owner, E.coo, E.director],
    allowedChannels: ['github-webhook-alrigroup', 'github-webhook-alexsanderalri'],
    restrictedChannels: ['github-sc-zerohum'],
    restrictedRoleIds: [E.director, E.owner, E.coo],
    renames: []
  }
];

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function log(channel, title, desc, color = 0x00aaff) {
  console.log(`[${IS_DRY_RUN ? 'DRY' : 'EXEC'}] ${title} :: ${desc}`);
  if (IS_DRY_RUN || !channel) return;
  try {
    const embed = new EmbedBuilder()
      .setTitle(title)
      .setDescription(desc)
      .setColor(color)
      .setTimestamp();
    await channel.send({ embeds: [embed] });
    await sleep(400);
  } catch (e) {
    console.error(`[LOG FAIL] ${e.message}`);
  }
}

function buildCategoryOverwrites(accessRoleIds, allowSend = true) {
  const allowPerms = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory];
  if (allowSend) allowPerms.push(PermissionFlagsBits.SendMessages);
  return [
    {
      id: E.everyone,
      deny: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory
      ]
    },
    ...accessRoleIds.map((id) => ({ id, allow: allowPerms }))
  ];
}

async function sanitizeCategory(guild, logChannel, target) {
  const cat = await guild.channels.fetch(target.categoryId).catch(() => null);
  if (!cat || cat.type !== ChannelType.GuildCategory) {
    await log(logChannel, '❌ Categoria Ausente', `Categoria \`${target.oldNameIncludes}\` (${target.categoryId}) nao encontrada.`, 0xff0000);
    return;
  }

  if (cat.name !== target.newName) {
    if (!IS_DRY_RUN) await cat.setName(target.newName);
    await log(logChannel, '📁 Categoria Renomeada', `\`${cat.name}\` → \`${target.newName}\``);
    await sleep(800);
  }

  const catOverwrites = buildCategoryOverwrites(target.accessRoleIds, target.allowedChannels !== 'all');
  if (!IS_DRY_RUN) await cat.permissionOverwrites.set(catOverwrites);
  await log(
    logChannel,
    '🔐 Overwrites Aplicados na Categoria',
    `**${target.newName}** agora usa heranca. @everyone deny ViewChannel. Acesso: ${target.accessRoleIds.length} cargo(s).`
  );
  await sleep(800);

  const allChannels = await guild.channels.fetch();
  const children = allChannels.filter((c) => c && c.parentId === target.categoryId);

  for (const ch of children.values()) {
    const isRestricted = target.restrictedChannels && target.restrictedChannels.some((n) => ch.name.includes(n));

    if (isRestricted && target.restrictedRoleIds) {
      const restrictedOverwrites = [
        {
          id: E.everyone,
          deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
        },
        ...target.restrictedRoleIds.map((id) => ({
          id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
          deny: [PermissionFlagsBits.SendMessages]
        }))
      ];
      if (!IS_DRY_RUN) await ch.permissionOverwrites.set(restrictedOverwrites);
      await log(
        logChannel,
        '🔒 Canal Restrito (excecao explicita)',
        `Canal <#${ch.id}> mantem overwrite proprio: acesso restrito a cargos executivos.`
      );
      await sleep(600);
    } else if (ch.permissionOverwrites.cache.size > 0) {
      if (!IS_DRY_RUN) await ch.permissionOverwrites.set([]);
      await log(
        logChannel,
        '🧹 Overwrite Local Removido',
        `Canal <#${ch.id}> agora herda permissao exclusivamente da categoria.`
      );
      await sleep(600);
    }
  }

  const fresh = await guild.channels.fetch();
  for (const item of target.renames) {
    const ch = fresh.find((c) => c && c.parentId === target.categoryId && c.name.toLowerCase() === item.from.toLowerCase());
    if (!ch) {
      const existing = fresh.find((c) => c && c.parentId === target.categoryId && c.name.toLowerCase() === item.to.toLowerCase());
      if (existing) continue;
      await log(logChannel, '⚠️ Canal Ausente', `Canal \`${item.from}\` nao encontrado em ${target.newName}.`, 0xffaa00);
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
    const logChannel = await guild.channels.fetch(LOG_CHANNEL_ID).catch(() => null);

    await log(
      logChannel,
      '⚙️ [SANITIZACAO] Categorias Internas (DEV / CYBERSEC / GITHUB)',
      `**Modo:** ${IS_DRY_RUN ? 'DRY-RUN' : 'LIVE'}\n**Diretriz:** heranca por categoria, zero overwrite por canal (exceto restricoes explicitas), zero membro individual.`,
      0xffaa00
    );

    for (const target of TARGETS) {
      await sanitizeCategory(guild, logChannel, target);
      await sleep(1200);
    }

    // Limpeza da categoria vazia ALRI GROUP
    const emptyCat = await guild.channels.fetch('1456811833578225860').catch(() => null);
    if (emptyCat && emptyCat.type === ChannelType.GuildCategory) {
      const allCh = await guild.channels.fetch();
      const kids = allCh.filter((c) => c && c.parentId === emptyCat.id);
      if (kids.size === 0) {
        if (!IS_DRY_RUN) await emptyCat.delete('Categoria vazia — consolidada no bloco 05');
        await log(logChannel, '🗑️ Categoria Vazia Removida', '`👑・ALRI GROUP` (vazia) deletada com sucesso.', 0x888888);
      } else {
        await log(logChannel, '⚠️ Categoria Nao Removida', `\`👑・ALRI GROUP\` tem ${kids.size} canal(is) — nao deletada.`, 0xffaa00);
      }
    }

    await log(
      logChannel,
      '🎉 [SANITIZACAO] Concluida',
      'Bloco 05 padronizado.\n• 05.1 ALRI DEV\n• 05.2 ALRI CYBERSEC\n• 05.4 GITHUB RELAY\n• PVD intocado\n• Conteudo dos canais preservado.',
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
