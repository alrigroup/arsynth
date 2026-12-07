/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

'use strict';

const fs = require('fs');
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

console.log(`[MODO DE EXECUCAO] ${IS_DRY_RUN ? '🔍 DRY-RUN (SOMENTE LEITURA E SIMULACAO)' : '⚡ LIVE APPLY (APLICACAO REAL)'}`);

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

async function logAction(logChannel, title, desc, color = 0x00aaff) {
  console.log(`[PLAN] ${title} -> ${desc}`);
  if (!IS_DRY_RUN && logChannel) {
    try {
      const embed = new EmbedBuilder()
        .setTitle(title)
        .setDescription(desc)
        .setColor(color)
        .setTimestamp();
      await logChannel.send({ embeds: [embed] });
    } catch (e) {
      console.error(`[FALHA LOG DISCORD] ${e.message}`);
    }
  }
}

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const channels = await guild.channels.fetch();
    const roles = await guild.roles.fetch();
    const logChannel = await guild.channels.fetch(LOG_CHANNEL_ID).catch(() => null);

    console.log(`[CONECTADO] Guild: ${guild.name} (${guild.id})`);

    // 1. CARGOS: Verificar / Criar cargo @Visitor
    let visitorRole = roles.find(r => r.name.toLowerCase() === 'visitor');
    if (!visitorRole) {
      console.log(`[CARGO] Criar cargo: @Visitor`);
      if (!IS_DRY_RUN) {
        visitorRole = await guild.roles.create({
          name: 'Visitor',
          color: '#00ffaa',
          reason: 'Cargo de visitante apos verificacao'
        });
        await logAction(logChannel, '🛡️ Cargo Criado', `Cargo <@&${visitorRole.id}> criado com sucesso.`, 0x00ff88);
      }
    } else {
      console.log(`[CARGO] Cargo @Visitor existente (ID: ${visitorRole.id})`);
    }

    const everyoneRole = guild.roles.everyone;

    // 2. CATEGORIAS INTOCAVEIS
    // Categoria PVD: 1417993045290389666 -> NADA SERA MODIFICADO
    // Categoria RIPB: 1521982923677368482 -> Oculta para @everyone
    console.log(`\n--- PRESERVACAO E REGRAS RESTRITAS ---`);
    console.log(`[PRESERVAR] PVD (ID 1417993045290389666): NENHUM canal ou call sera alterado.`);
    console.log(`[PRESERVAR] keys (ID 1502685764268199988): Movido/mantido no Gabinete, NUNCA apagado.`);
    console.log(`[PRESERVAR] Webhooks GitHub: Mantidos sob categoria GITHUB RELAY.`);
    console.log(`[PRESERVAR] WMAROS changelog / intro: Movidos para PROJECTS com conteudo preservado.`);

    // 3. ESTRUTURA ALVO DE CATEGORIAS E CANAIS
    const PLAN = [
      {
        targetCategoryName: '🚪・00 — GATEWAY',
        categoryPerms: [
          { id: everyoneRole.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory], deny: [PermissionFlagsBits.SendMessages] }
        ],
        channels: [
          { name: '📜・rules', type: ChannelType.GuildText, moveFrom: '📖・regras', readOnly: true },
          { name: '✅・verify-here', type: ChannelType.GuildText, createIfMissing: true, readOnly: true },
          { name: '👋・introductions', type: ChannelType.GuildText, moveFrom: '💬・visitante', readOnly: false },
          { name: '🔊・waiting-room', type: ChannelType.GuildVoice, moveFrom: '📞・aguardando' }
        ]
      },
      {
        targetCategoryName: '🏛️・01 — INSTITUTIONAL',
        categoryPerms: [
          { id: everyoneRole.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory], deny: [PermissionFlagsBits.SendMessages] }
        ],
        channels: [
          { name: '📌・welcome', type: ChannelType.GuildText, createIfMissing: true, readOnly: true },
          { name: '🌐・ecosystem', type: ChannelType.GuildText, createIfMissing: true, readOnly: true },
          { name: '📢・announcements', type: ChannelType.GuildText, moveFrom: '📢・avisos', readOnly: true },
          { name: '🚀・roadmap', type: ChannelType.GuildText, createIfMissing: true, readOnly: true },
          { name: '📮・contact', type: ChannelType.GuildText, createIfMissing: true, readOnly: true }
        ]
      },
      {
        targetCategoryName: '💬・02 — COMMUNITY',
        categoryPerms: [
          { id: everyoneRole.id, deny: [PermissionFlagsBits.ViewChannel] },
          ...(visitorRole ? [{ id: visitorRole.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] }] : [])
        ],
        channels: [
          { name: '💬・general', type: ChannelType.GuildText, moveFrom: '🌍・chat-geral' },
          { name: '💻・tech-talk', type: ChannelType.GuildText, createIfMissing: true },
          { name: '💡・suggestions', type: ChannelType.GuildText, createIfMissing: true },
          { name: '🤖・bot-commands', type: ChannelType.GuildText, moveFrom: '🤖・comandos' },
          { name: '🎵・music', type: ChannelType.GuildText, moveFrom: '🤖・musica' },
          { name: '🔊・Community Voice', type: ChannelType.GuildVoice, moveFrom: '🌍・CALL GERAL' },
          { name: '🔗・invite', type: ChannelType.GuildText, moveFrom: '📥・convite', readOnly: true }
        ]
      },
      {
        targetCategoryName: '📦・03 — PROJECTS',
        categoryPerms: [
          { id: everyoneRole.id, deny: [PermissionFlagsBits.ViewChannel] },
          ...(visitorRole ? [{ id: visitorRole.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] }] : [])
        ],
        channels: [
          { name: '🖥️・alrios', type: ChannelType.GuildText, createIfMissing: true },
          { name: '📱・alrios-apps', type: ChannelType.GuildText, createIfMissing: true },
          { name: '🪟・wmaros-windows', type: ChannelType.GuildText, moveFrom: '🖥️・wmaros-windows' },
          { name: '💬・wmaros-chat', type: ChannelType.GuildText, moveFrom: 'chat-wmaros' },
          { name: '📄・wmaros-intro', type: ChannelType.GuildText, moveFrom: '📄・introdução', readOnly: true },
          { name: '🔰・wmaros-changelog', type: ChannelType.GuildText, moveFrom: '🔰・changelog', readOnly: true },
          { name: '🐛・bug-report', type: ChannelType.GuildText, createIfMissing: true }
        ]
      },
      {
        targetCategoryName: '🎫・04 — SUPPORT',
        categoryPerms: [
          { id: everyoneRole.id, deny: [PermissionFlagsBits.ViewChannel] },
          ...(visitorRole ? [{ id: visitorRole.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory], deny: [PermissionFlagsBits.SendMessages] }] : [])
        ],
        channels: [
          { name: '📩・open-ticket', type: ChannelType.GuildText, createIfMissing: true, readOnly: true },
          { name: '❓・faq', type: ChannelType.GuildText, createIfMissing: true, readOnly: true }
        ]
      }
    ];

    console.log(`\n================ SIMULACAO DO PLANO (DRY-RUN) ================\n`);

    for (const group of PLAN) {
      console.log(`\n📁 CATEGORIA: ${group.targetCategoryName}`);

      let category = channels.find(c => c && c.type === ChannelType.GuildCategory && c.name.toLowerCase() === group.targetCategoryName.toLowerCase());
      if (!category) {
        console.log(`  [CRIAR CATEGORIA] "${group.targetCategoryName}"`);
      } else {
        console.log(`  [CATEGORIA EXISTENTE] "${category.name}" (ID: ${category.id})`);
      }

      for (const item of group.channels) {
        let existingChannel = null;
        if (item.moveFrom) {
          existingChannel = channels.find(c => c && c.name.toLowerCase() === item.moveFrom.toLowerCase());
        }
        if (!existingChannel) {
          existingChannel = channels.find(c => c && c.name.toLowerCase() === item.name.toLowerCase());
        }

        if (existingChannel) {
          console.log(`  - [PRESERVAR & REORGANIZAR] Canal #${existingChannel.name} (ID: ${existingChannel.id}) -> Mover para "${group.targetCategoryName}" e renomear para "${item.name}"`);
        } else if (item.createIfMissing) {
          console.log(`  - [CRIAR NOVO CANAL] #${item.name} (${item.type === ChannelType.GuildVoice ? 'VOZ' : 'TEXTO'}) sob "${group.targetCategoryName}"`);
        }
      }
    }

    console.log(`\n================ SANEAMENTO DE AUDIT (DC LOGS) ================\n`);
    const logsCategory = channels.find(c => c && c.name.includes('DC LOGS'));
    if (logsCategory) {
      const logChs = channels.filter(c => c && c.parentId === logsCategory.id);
      console.log(`Categoria de Logs Atual tem ${logChs.size} canais.`);
      logChs.forEach(c => {
        if (c.id === LOG_CHANNEL_ID) {
          console.log(`  - [MANTER INTACTO] #${c.name} (${c.id}) -> CANAL OFICIAL DO ARDCBOT`);
        } else {
          console.log(`  - [CANDIDATO A ENXUGAR] #${c.name} (${c.id}) (antigo bot de terceiro)`);
        }
      });
    }

    console.log(`\n[DRY-RUN COMPLETO] Nenhum canal foi apagado. Conteudos cruciais marcados para preservacao.`);
  } catch (err) {
    console.error(`[ERRO NO PLAN]`, err);
  } finally {
    await client.destroy();
    process.exit(0);
  }
});

client.login(process.env.DISCORD_TOKEN).catch(err => {
  console.error('[ERRO AUTH]', err.message);
  process.exit(1);
});
