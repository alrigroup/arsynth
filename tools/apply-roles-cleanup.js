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
  PermissionFlagsBits,
  EmbedBuilder
} = require('discord.js');

const GUILD_ID = '1417993044350861374';
const LOG_CHANNEL_ID = '1544573268831244308';
const IS_DRY_RUN = process.argv.includes('--dry-run');

// Cargos a apagar (IDs confirmados)
const ROLES_TO_DELETE = [
  { id: '1492707490570440794', name: '💻⚙️・AROS' },
  { id: '1492707492684107898', name: '🎮⚙️・ARFS' },
  { id: '1492707479564455956', name: '🟥・ARCSRT' },
  { id: '1492707482479624432', name: '🟦・ARCSBT' },
  { id: '1492707485377757347', name: '🟪・ARCSPT' },
  { id: '1492707497973383329', name: '🏠・AR3D' },
  { id: '1492707500775047249', name: '🕹️・ARGDEV' },
  { id: '1456786978405093616', name: '⚙️・AR AUXILIAR' },
  // Cargo GitHub Relay criado indevidamente na rodada anterior — sera substituido
  { id: '1552134235047854172', name: 'GitHub Relay' }
];

// Webhooks que referenciam AROS e devem apontar para o novo cargo
const GITHUB_WEBHOOK_CHANNELS = [
  '1544561624722047046', // #github-webhook-alrigroup
  '1546558213695213709'  // #github-webhook-alexsanderalri
];

// Canal com grant orfao de AROS a limpar
const WMAROS_WINDOWS_ID = '1466077267422871696';

const PVD_MANAGER_ID = '1456788215548608614';
const AR_PVD_ID = '1456785638773887167';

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
      '⚙️ [CARGOS] Iniciando Limpeza e Reorganizacao',
      `**Modo:** ${IS_DRY_RUN ? 'DRY-RUN' : 'LIVE'}\n**Escopo:** limpeza de cargos obsoletos + criacao de GitHub ALRI + reposicionamento PVD Manager.\n**Preservado:** divisores esteticos, Visitor, Member, PVD.`,
      0xffaa00
    );

    // 1. Criar cargo GitHub ALRI (novo, limpo)
    let ghAlri = guild.roles.cache.find((r) => r.name === 'GitHub ALRI');
    if (!ghAlri) {
      if (!IS_DRY_RUN) {
        ghAlri = await guild.roles.create({
          name: 'GitHub ALRI',
          colors: { primaryColor: '#5865F2' },
          reason: 'Cargo operacional para webhooks GitHub da ALRI'
        });
      }
      await log(logChannel, '🛡️ Cargo Criado', 'Cargo `GitHub ALRI` criado para os webhooks.');
      await sleep(900);
    } else {
      await log(logChannel, '⏭️ Cargo GitHub ALRI Ja Existe', `ID: ${ghAlri.id}`);
    }

    // 2. Trocar AROS -> GitHub ALRI nos canais de webhook
    const arosRole = guild.roles.resolve('1492707490570440794');
    const ghAlriRole = ghAlri || guild.roles.cache.find((r) => r.name === 'GitHub ALRI');

    for (const chId of GITHUB_WEBHOOK_CHANNELS) {
      const ch = await guild.channels.fetch(chId).catch(() => null);
      if (!ch) {
        await log(logChannel, '⚠️ Canal Ausente', `Webhook ${chId} nao encontrado.`, 0xffaa00);
        continue;
      }

      const currentOverwrites = ch.permissionOverwrites.cache.map((ow) => ({
        id: ow.id,
        allow: ow.allow.toArray(),
        deny: ow.deny.toArray()
      }));

      // Remove AROS se presente
      let nextOverwrites = currentOverwrites.filter((ow) => ow.id !== '1492707490570440794');

      // Adiciona GitHub ALRI se ainda nao estiver
      if (ghAlriRole && !nextOverwrites.some((ow) => ow.id === ghAlriRole.id)) {
        nextOverwrites.push({
          id: ghAlriRole.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
          deny: [PermissionFlagsBits.ManageChannels, PermissionFlagsBits.SendMessages]
        });
      }

      if (!IS_DRY_RUN) {
        await ch.permissionOverwrites.set(nextOverwrites);
      }
      await log(
        logChannel,
        '🔄 Overwrite Atualizado',
        `<#${ch.id}>: \`AROS\` removido, \`GitHub ALRI\` adicionado.`
      );
      await sleep(900);
    }

    // 3. Limpar grant orfao de AROS em #wmaros-windows
    const wmCh = await guild.channels.fetch(WMAROS_WINDOWS_ID).catch(() => null);
    if (wmCh && wmCh.permissionOverwrites.cache.has('1492707490570440794')) {
      const cleaned = wmCh.permissionOverwrites.cache
        .filter((ow) => ow.id !== '1492707490570440794')
        .map((ow) => ({ id: ow.id, allow: ow.allow.toArray(), deny: ow.deny.toArray() }));
      if (!IS_DRY_RUN) await wmCh.permissionOverwrites.set(cleaned);
      await log(logChannel, '🧹 Grant Orfao Removido', `<#${wmCh.id}>: \`AROS\` removido.`);
      await sleep(700);
    }

    // 4. Apagar cargos obsoletos
    for (const target of ROLES_TO_DELETE) {
      const role = guild.roles.resolve(target.id);
      if (!role) {
        await log(logChannel, '⏭️ Cargo Ja Ausente', `\`${target.name}\` (${target.id}) nao existe.`);
        continue;
      }
      if (role.managed) {
        await log(logChannel, '⚠️ Cargo Gerenciado por Bot', `\`${target.name}\` ignorado (managed).`, 0xffaa00);
        continue;
      }
      if (!IS_DRY_RUN) await role.delete('Limpeza ALRI: cargo obsoleto/duplicado');
      await log(logChannel, '🗑️ Cargo Apagado', `\`${target.name}\` (${target.id}) removido.`, 0x888888);
      await sleep(900);
    }

    // 5. Reposicionar PVD Manager acima de AR PVD
    const pvdMgr = guild.roles.resolve(PVD_MANAGER_ID);
    const arPvd = guild.roles.resolve(AR_PVD_ID);
    if (pvdMgr && arPvd && pvdMgr.position <= arPvd.position) {
      const newPos = arPvd.position + 1;
      if (!IS_DRY_RUN) await pvdMgr.setPosition(newPos);
      await log(
        logChannel,
        '⬆️ Cargo Reposicionado',
        `\`PVD Manager\` movido para posicao ${newPos} (acima de \`AR PVD\`).`
      );
      await sleep(900);
    } else if (pvdMgr && arPvd) {
      await log(logChannel, '⏭️ PVD Manager Ja Posicionado', `Ja esta acima de AR PVD.`);
    }

    await log(
      logChannel,
      '🎉 [CARGOS] Limpeza Concluida',
      'Cargos obsoletos removidos. `GitHub ALRI` operacional nos webhooks. `PVD Manager` reposicionado.\n\n• Divisores esteticos: MANTIDOS\n• Visitor / Member: MANTIDOS\n• PVD: INTOCADO',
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
