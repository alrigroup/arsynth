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
const { Client, GatewayIntentBits, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

const LOG_CHANNEL_ID = '1544573268831244308';
const GUILD_ID = '1417993044350861374';

const TARGET_BOT_ROLES = [
  { id: '1456809049034064007', name: 'Loritta' },
  { id: '1456805150151807010', name: 'Dyno' },
  { id: '1495069426846924945', name: 'FlaviBot 2' },
  { id: '1495069484757549099', name: 'FlaviBot 3' },
  { id: '1500668527261253686', name: 'Jockie Music' },
  { id: '1511166167753031783', name: 'FlaviBot Premium' },
  { id: '1511166246476054570', name: 'FlaviBot Beta' },
  { id: '1539819337165049990', name: 'FlaviBot' },
  { id: '1546325352639496306', name: 'Muse' }
];

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

async function sendDiscordLog(channel, embed) {
  try {
    if (channel) {
      await channel.send({ embeds: [embed] });
    }
  } catch (err) {
    console.error(`[FALHA LOG DISCORD] ${err.message}`);
  }
}

client.once('ready', async () => {
  console.log(`[AUTH] Conectado como ${client.user.tag}`);
  let logChannel = null;

  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    logChannel = await guild.channels.fetch(LOG_CHANNEL_ID).catch(() => null);

    const startEmbed = new EmbedBuilder()
      .setTitle('🛡️ [CYBERSEC] Iniciando Remediação de Privilégios de Bots')
      .setDescription(
        `Operação de segurança iniciada pela ALRI Development.\n` +
        `**Alvo:** Remoção do privilégio \`Administrator\` de 9 bots de terceiros.\n` +
        `**Diretriz:** Zero-Trust & Princípio do Menor Privilégio.`
      )
      .setColor(0xffaa00)
      .setTimestamp();

    await sendDiscordLog(logChannel, startEmbed);

    for (const target of TARGET_BOT_ROLES) {
      try {
        const role = await guild.roles.fetch(target.id);
        if (!role) {
          console.warn(`[SKIP] Cargo ${target.name} (${target.id}) não encontrado.`);
          continue;
        }

        if (!role.permissions.has(PermissionFlagsBits.Administrator)) {
          console.log(`[INFO] Cargo ${target.name} já não possui Administrator.`);
          continue;
        }

        // Se o cargo só tinha Administrator (ex: Jockie Music, Muse), damos permissões operacionais estritas
        let newPermsBitfield;
        const currentPermsWithoutAdmin = role.permissions.remove(PermissionFlagsBits.Administrator);

        if (currentPermsWithoutAdmin.bitfield === 0n) {
          // Permissões mínimas para bots funcionarem em call e chat
          newPermsBitfield = [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.EmbedLinks,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.Connect,
            PermissionFlagsBits.Speak,
            PermissionFlagsBits.UseApplicationCommands
          ];
        } else {
          newPermsBitfield = currentPermsWithoutAdmin.bitfield;
        }

        await role.setPermissions(newPermsBitfield, 'ALRI CyberSec: revogação de Administrator e aplicação de menor privilégio');
        console.log(`[SUCESSO] Cargo ${target.name} rebaixado. Administrator revogado.`);

        const successEmbed = new EmbedBuilder()
          .setTitle(`✅ Privilégio Revogado: ${target.name}`)
          .setDescription(
            `• **Cargo:** <@&${role.id}> (\`${role.name}\`)\n` +
            `• **Ação:** Privilégio \`Administrator\` revogado com sucesso.\n` +
            `• **Motivo:** Mitigação de risco de supply chain e escalada de privilégio.`
          )
          .setColor(0x00ff88)
          .setTimestamp();

        await sendDiscordLog(logChannel, successEmbed);
      } catch (roleErr) {
        console.error(`[ERRO NO CARGO ${target.name}]`, roleErr.message);

        const errEmbed = new EmbedBuilder()
          .setTitle(`❌ Falha ao rebaixar cargo: ${target.name}`)
          .setDescription(`**Erro:** \`${roleErr.message}\``)
          .setColor(0xff0000)
          .setTimestamp();

        await sendDiscordLog(logChannel, errEmbed);
      }
    }

    const finishEmbed = new EmbedBuilder()
      .setTitle('🏁 [CYBERSEC] Operação Concluída com Sucesso')
      .setDescription('Todos os cargos gerenciados de bots de terceiros foram auditados e higienizados.')
      .setColor(0x00aaff)
      .setTimestamp();

    await sendDiscordLog(logChannel, finishEmbed);
    console.log('[CONCLUIDO] Remediação finalizada.');
  } catch (err) {
    console.error('[ERRO FATAL]', err.message);
  } finally {
    await client.destroy();
    process.exit(0);
  }
});

client.login(process.env.DISCORD_TOKEN).catch(err => {
  console.error('[ERRO LOGIN]', err.message);
  process.exit(1);
});
