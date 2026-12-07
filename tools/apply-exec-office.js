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
  ceo: '1503874261104853234',            // 👑
  owner: '1456787637888352400',          // 👑・ALRI OWNER
  coo: '1456788135294800131',            // 👑・ALRI COO
  director: '1456791311351808142'        // 👑・ALRI DIRECTOR
};

const CEO_CATEGORY_ID = '1502683406306115620';
const ADMIN_CATEGORY_ID = '1456796325973856429';

const CEO_CATEGORY_NAME = '🔒・05.0 — EXECUTIVE OFFICE';
const ADMIN_CATEGORY_NAME = '🔒・05.3 — DIRECTORY & OPS';

const CEO_CHANNEL_RENAMES = [
  { id: '1456796545491013662', from: 'gabinete do alekks', to: '🔊・ceo-voice' },
  { id: '1502685085390995546', from: 'alrigroup', to: '🏛️・holding-notes' },
  { id: '1499262556257386547', from: '📝・alrios-to-do', to: '📝・alrios-todo' },
  { id: '1499260911544827944', from: '📝・daily', to: '📝・daily-log' },
  { id: '1492902842963464263', from: '👑・links', to: '🔗・links-vault' },
  { id: '1502685654545600573', from: '🔑・keys', to: '🔑・keys' },
  { id: '1493737282736488468', from: 'random', to: '🎲・ceo-random' },
  { id: '1544556507453071432', from: 'bot', to: '🤖・bot-test' }
];

const ADMIN_CHANNEL_RENAMES = [
  { id: '1456796435327614976', from: '👑・administrativo-chat', to: '💬・board-chat' },
  { id: '1458214548145180832', from: '👑・commands-adm', to: '🤖・admin-commands' }
];

const CEO_CATEGORY_OVERWRITES = [
  {
    id: E.everyone,
    deny: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.Connect,
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory
    ]
  },
  {
    id: E.ceo,
    allow: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.Connect,
      PermissionFlagsBits.Speak,
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory
    ]
  }
];

const ADMIN_CATEGORY_OVERWRITES = [
  {
    id: E.everyone,
    deny: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.Connect,
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory
    ]
  },
  {
    id: E.owner,
    allow: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory
    ]
  },
  {
    id: E.coo,
    allow: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory
    ]
  },
  {
    id: E.director,
    allow: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory
    ]
  }
];

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function sendEmbedLog(channel, title, desc, color = 0x00aaff) {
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

async function applyCategory(guild, logChannel, catId, newName, overwrites, renames) {
  const category = await guild.channels.fetch(catId).catch(() => null);
  if (!category || category.type !== ChannelType.GuildCategory) {
    await sendEmbedLog(logChannel, '❌ Categoria Ausente', `Categoria \`${catId}\` nao encontrada.`, 0xff0000);
    return;
  }

  // 1. Renomear categoria
  if (category.name !== newName) {
    if (!IS_DRY_RUN) await category.setName(newName);
    await sendEmbedLog(logChannel, '📁 Categoria Renomeada', `\`${category.name}\` → \`${newName}\``);
    await sleep(800);
  }

  // 2. Aplicar overwrites na CATEGORIA (heranca para canais filhos)
  if (!IS_DRY_RUN) await category.permissionOverwrites.set(overwrites);
  await sendEmbedLog(
    logChannel,
    '🔐 Overwrites Aplicados na Categoria',
    `Categoria **${newName}** agora usa heranca. \`@everyone\` deny ViewChannel. Apenas cargos autorizados com allow.`
  );
  await sleep(800);

  // 3. Remover overwrites locais dos canais filhos (heranca limpa)
  const allChannels = await guild.channels.fetch();
  const children = allChannels.filter((c) => c && c.parentId === catId);

  for (const ch of children.values()) {
    if (ch.permissionOverwrites.cache.size > 0) {
      if (!IS_DRY_RUN) {
        // Zera overwrites locais: passa a herdar SOMENTE da categoria.
        await ch.permissionOverwrites.set([]);
      }
      await sendEmbedLog(
        logChannel,
        '🧹 Overwrite Local Removido',
        `Canal <#${ch.id}> agora herda permissao exclusivamente da categoria.`
      );
      await sleep(600);
    }
  }

  // 4. Renomear canais
  const fresh = await guild.channels.fetch();
  for (const item of renames) {
    const ch = fresh.get(item.id);
    if (!ch) {
      await sendEmbedLog(logChannel, '⚠️ Canal Ausente', `Canal \`${item.from}\` (${item.id}) nao existe — possivelmente deletado.`, 0xffaa00);
      continue;
    }
    if (ch.name === item.to) continue;
    if (!IS_DRY_RUN) await ch.setName(item.to);
    await sendEmbedLog(logChannel, '🔄 Canal Renomeado', `\`${ch.name}\` → \`${item.to}\``);
    await sleep(800);
  }
}

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const logChannel = await guild.channels.fetch(LOG_CHANNEL_ID).catch(() => null);

    await sendEmbedLog(
      logChannel,
      '⚙️ [SANITIZACAO] Gabinete + Administrativo',
      `**Modo:** ${IS_DRY_RUN ? 'DRY-RUN' : 'LIVE'}\n**Escopo:** CEO Office + Directory & Ops.\n**Diretriz:** heranca por categoria, zero overwrite por canal, zero membro individual.`,
      0xffaa00
    );

    // CEO OFFICE
    await applyCategory(
      guild,
      logChannel,
      CEO_CATEGORY_ID,
      CEO_CATEGORY_NAME,
      CEO_CATEGORY_OVERWRITES,
      CEO_CHANNEL_RENAMES
    );

    await sleep(1500);

    // DIRECTORY & OPS
    await applyCategory(
      guild,
      logChannel,
      ADMIN_CATEGORY_ID,
      ADMIN_CATEGORY_NAME,
      ADMIN_CATEGORY_OVERWRITES,
      ADMIN_CHANNEL_RENAMES
    );

    await sendEmbedLog(
      logChannel,
      '🎉 [SANITIZACAO] Concluida',
      'Ambas as categorias padronizadas. Overwrites agora vivem na categoria. Canais herdam.\n\n• `attack-shark`: ausente (deletado pelo owner) — ignorado.\n• `#🔑・keys`: preservado, conteudo intacto.',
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
