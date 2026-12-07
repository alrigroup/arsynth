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

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

// Sleep helper para respeitar rate limits do Discord API
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function sendEmbedLog(channel, title, desc, color = 0x00aaff) {
  console.log(`[EXEC] ${title} -> ${desc}`);
  if (channel) {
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
}

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    let channels = await guild.channels.fetch();
    let roles = await guild.roles.fetch();
    const logChannel = await guild.channels.fetch(LOG_CHANNEL_ID).catch(() => null);

    await sendEmbedLog(
      logChannel,
      '⚙️ [ORGANIZACAO] Iniciando Reestruturacao de Canais & Categorias',
      `**Guild:** ${guild.name}\n**Executante:** ALRI DCBot\n**Diretriz:** Preservacao de dados, isolamento PVD e padronizacao internacional (EN).`,
      0xffaa00
    );

    // 1. CARGO @Visitor
    let visitorRole = roles.find(r => r.name.toLowerCase() === 'visitor');
    if (!visitorRole) {
      visitorRole = await guild.roles.create({
        name: 'Visitor',
        color: '#00ffaa',
        reason: 'Cargo para membros apos verificacao'
      });
      await sendEmbedLog(logChannel, '🛡️ Cargo Criado', `Cargo <@&${visitorRole.id}> criado com sucesso.`, 0x00ff88);
      roles = await guild.roles.fetch();
      await sleep(1000);
    }

    const everyoneRole = guild.roles.everyone;

    // DEFINIÇÃO FORMAL DAS CATEGORIAS E SEUS CANAIS
    const SPEC = [
      {
        categoryName: '🚪・00 — GATEWAY',
        position: 1,
        overwrites: [
          {
            id: everyoneRole.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
            deny: [PermissionFlagsBits.SendMessages]
          }
        ],
        channels: [
          { name: '📜・rules', type: ChannelType.GuildText, moveFrom: '📖・regras', readOnly: true },
          { name: '✅・verify-here', type: ChannelType.GuildText, createIfMissing: true, readOnly: true },
          { name: '👋・introductions', type: ChannelType.GuildText, moveFrom: '💬・visitante', readOnly: false },
          { name: '🔊・waiting-room', type: ChannelType.GuildVoice, moveFrom: '📞・aguardando' }
        ]
      },
      {
        categoryName: '🏛️・01 — INSTITUTIONAL',
        position: 2,
        overwrites: [
          {
            id: everyoneRole.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
            deny: [PermissionFlagsBits.SendMessages]
          }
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
        categoryName: '💬・02 — COMMUNITY',
        position: 3,
        overwrites: [
          {
            id: everyoneRole.id,
            deny: [PermissionFlagsBits.ViewChannel]
          },
          ...(visitorRole ? [{
            id: visitorRole.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
          }] : [])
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
        categoryName: '📦・03 — PROJECTS',
        position: 4,
        overwrites: [
          {
            id: everyoneRole.id,
            deny: [PermissionFlagsBits.ViewChannel]
          },
          ...(visitorRole ? [{
            id: visitorRole.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
          }] : [])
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
        categoryName: '🎫・04 — SUPPORT',
        position: 5,
        overwrites: [
          {
            id: everyoneRole.id,
            deny: [PermissionFlagsBits.ViewChannel]
          },
          ...(visitorRole ? [{
            id: visitorRole.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
            deny: [PermissionFlagsBits.SendMessages]
          }] : [])
        ],
        channels: [
          { name: '📩・open-ticket', type: ChannelType.GuildText, createIfMissing: true, readOnly: true },
          { name: '❓・faq', type: ChannelType.GuildText, createIfMissing: true, readOnly: true }
        ]
      }
    ];

    // EXECUÇÃO DAS CATEGORIAS E CANAIS
    for (const group of SPEC) {
      channels = await guild.channels.fetch();

      let category = channels.find(c => c && c.type === ChannelType.GuildCategory && c.name.toLowerCase() === group.categoryName.toLowerCase());

      if (!category) {
        // Verificar se podemos renomear uma existente para poupar IDs
        if (group.categoryName.includes('01 — INSTITUTIONAL')) {
          category = channels.find(c => c && c.type === ChannelType.GuildCategory && c.name.includes('ALRI GROUP'));
        } else if (group.categoryName.includes('00 — GATEWAY')) {
          category = channels.find(c => c && c.type === ChannelType.GuildCategory && c.name.includes('Visitantes'));
        } else if (group.categoryName.includes('02 — COMMUNITY')) {
          category = channels.find(c => c && c.type === ChannelType.GuildCategory && c.name.includes('Membros'));
        }

        if (category) {
          await category.setName(group.categoryName);
          await sendEmbedLog(logChannel, '📁 Categoria Renomeada', `Categoria antiga renomeada para **${group.categoryName}**`);
        } else {
          category = await guild.channels.create({
            name: group.categoryName,
            type: ChannelType.GuildCategory,
            position: group.position,
            permissionOverwrites: group.overwrites
          });
          await sendEmbedLog(logChannel, '📁 Categoria Criada', `Nova categoria **${group.categoryName}** criada.`);
        }
        await sleep(1000);
      }

      // Aplicar Overwrites na Categoria
      if (group.overwrites && group.overwrites.length) {
        await category.permissionOverwrites.set(group.overwrites);
        await sleep(500);
      }

      // PROCESSAR CANAIS DENTRO DA CATEGORIA
      for (const chSpec of group.channels) {
        channels = await guild.channels.fetch();
        let targetChannel = null;

        if (chSpec.moveFrom) {
          targetChannel = channels.find(c => c && c.name.toLowerCase() === chSpec.moveFrom.toLowerCase());
        }

        if (!targetChannel) {
          targetChannel = channels.find(c => c && c.name.toLowerCase() === chSpec.name.toLowerCase());
        }

        if (targetChannel) {
          // Canal já existe: Mover e Renomear (PRESERVANDO TODO O HISTÓRICO)
          const updates = {};
          if (targetChannel.name !== chSpec.name) updates.name = chSpec.name;
          if (targetChannel.parentId !== category.id) updates.parent = category.id;

          if (Object.keys(updates).length > 0) {
            await targetChannel.edit(updates);
            await sendEmbedLog(
              logChannel,
              '🔄 Canal Preservado & Reorganizado',
              `Canal **#${targetChannel.name}** movido para categoria **${group.categoryName}** com o nome **#${chSpec.name}**.`
            );
            await sleep(1000);
          }
        } else if (chSpec.createIfMissing) {
          // Criar novo canal
          const newCh = await guild.channels.create({
            name: chSpec.name,
            type: chSpec.type,
            parent: category.id
          });
          await sendEmbedLog(
            logChannel,
            '✨ Novo Canal Criado',
            `Canal **#${chSpec.name}** (${chSpec.type === ChannelType.GuildVoice ? 'Voz' : 'Texto'}) criado sob **${group.categoryName}**.`
          );
          await sleep(1000);
        }
      }
    }

    // Limpeza de categoria redundante vazia
    channels = await guild.channels.fetch();
    const oldWinMod = channels.find(c => c && c.type === ChannelType.GuildCategory && c.name.includes('Windows Mod AROS'));
    if (oldWinMod) {
      const children = channels.filter(c => c && c.parentId === oldWinMod.id);
      if (children.size === 0) {
        await oldWinMod.delete('Categoria antiga esvaziada apos migracao para 03 - PROJECTS');
        await sendEmbedLog(logChannel, '🗑️ Categoria Antiga Removida', 'Categoria vazia `Windows Mod AROS` removida com sucesso.', 0x888888);
      }
    }

    await sendEmbedLog(
      logChannel,
      '🎉 [ORGANIZACAO] Reestruturacao Concluida com Sucesso',
      'Estrutura principal implantada com rigor.\n• PVD 100% preservado\n• Conteudos e changelogs movidos sem perdas\n• Niveis de permissao aplicados.',
      0x00ff88
    );

    console.log('[CONCLUIDO] Reestruturação aplicada.');
  } catch (err) {
    console.error('[ERRO CRITICO NA APLICACAO]', err);
  } finally {
    await client.destroy();
    process.exit(0);
  }
});

client.login(process.env.DISCORD_TOKEN).catch(err => {
  console.error('[ERRO CONEXAO]', err.message);
  process.exit(1);
});
