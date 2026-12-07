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

const AUDIT_CATEGORY_ID = '1456798338287403038'; // 📜・DC LOGS
const AUDIT_NEW_NAME = '🛡️・06 — AUDIT';
const AUDIT_KEEP_CHANNEL = '1544573268831244308'; // #ardcbot-logs oficial

const AUDIT_CHANNELS = [
  { name: '🤖・system-logs', topic: 'Logs de infraestrutura do ARDCBOT' },
  { name: '🚨・mod-logs', topic: 'Ban, unban, kick, timeout, automod' },
  { name: '💬・message-logs', topic: 'Mensagens editadas e deletadas' },
  { name: '👥・member-logs', topic: 'Join, leave, verificacoes' },
  { name: '🏷️・role-nick-logs', topic: 'Mudancas de apelido e cargos' },
  { name: '🔊・voice-logs', topic: 'Entradas e saidas de call' }
];

const RIPB_CATEGORY_ID = '1521982923677368482';
const RIPB_NEW_NAME = '🛍️・RIPB (hidden)';

const E = {
  everyone: '1417993044350861374',
  owner: '1456787637888352400',
  coo: '1456788135294800131',
  director: '1456791311351808142'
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

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    await guild.roles.fetch();
    await guild.channels.fetch();

    const logChannel = await guild.channels.fetch(LOG_CHANNEL_ID).catch(() => null);

    await log(
      logChannel,
      '⚙️ [AUDIT + RIPB] Iniciando',
      `**Modo:** ${IS_DRY_RUN ? 'DRY-RUN' : 'LIVE'}\n**Escopo:** renomear DC LOGS -> 06 AUDIT, criar 6 canais consolidados, ocultar RIPB.`,
      0xffaa00
    );

    // ===== 1. AUDIT CATEGORY =====
    const auditCat = await guild.channels.fetch(AUDIT_CATEGORY_ID).catch(() => null);
    if (!auditCat || auditCat.type !== ChannelType.GuildCategory) {
      await log(logChannel, '❌ Categoria AUDIT Ausente', `ID ${AUDIT_CATEGORY_ID} nao encontrada.`, 0xff0000);
    } else {
      if (auditCat.name !== AUDIT_NEW_NAME) {
        if (!IS_DRY_RUN) await auditCat.setName(AUDIT_NEW_NAME);
        await log(logChannel, '📁 Categoria Renomeada', `\`${auditCat.name}\` → \`${AUDIT_NEW_NAME}\``);
        await sleep(800);
      } else {
        await log(logChannel, '⏭️ Categoria Ja Renomeada', `\`${auditCat.name}\``);
      }

      // Overwrite da categoria: somente executivos veem
      const ownerRole = guild.roles.resolve(E.owner);
      const cooRole = guild.roles.resolve(E.coo);
      const dirRole = guild.roles.resolve(E.director);
      const auditOverwrites = [
        {
          id: guild.roles.everyone.id,
          deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
        }
      ];
      for (const r of [ownerRole, cooRole, dirRole]) {
        if (r) auditOverwrites.push({ id: r.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.SendMessages] });
      }
      if (!IS_DRY_RUN) await auditCat.permissionOverwrites.set(auditOverwrites);
      await log(logChannel, '🔐 Overwrites AUDIT', 'Executivos com acesso. @everyone deny.');
      await sleep(800);

      // Renomear o canal oficial do ARDCBOT para system-logs (PRESERVA HISTORICO)
      const officialLog = await guild.channels.fetch(AUDIT_KEEP_CHANNEL).catch(() => null);
      if (officialLog) {
        if (officialLog.name !== '🤖・system-logs') {
          if (!IS_DRY_RUN) await officialLog.setName('🤖・system-logs');
          await log(logChannel, '🔄 Canal Oficial Renomeado', `\`${officialLog.name}\` → \`🤖・system-logs\` (historico preservado)`);
          await sleep(800);
        }
        if (officialLog.parentId !== AUDIT_CATEGORY_ID) {
          if (!IS_DRY_RUN) await officialLog.setParent(AUDIT_CATEGORY_ID);
          await log(logChannel, '📁 Canal Oficial Movido', `#🤖・system-logs movido para ${AUDIT_NEW_NAME}`);
          await sleep(800);
        }
      }

      // Criar os 5 canais consolidados restantes
      const freshChannels = await guild.channels.fetch();
      for (const spec of AUDIT_CHANNELS) {
        if (spec.name === '🤖・system-logs') continue;
        const existing = freshChannels.find((c) => c && c.parentId === AUDIT_CATEGORY_ID && c.name === spec.name);
        if (existing) {
          await log(logChannel, '⏭️ Canal Ja Existe', `#${spec.name}`);
          continue;
        }
        if (!IS_DRY_RUN) {
          await guild.channels.create({
            name: spec.name,
            type: ChannelType.GuildText,
            parent: AUDIT_CATEGORY_ID,
            topic: spec.topic
          });
        }
        await log(logChannel, '✨ Canal Criado', `#${spec.name} em ${AUDIT_NEW_NAME}`);
        await sleep(900);
      }

      // Enxugar: apagar os 26 canais antigos (todos menos o oficial do bot)
      const afterChannels = await guild.channels.fetch();
      const oldLogs = afterChannels.filter((c) => c && c.parentId === AUDIT_CATEGORY_ID);
      const newNames = new Set(AUDIT_CHANNELS.map((s) => s.name));
      for (const ch of oldLogs.values()) {
        if (ch.id === AUDIT_KEEP_CHANNEL) continue;
        if (newNames.has(ch.name)) continue;
        if (!IS_DRY_RUN) await ch.delete('Consolidacao AUDIT: canal de log obsoleto');
        await log(logChannel, '🗑️ Canal Antigo Removido', `#${ch.name} (${ch.id})`, 0x888888);
        await sleep(700);
      }
    }

    // ===== 2. RIPB HIDDEN =====
    const ripbCat = await guild.channels.fetch(RIPB_CATEGORY_ID).catch(() => null);
    if (!ripbCat || ripbCat.type !== ChannelType.GuildCategory) {
      await log(logChannel, '❌ Categoria RIPB Ausente', `ID ${RIPB_CATEGORY_ID} nao encontrada.`, 0xff0000);
    } else {
      if (ripbCat.name !== RIPB_NEW_NAME) {
        if (!IS_DRY_RUN) await ripbCat.setName(RIPB_NEW_NAME);
        await log(logChannel, '📁 Categoria Renomeada', `\`${ripbCat.name}\` → \`${RIPB_NEW_NAME}\``);
        await sleep(800);
      }

      if (!IS_DRY_RUN) {
        await ripbCat.permissionOverwrites.set([
          { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] }
        ]);
      }
      await log(logChannel, '🙈 RIPB Ocultada', '@everyone deny ViewChannel. Categoria invisivel.');
      await sleep(800);
    }

    // ===== 3. DESTRANCAR 02/03/04 (trocar Visitor por Member) =====
    const memberRole = guild.roles.resolve('1456785314894053519');
    const visitorRole = guild.roles.resolve('1552119162187284532');
    const COMMUNITY_FIX = [
      { name: '02 — COMMUNITY', allowSend: true },
      { name: '03 — PROJECTS', allowSend: true },
      { name: '04 — SUPPORT', allowSend: false }
    ];

    if (memberRole) {
      for (const spec of COMMUNITY_FIX) {
        const cat = guild.channels.cache.find((c) => c && c.type === ChannelType.GuildCategory && c.name.includes(spec.name));
        if (!cat) {
          await log(logChannel, '⚠️ Categoria Ausente', `${spec.name} nao encontrada.`, 0xffaa00);
          continue;
        }
        const allowPerms = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory];
        if (spec.allowSend) allowPerms.push(PermissionFlagsBits.SendMessages);
        const ow = [
          { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: memberRole.id, allow: allowPerms }
        ];
        if (!IS_DRY_RUN) await cat.permissionOverwrites.set(ow);
        await log(
          logChannel,
          '🔓 Categoria Destrancada',
          `**${cat.name}** agora acessivel por \`👥・Member\` (${spec.allowSend ? 'ler+escrever' : 'somente leitura'}).`
        );
        await sleep(900);
      }
    } else {
      await log(logChannel, '❌ Cargo Member Ausente', 'Nao foi possivel destrancar 02/03/04.', 0xff0000);
    }

    await log(
      logChannel,
      '🎉 [AUDIT + RIPB + UNLOCK] Concluido',
      '• `06 — AUDIT` criada com 6 canais consolidados\n• Canais antigos removidos\n• RIPB ocultada\n• `02`/`03`/`04` destrancadas para `👥・Member`\n• PVD intocado',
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
