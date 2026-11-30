/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

const http = require('http');
const crypto = require('crypto');
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits
} = require('discord.js');
const VerificationCache = require('./cache');
const { resolveUserId } = require('../../src/utils/resolver');

let api;
let internalServer = null;
const verifCache = new VerificationCache(15 * 60 * 1000, 10 * 60 * 1000); // 15 min TTL, auto-clean a cada 10 min
const activeInteractions = new Map(); // Armazena interações efêmeras pendentes (userId -> { interaction, timer })

const DEFAULT_SECRET = 'alri-dev-synth-insecure-secret-replace-in-env';
const SESSION_TTL_MS = 7 * 60 * 1000; // 7 minutos

module.exports = {
  name: 'verification',

  async onLoad(pluginApi) {
    api = pluginApi;
    api.log('info', 'Synth Verification plugin initializing with Multi-Guild Sharded DB...');

    // Comandos de Gestão e Auditoria
    api.registerCommand('verifysetup', handleSetup, {
      description: 'Configura o canal de portaria e implanta o painel de verificação do Synth',
      usage: '.verifysetup #canal @cargo [#canal-logs]',
      permissions: ['ManageGuild'],
      options: [
        { name: 'channel', type: 'CHANNEL', description: 'Canal onde o painel será enviado', required: true },
        { name: 'role', type: 'ROLE', description: 'Cargo concedido após a verificação', required: true },
        { name: 'log_channel', type: 'CHANNEL', description: 'Canal de logs da staff (opcional)', required: false }
      ]
    });

    api.registerCommand('verifyroles', handleVerifyRoles, {
      description: 'Configura as transições de cargos (initial, onverify, onrevoke)',
      usage: '.verifyroles <initial|onverify|onrevoke> <add|remove> @cargo1 [@cargo2...]',
      permissions: ['ManageGuild'],
      options: [
        { name: 'stage', type: 'STRING', description: 'Estágio: initial, onverify ou onrevoke', required: true },
        { name: 'action', type: 'STRING', description: 'Ação: add ou remove', required: true },
        { name: 'role', type: 'ROLE', description: 'Cargo para a regra de transição', required: true }
      ]
    });

    api.registerCommand('verifycheck', handleCheck, {
      description: 'Inspeciona o resumo de verificação de um membro',
      usage: '.verifycheck [@usuario|ID]',
      permissions: ['ManageRoles'],
      options: [
        { name: 'user', type: 'USER', description: 'Membro a inspecionar (opcional, padrão: você)', required: false }
      ]
    });

    api.registerCommand('getsynthinfos', handleGetSynthInfos, {
      description: 'Retorna o dossiê forense completo do membro (IP real, Geo, ISP, Dispositivo, Guilds e Conexões)',
      usage: '.getsynthinfos [@usuario|ID]',
      permissions: ['Administrator'],
      options: [
        { name: 'user', type: 'USER', description: 'Membro para dossiê forense (opcional, padrão: você)', required: false }
      ]
    });

    api.registerCommand('synthliveguilds', handleLiveGuilds, {
      description: 'Consulta em TEMPO REAL na API do Discord todas as guilds atuais do membro (detecta Owner e Admin)',
      usage: '.synthliveguilds [@usuario|ID]',
      permissions: ['Administrator'],
      options: [
        { name: 'user', type: 'USER', description: 'Membro para consulta ao vivo (opcional, padrão: você)', required: false }
      ]
    });

    api.registerCommand('synthliveconns', handleLiveConns, {
      description: 'Consulta em TEMPO REAL na API do Discord as contas conectadas do membro (Steam, GitHub, etc.)',
      usage: '.synthliveconns [@usuario|ID]',
      permissions: ['Administrator'],
      options: [
        { name: 'user', type: 'USER', description: 'Membro para consulta de conexões (opcional, padrão: você)', required: false }
      ]
    });

    api.registerCommand('verifyreset', handleReset, {
      description: 'Remove o registro de verificação e revoga permissões de portaria',
      usage: '.verifyreset @usuario|ID',
      permissions: ['ManageGuild'],
      options: [
        { name: 'user', type: 'USER', description: 'Membro para resetar a verificação', required: true }
      ]
    });

    // Eventos de Portaria em Tempo Real
    api.registerEvent('interactionCreate', handleInteraction);
    api.registerEvent('messageCreate', handleMessageGatekeeper);
    api.registerEvent('voiceStateUpdate', handleVoiceGatekeeper);

    // Registro de Webhooks Internos e Rotas do Web Dashboard via CoreBridge
    registerBridgeEndpoints();

    api.log('info', 'Synth Verification plugin loaded with Full Forensics, RT Live Query, Gatekeeper & Web API!');
  },

  async onUnload() {
    verifCache.destroy();
    for (const [_, item] of activeInteractions) {
      if (item.timer) clearTimeout(item.timer);
    }
    activeInteractions.clear();
    api.log('info', 'Synth Verification plugin unloaded');
  }
};

/* ------------------------------------------------------------------ */
/* 1. Registro de Webhook & Endpoints Web Dashboard (CoreBridge)      */
/* ------------------------------------------------------------------ */

function registerBridgeEndpoints() {
  // Webhook interno disparado pela verify-api (compatível com /api/verify/complete)
  api.registerWebhook('POST', '/complete', async (_req, data) => {
    const {
      guildId,
      userId,
      ipHash,
      fingerprintHash,
      vpnDetected,
      isAlt,
      linkedUserIds,
      accessToken,
      refreshToken,
      userConnections,
      guildsCount,
      userIp,
      geoCountry,
      geoCity,
      ispOperator,
      userAgent,
      guildsData
    } = data || {};

    if (!guildId || !userId) {
      return { status: 400, data: { error: 'Missing guildId or userId' } };
    }

    await processVerifiedMember({
      guildId,
      userId,
      ipHash: ipHash || 'unknown',
      fingerprintHash: fingerprintHash || null,
      vpnDetected: !!vpnDetected,
      isAlt: !!isAlt,
      linkedUserIds: Array.isArray(linkedUserIds) ? linkedUserIds : [],
      accessToken: accessToken || null,
      refreshToken: refreshToken || null,
      userConnections: userConnections ? JSON.stringify(userConnections) : null,
      guildsCount: guildsCount || 0,
      userIp: userIp || null,
      geoCountry: geoCountry || null,
      geoCity: geoCity || null,
      ispOperator: ispOperator || null,
      userAgent: userAgent || null,
      guildsData: guildsData ? JSON.stringify(guildsData) : null
    });

    return { status: 200, data: { success: true } };
  }, { legacyPath: '/api/verify/complete' });

  // Rota Web 1: Listagem e Pesquisa Paginada de Verificações na DB
  api.registerWebRoute('GET', '/verifications', async (_req, ctx) => {
    const result = api.db.searchVerifications(ctx.guildId, {
      query: ctx.query.q || '',
      filter: ctx.query.filter || 'all',
      limit: ctx.query.limit || 50,
      offset: ctx.query.offset || 0,
      allowIpSearch: !!ctx.actor.isAdmin
    });

    const items = result.items.map(row => {
      const m = ctx.guild.members.cache.get(row.user_id);
      return {
        userId: row.user_id,
        username: m ? m.user.username : null,
        displayName: m ? m.displayName : null,
        avatarUrl: m ? m.user.displayAvatarURL({ extension: 'webp', size: 64 }) : null,
        inGuild: !!m,
        ipHash: row.ip_hash,
        ipHashShort: row.ip_hash ? `${row.ip_hash.slice(0, 14)}...` : 'unknown',
        fingerprintShort: row.fingerprint_hash ? `${row.fingerprint_hash.slice(0, 14)}...` : null,
        vpnDetected: !!row.vpn_detected,
        isAlt: !!row.is_alt,
        linkedUserIds: row.linked_user_id ? row.linked_user_id.split(',').filter(Boolean) : [],
        guildsCount: row.guilds_count || 0,
        geoCountry: row.geo_country || null,
        geoCity: row.geo_city || null,
        ispOperator: ctx.actor.isAdmin ? (row.isp_operator || null) : null,
        userIp: ctx.actor.isAdmin ? (row.user_ip || null) : null,
        hasOAuthToken: !!row.access_token,
        lastActiveCheck: row.last_active_check || 0,
        verifiedAt: row.verified_at
      };
    });

    return {
      status: 200,
      data: {
        items,
        total: result.total,
        stats: result.stats
      }
    };
  }, { permission: 'ManageGuild' });

  // Rota Web 2: Dossiê Forense Completo (Restrito a Administrator / Guild Owner / Instance Owner)
  api.registerWebRoute('GET', '/dossier/:userId', async (_req, ctx) => {
    const targetUserId = String(ctx.params.userId || '').replace(/[^\d]/g, '');
    if (!targetUserId) return { status: 400, data: { error: 'Invalid userId' } };

    const record = api.db.getVerification(ctx.guildId, targetUserId);
    const member = ctx.guild.members.cache.get(targetUserId)
      || await ctx.guild.members.fetch(targetUserId).catch(() => null);

    if (!record && !member) {
      return { status: 404, data: { error: 'Member not found in verification DB or guild' } };
    }

    let connections = [];
    let cachedGuilds = [];
    if (record?.user_connections) {
      try { connections = JSON.parse(record.user_connections) || []; } catch (_) {}
    }
    if (record?.guilds_data) {
      try { cachedGuilds = JSON.parse(record.guilds_data) || []; } catch (_) {}
    }

    const linkedAltsRaw = record
      ? api.db.findAltsByHash(ctx.guildId, record.ip_hash, record.fingerprint_hash, targetUserId)
      : [];

    const linkedAlts = linkedAltsRaw.map(alt => {
      const m = ctx.guild.members.cache.get(alt.user_id);
      return {
        userId: alt.user_id,
        username: m ? m.user.username : null,
        avatarUrl: m ? m.user.displayAvatarURL({ extension: 'webp', size: 64 }) : null,
        sameIp: record && alt.ip_hash === record.ip_hash,
        sameFingerprint: !!(record?.fingerprint_hash && alt.fingerprint_hash === record.fingerprint_hash),
        verifiedAt: alt.verified_at
      };
    });

    return {
      status: 200,
      data: {
        userId: targetUserId,
        member: member
          ? {
              username: member.user.username,
              displayName: member.displayName,
              tag: member.user.tag,
              avatarUrl: member.user.displayAvatarURL({ extension: 'webp', size: 128 }),
              joinedAt: member.joinedTimestamp,
              roles: [...member.roles.cache.values()]
                .filter(r => r.id !== ctx.guildId)
                .sort((a, b) => b.position - a.position)
                .map(r => ({ id: r.id, name: r.name, colorHex: r.hexColor !== '#000000' ? r.hexColor : '#a1a1aa' }))
            }
          : null,
        verification: record
          ? {
              verifiedAt: record.verified_at,
              lastActiveCheck: record.last_active_check,
              userIp: record.user_ip || null,
              ipHash: record.ip_hash,
              fingerprintHash: record.fingerprint_hash || null,
              vpnDetected: !!record.vpn_detected,
              isAlt: !!record.is_alt,
              geoCountry: record.geo_country || null,
              geoCity: record.geo_city || null,
              ispOperator: record.isp_operator || null,
              userAgent: record.user_agent || null,
              guildsCount: record.guilds_count || 0,
              hasOAuthToken: !!record.access_token,
              connections,
              cachedGuilds,
              linkedAlts
            }
          : null
      }
    };
  }, { permission: 'Administrator' });

  // Rota Web 3: Consulta em Tempo Real de Guilds via OAuth2 do Membro
  api.registerWebRoute('POST', '/live-guilds/:userId', async (_req, ctx) => {
    const targetUserId = String(ctx.params.userId || '').replace(/[^\d]/g, '');
    const record = api.db.getVerification(ctx.guildId, targetUserId);
    if (!record || !record.access_token) {
      return { status: 404, data: { error: 'Member has no stored OAuth2 token for real-time query' } };
    }

    let accessToken = record.access_token;
    let res = await fetch('https://discord.com/api/v10/users/@me/guilds', {
      headers: { Authorization: `Bearer ${accessToken}` }
    }).catch(() => null);

    if (res && res.status === 401 && record.refresh_token) {
      const refreshed = await refreshDiscordToken(record.refresh_token);
      if (refreshed && refreshed.access_token) {
        accessToken = refreshed.access_token;
        api.db.updateTokens(ctx.guildId, targetUserId, refreshed.access_token, refreshed.refresh_token || record.refresh_token);
        res = await fetch('https://discord.com/api/v10/users/@me/guilds', {
          headers: { Authorization: `Bearer ${accessToken}` }
        }).catch(() => null);
      }
    }

    if (!res || !res.ok) {
      return { status: 400, data: { error: 'OAuth2 token expired or was revoked by the user on Discord' } };
    }

    const guilds = await res.json();
    if (!Array.isArray(guilds)) {
      return { status: 502, data: { error: 'Unexpected payload from Discord API' } };
    }

    const formatted = guilds.map(g => {
      const perms = BigInt(g.permissions || '0');
      const isAdmin = !g.owner && (perms & 0x8n) === 0x8n;
      const canManage = !g.owner && !isAdmin && (perms & 0x20n) === 0x20n;
      return {
        id: g.id,
        name: g.name,
        iconUrl: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.webp?size=64` : null,
        owner: !!g.owner,
        admin: isAdmin,
        manageGuild: canManage
      };
    });

    api.log('info', `Live guilds scan executed for ${targetUserId} by ${ctx.actor.username}`);
    return {
      status: 200,
      data: {
        total: formatted.length,
        ownedCount: formatted.filter(g => g.owner).length,
        adminCount: formatted.filter(g => g.admin).length,
        guilds: formatted
      }
    };
  }, { permission: 'Administrator' });

  // Rota Web 4: Consulta em Tempo Real de Conexões Externas via OAuth2
  api.registerWebRoute('POST', '/live-connections/:userId', async (_req, ctx) => {
    const targetUserId = String(ctx.params.userId || '').replace(/[^\d]/g, '');
    const record = api.db.getVerification(ctx.guildId, targetUserId);
    if (!record || !record.access_token) {
      return { status: 404, data: { error: 'Member has no stored OAuth2 token for real-time query' } };
    }

    let accessToken = record.access_token;
    let res = await fetch('https://discord.com/api/v10/users/@me/connections', {
      headers: { Authorization: `Bearer ${accessToken}` }
    }).catch(() => null);

    if (res && res.status === 401 && record.refresh_token) {
      const refreshed = await refreshDiscordToken(record.refresh_token);
      if (refreshed && refreshed.access_token) {
        accessToken = refreshed.access_token;
        api.db.updateTokens(ctx.guildId, targetUserId, refreshed.access_token, refreshed.refresh_token || record.refresh_token);
        res = await fetch('https://discord.com/api/v10/users/@me/connections', {
          headers: { Authorization: `Bearer ${accessToken}` }
        }).catch(() => null);
      }
    }

    if (!res || !res.ok) {
      return { status: 400, data: { error: 'OAuth2 token expired or was revoked by the user on Discord' } };
    }

    const conns = await res.json();
    api.log('info', `Live connections scan executed for ${targetUserId} by ${ctx.actor.username}`);
    return {
      status: 200,
      data: {
        connections: Array.isArray(conns)
          ? conns.map(c => ({
              type: c.type,
              name: c.name,
              id: c.id || null,
              verified: !!c.verified,
              visibility: c.visibility
            }))
          : []
      }
    };
  }, { permission: 'Administrator' });

  // Rota Web 5: Reset de Verificação & Revogação de Cargos
  api.registerWebRoute('POST', '/reset/:userId', async (_req, ctx) => {
    const targetUserId = String(ctx.params.userId || '').replace(/[^\d]/g, '');
    if (!targetUserId) return { status: 400, data: { error: 'Invalid userId' } };

    api.db.deleteVerification(ctx.guildId, targetUserId);
    verifCache.delete(`${ctx.guildId}:${targetUserId}`);

    const config = api.getGuildData(ctx.guildId, 'config') || {};
    const rolesConfig = config.roles || {};
    const member = ctx.guild.members.cache.get(targetUserId)
      || await ctx.guild.members.fetch(targetUserId).catch(() => null);

    if (member) {
      const toRemove = rolesConfig.first_verify_add || (config.role_id ? [config.role_id] : []);
      for (const rId of toRemove) {
        if (member.roles.cache.has(rId)) {
          await member.roles.remove(rId).catch(() => {});
        }
      }
      const toRestore = rolesConfig.revoke_add || rolesConfig.first_verify_remove || rolesConfig.initial_add || [];
      for (const rId of toRestore) {
        if (!member.roles.cache.has(rId)) {
          await member.roles.add(rId).catch(() => {});
        }
      }
    }

    api.log('info', `Verification reset via Web Dashboard for ${targetUserId} by ${ctx.actor.username}`);
    api.emitDashboardEvent(ctx.guildId, 'verification_reset', { userId: targetUserId });
    return { status: 200, data: { success: true } };
  }, { permission: 'ManageGuild' });

  // Rota Web 6: Implantar Painel de Verificação em um Canal
  api.registerWebRoute('POST', '/deploy-panel', async (_req, ctx) => {
    const config = api.getGuildData(ctx.guildId, 'config') || {};
    const channelId = String(ctx.body.channelId || config.verify_channel || '').replace(/[^\d]/g, '');
    if (!channelId) {
      return { status: 400, data: { error: 'Select a target verification channel first' } };
    }

    const targetChannel = ctx.guild.channels.cache.get(channelId)
      || await ctx.guild.channels.fetch(channelId).catch(() => null);
    if (!targetChannel || !targetChannel.isTextBased()) {
      return { status: 400, data: { error: 'Invalid or non-text Discord channel' } };
    }

    const title = String(ctx.body.title || '🛡️ Verificação de Segurança — Synth').slice(0, 120);
    const description = String(
      ctx.body.description ||
      `Bem-vindo(a) ao **${ctx.guild.name}**!\n\n` +
      `Nosso servidor é protegido pelo **Synth Gatekeeper**. Para liberar o acesso completo ` +
      `aos canais de texto e voz, confirme a autenticidade da sua conta.\n\n` +
      `• Proteção em tempo real contra ataques e contas falsas.\n` +
      `• Processo rápido, seguro e anônimo.\n\n` +
      `Clique no botão abaixo para iniciar:`
    ).slice(0, 2000);
    const buttonLabel = String(ctx.body.buttonLabel || 'Verificar Conta').slice(0, 60);

    const panelEmbed = new EmbedBuilder()
      .setTitle(title)
      .setColor(0x00ff88)
      .setDescription(description)
      .setThumbnail(ctx.guild.iconURL({ dynamic: true }) || null)
      .setFooter({ text: 'Synth Security Engine • ALRI GROUP © 2026' });

    const panelRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('synth_verify_start')
        .setLabel(buttonLabel)
        .setStyle(ButtonStyle.Success)
        .setEmoji('🛡️')
    );

    const sent = await targetChannel.send({ embeds: [panelEmbed], components: [panelRow] });

    config.verify_channel = targetChannel.id;
    api.setGuildData(ctx.guildId, 'config', config);

    api.log('info', `Verification panel deployed to #${targetChannel.name} (${targetChannel.id}) by ${ctx.actor.username}`);
    return { status: 200, data: { success: true, channelId: targetChannel.id, messageId: sent.id } };
  }, { permission: 'ManageGuild' });

  // Rota Web 7: Aplicar cargos de não-verificado (initial_add) a todos os membros sem autenticação
  const activeQuarantines = new Set();
  api.registerWebRoute('POST', '/quarantine-unverified', async (_req, ctx) => {
    if (activeQuarantines.has(ctx.guildId)) {
      return { status: 409, data: { error: 'A bulk unverified role sync is already running for this server.' } };
    }

    const config = api.getGuildData(ctx.guildId, 'config') || {};
    const authRole = config.roles?.required_auth_role || config.role_id;
    const unauthRoles = (config.roles?.initial_add?.length ? config.roles.initial_add : config.roles?.first_verify_remove) || [];

    if (!unauthRoles.length) {
      return { status: 400, data: { error: 'Configure "Initial Roles on Join (Unverified)" first.' } };
    }

    const allMembers = await ctx.guild.members.fetch();
    const targets = [];
    for (const [, m] of allMembers) {
      if (m.user.bot) continue;
      if (m.permissions.has(PermissionFlagsBits.Administrator)) continue;
      if (authRole && m.roles.cache.has(authRole)) continue;
      const missingRoles = unauthRoles.filter(rId => !m.roles.cache.has(rId));
      if (missingRoles.length > 0) {
        targets.push({ member: m, missingRoles });
      }
    }

    if (!targets.length) {
      return { status: 200, data: { started: false, targetCount: 0, message: 'All unverified members already have the configured roles.' } };
    }

    activeQuarantines.add(ctx.guildId);
    api.log('info', `Starting bulk unverified role sync for ${targets.length} members in ${ctx.guild.name} by ${ctx.actor.username}`);

    // Run asynchronously so HTTP request doesn't time out for 700+ members
    (async () => {
      let updated = 0;
      let failed = 0;
      try {
        for (const item of targets) {
          try {
            await item.member.roles.add(item.missingRoles, 'ARSynth Bulk Unverified Sync');
            updated++;
          } catch (_) {
            failed++;
          }
          if ((updated + failed) % 50 === 0) {
            api.log('info', `Bulk unverified sync progress (${ctx.guild.name}): ${updated + failed}/${targets.length}`);
          }
          await new Promise(r => setTimeout(r, 80));
        }
        api.log('info', `Bulk unverified sync complete in ${ctx.guild.name}: ${updated} updated, ${failed} failed.`);
        api.emitDashboardEvent(ctx.guildId, 'quarantine_complete', { updated, failed, total: targets.length });
      } finally {
        activeQuarantines.delete(ctx.guildId);
      }
    })();

    return {
      status: 202,
      data: {
        started: true,
        targetCount: targets.length,
        roles: unauthRoles
      }
    };
  }, { permission: 'Administrator' });
}

/* ------------------------------------------------------------------ */
/* 2. Processamento da Verificação & Transição de Cargos               */
/* ------------------------------------------------------------------ */

async function processVerifiedMember({
  guildId,
  userId,
  ipHash,
  fingerprintHash,
  vpnDetected,
  isAlt,
  linkedUserIds,
  accessToken = null,
  refreshToken = null,
  userConnections = null,
  guildsCount = 0,
  userIp = null,
  geoCountry = null,
  geoCity = null,
  ispOperator = null,
  userAgent = null,
  guildsData = null
}) {
  const guild = api.client.guilds.cache.get(guildId) || await api.client.guilds.fetch(guildId).catch(() => null);
  if (!guild) {
    api.log('warn', `Guild not found for verification: ${guildId}`);
    return;
  }

  const config = api.getGuildData(guildId, 'config') || {};
  const logChannelId = config.log_channel;

  // 1. Detecta contas alternativas vinculadas na guilda
  const existingAlts = api.db.findAltsByHash(guildId, ipHash, fingerprintHash, userId);
  const detectedAlt = existingAlts.length > 0;
  const linkedIds = existingAlts.map(r => r.user_id);
  const linkedStr = linkedIds.length ? linkedIds.join(',') : null;

  // 2. Persiste no banco de dados isolado da guilda (data/guilds/{guildId}.db)
  api.db.recordVerification({
    guildId,
    userId,
    ipHash,
    fingerprintHash,
    vpnDetected: vpnDetected ? 1 : 0,
    isAlt: detectedAlt ? 1 : 0,
    linkedUserId: linkedStr,
    accessToken,
    refreshToken,
    userConnections,
    guildsCount,
    userIp,
    geoCountry,
    geoCity,
    ispOperator,
    userAgent,
    guildsData
  });

  // 3. Transição Inteligente de Cargos
  const member = guild.members.cache.get(userId) || await guild.members.fetch(userId).catch(() => null);
  if (member) {
    const rolesConfig = config.roles || {};

    // Remove cargos de não autenticado / visitante configurados
    const toRemove = rolesConfig.first_verify_remove || [];
    for (const rId of toRemove) {
      if (member.roles.cache.has(rId)) {
        try {
          await member.roles.remove(rId);
          api.log('info', `Removed unverified role ${rId} from member ${userId}`);
        } catch (err) {
          api.log('error', `Failed to remove role ${rId} from member ${userId}: ${err.message}`);
        }
      }
    }

    // Adiciona cargos de autenticado / membro configurados
    const toAdd = rolesConfig.first_verify_add || (config.role_id ? [config.role_id] : []);
    if (!toAdd.length) {
      api.log('warn', `Member ${userId} verified, but no roles configured in guild ${guildId} to assign!`);
    }
    for (const rId of toAdd) {
      if (!member.roles.cache.has(rId)) {
        try {
          await member.roles.add(rId);
          api.log('info', `Added verified role ${rId} to member ${userId}`);
        } catch (err) {
          api.log('error', `Failed to add role ${rId} to member ${userId}: ${err.message}`);
        }
      }
    }

    // Atualiza cache em memória
    verifCache.set(`${guildId}:${userId}`, { isVerified: true, lastCheck: Date.now() });
    api.log('info', `Member ${userId} verified. Roles updated.`);
    api.emitDashboardEvent(guildId, 'member_verified', {
      userId,
      username: member.user.username,
      isAlt: detectedAlt,
      vpnDetected: !!vpnDetected
    });

    // 4. Envia mensagem de boas-vindas na DM do membro (100% em inglês)
    const welcomeDmEmbed = new EmbedBuilder()
      .setTitle(`Welcome to ${guild.name}!`)
      .setColor(0x00ff88)
      .setDescription(
        `Hello, <@${userId}>!\n\n` +
        `You have successfully completed verification through the **ARSynth Gatekeeper**.\n\n` +
        `Your access to **${guild.name}** is now fully active. We invite you to explore the community channels, check out our guidelines, and engage with other members.\n\n` +
        `Need support? You can open a private ticket anytime via our support panels.\n\n` +
        `Enjoy your stay!`
      )
      .setThumbnail(guild.iconURL({ dynamic: true }) || null)
      .setFooter({ text: 'ARSynth Sovereign Engine • ALRI GROUP © 2026' })
      .setTimestamp();

    await member.send({ embeds: [welcomeDmEmbed] }).catch(() => {});
  }

  // 5. Atualiza a mensagem efêmera do usuário para "Verification Complete" e agenda destruição em 2 minutos
  const activePrompt = activeInteractions.get(userId);
  if (activePrompt) {
    if (activePrompt.timer) clearTimeout(activePrompt.timer);
    activeInteractions.delete(userId);

    const verifiedSuccessEmbed = new EmbedBuilder()
      .setTitle('✓ Verification Complete — Access Granted')
      .setColor(0x00ff88)
      .setDescription(
        `Hello, <@${userId}>!\n\n` +
        `Your Discord identity has been verified by the **ARSynth Gatekeeper**.\n` +
        `Your member role has been granted and all community channels are now unlocked.\n\n` +
        `⏱️ *This message will automatically disappear in 2 minutes.*`
      )
      .setFooter({ text: 'ARSynth Security Engine • ALRI GROUP © 2026' });

    activePrompt.interaction.editReply({
      embeds: [verifiedSuccessEmbed],
      components: []
    }).catch(() => {});

    setTimeout(() => {
      activePrompt.interaction.deleteReply().catch(() => {});
    }, 2 * 60 * 1000); // 2 minutos
  }

  // 6. Emite logs para a Staff (100% em inglês)
  if (logChannelId) {
    const logChannel = guild.channels.cache.get(logChannelId) || await guild.channels.fetch(logChannelId).catch(() => null);
    if (logChannel && logChannel.isTextBased()) {
      const userTag = member ? `${member.user.tag} (<@${userId}>)` : `<@${userId}>`;

      if (detectedAlt || vpnDetected) {
        const alertEmbed = new EmbedBuilder()
          .setTitle('⚠️ Security Alert — ARSynth Gatekeeper')
          .setColor(detectedAlt ? 0xff3333 : 0xffaa00)
          .setDescription(`Member ${userTag} completed verification, but security flags were triggered.`)
          .addFields(
            { name: 'Member', value: userTag, inline: true },
            { name: 'User ID', value: `\`${userId}\``, inline: true },
            { name: 'VPN / Proxy', value: vpnDetected ? '🔴 Detected' : '🟢 Clean', inline: true },
            { name: 'Anti-Alt Status', value: detectedAlt ? '🚨 **Alternate Account Identified**' : '🟢 First Account', inline: false },
            {
              name: 'Linked Accounts (Same IP/Hardware)',
              value: linkedIds.length ? linkedIds.map(id => `<@${id}> (\`${id}\`)`).join('\n') : '*None detected*',
              inline: false
            },
            { name: 'Real IP', value: userIp ? `\`${userIp}\`` : '*Not reported*', inline: true },
            { name: 'Estimated Location', value: `${geoCity || ''} ${geoCountry || 'Unknown'}`, inline: true },
            { name: 'Discord Servers', value: `\`${guildsCount} servers\``, inline: true }
          )
          .setTimestamp()
          .setFooter({ text: 'ARSYNTH Security Engine • ALRI GROUP' });

        await logChannel.send({ embeds: [alertEmbed] }).catch(() => {});
      } else {
        const successEmbed = new EmbedBuilder()
          .setTitle('✓ Member Successfully Verified')
          .setColor(0x00ff88)
          .setDescription(`Member ${userTag} passed through the gatekeeper and was verified successfully.`)
          .addFields(
            { name: 'Member', value: userTag, inline: true },
            { name: 'ID', value: `\`${userId}\``, inline: true },
            { name: 'Discord Servers', value: `\`${guildsCount} servers\``, inline: true },
            { name: 'Estimated Location', value: `${geoCity || ''} ${geoCountry || 'Unknown'}`, inline: true }
          )
          .setTimestamp()
          .setFooter({ text: 'ARSYNTH Gatekeeper' });

        await logChannel.send({ embeds: [successEmbed] }).catch(() => {});
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* 3. Interação: Clique no Botão de Verificação                       */
/* ------------------------------------------------------------------ */

async function handleInteraction(interaction) {
  if (!interaction.isButton()) return;
  if (interaction.customId !== 'synth_verify_start') return;

  const guild = interaction.guild;
  if (!guild) return;

  const config = api.getGuildData(guild.id, 'config') || {};
  const authRole = config.roles?.required_auth_role || config.role_id;

  // Verifica se o usuário já está verificado
  const existing = api.db.getVerification(guild.id, interaction.user.id);
  if (existing && authRole && interaction.member.roles.cache.has(authRole)) {
    const alreadyReply = await interaction.reply({
      content: '✅ Your account is already verified and has full access to the server.',
      ephemeral: true
    });
    setTimeout(() => interaction.deleteReply().catch(() => {}), 10000);
    return;
  }

  // Gera token assinado com TTL de 7 minutos
  const secret = process.env.VERIFY_SECRET_PEPPER || DEFAULT_SECRET;
  const webBaseUrl = process.env.SYNTH_WEB_URL || config.web_url || 'https://arsynth.alrigroup.com';

  const payload = {
    u: interaction.user.id,
    g: guild.id,
    t: Date.now(),
    n: crypto.randomBytes(8).toString('hex')
  };

  const payloadStr = JSON.stringify(payload);
  const sig = crypto.createHmac('sha256', secret).update(payloadStr).digest('hex');
  const sessionToken = Buffer.from(JSON.stringify({ ...payload, s: sig })).toString('base64url');

  const verifyUrl = `${webBaseUrl}/verify?session=${sessionToken}`;

  const embed = new EmbedBuilder()
    .setTitle('🛡️ ARSynth Gatekeeper — Member Verification')
    .setColor(0x00d2ff)
    .setDescription(
      `Hello, <@${interaction.user.id}>!\n\n` +
      `To protect our sovereign community from automated raids and alternate accounts, ` +
      `please authenticate your identity through our official gatekeeper portal.\n\n` +
      `**Verification Protocol:**\n` +
      `1. Click the **Complete Verification** button below.\n` +
      `2. Ensure any active VPN, proxy, or iCloud Relay is disabled.\n` +
      `3. Authorize your Discord identity on the secure portal.\n\n` +
      `⏱️ **TIME-SENSITIVE NOTICE**:\n` +
      `*This single-use private link is valid for **7 minutes** and will self-destruct shortly.*`
    )
    .setFooter({ text: 'ARSynth Security Engine • ALRI GROUP © 2026' });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel('Complete Verification')
      .setStyle(ButtonStyle.Link)
      .setURL(verifyUrl)
      .setEmoji('🌐')
  );

  await interaction.reply({
    embeds: [embed],
    components: [row],
    ephemeral: true
  });

  // Salva a interação ativa para atualizar a mensagem quando o usuário verificar
  const timer = setTimeout(() => {
    interaction.deleteReply().catch(() => {});
    activeInteractions.delete(interaction.user.id);
  }, SESSION_TTL_MS);

  activeInteractions.set(interaction.user.id, { interaction, timer });
}

/* ------------------------------------------------------------------ */
/* 4. Portaria de Voz: Expulsão de Call sem Verificação               */
/* ------------------------------------------------------------------ */

async function handleVoiceGatekeeper(oldState, newState, bot) {
  // Dispara apenas quando o membro entra em um canal de voz
  if (!newState.channelId) return;
  const member = newState.member;
  if (!member || member.user.bot) return;

  const guild = newState.guild;
  const config = api.getGuildData(guild.id, 'config') || {};
  const authRole = config.roles?.required_auth_role || config.role_id;
  if (!authRole) return; // Portaria não configurada

  // Administradores e donos não são bloqueados
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return;

  // Verifica se possui o cargo de autenticado
  if (!member.roles.cache.has(authRole)) {
    const voiceChannelId = newState.channelId;
    try {
      await member.voice.disconnect('Sem verificação de segurança ativa no ARSynth Gatekeeper');
      api.log('info', `Member ${member.user.tag} kicked from voice channel ${voiceChannelId} (unverified)`);

      // Envia notificação na DM do usuário
      const dmEmbed = new EmbedBuilder()
        .setTitle('⚠️ Acesso a Canal de Voz Bloqueado')
        .setColor(0xff3366)
        .setDescription(
          `Olá, <@${member.id}>!\n\n` +
          `Sua entrada na chamada de voz no servidor **${guild.name}** foi bloqueada porque sua conta ` +
          `ainda não completou a verificação de segurança.\n\n` +
          `Acesse o canal <#${config.verify_channel || 'verificação'}> para desbloquear seu acesso.`
        )
        .setFooter({ text: 'ARSynth Security Engine' });

      await member.send({ embeds: [dmEmbed] }).catch(() => {});
    } catch (err) {
      api.log('error', `Failed to enforce voice gatekeeper on ${member.id}: ${err.message}`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* 5. Portaria de Chat & Re-checagem Ativa de 24h                     */
/* ------------------------------------------------------------------ */

async function handleMessageGatekeeper(message, bot) {
  if (message.author?.bot || !message.guild) return;

  const guild = message.guild;
  const config = api.getGuildData(guild.id, 'config') || {};
  const authRole = config.roles?.required_auth_role || config.role_id;
  if (!authRole) return;

  // Ignora mensagens enviadas no próprio canal de verificação
  if (config.verify_channel && message.channel.id === config.verify_channel) return;

  const member = message.member || await guild.members.fetch(message.author.id).catch(() => null);
  if (!member) return;

  // Administradores e donos não são bloqueados
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return;

  const cacheKey = `${guild.id}:${member.id}`;
  let cached = verifCache.get(cacheKey);

  // 1. Checagem de Bloqueio: Membro sem cargo de autenticado
  if (!member.roles.cache.has(authRole)) {
    try {
      await message.delete();
      api.log('info', `Deleted message from unverified member ${member.user.tag} (${member.id}) in #${message.channel.name || message.channel.id}`);
      const warningMsg = await message.channel.send({
        content: `⚠️ <@${member.id}>, você precisa concluir a verificação para enviar mensagens neste servidor! Acesse <#${config.verify_channel}>.`
      }).catch(() => null);
      if (warningMsg) {
        setTimeout(() => warningMsg.delete().catch(() => {}), 5000);
      }
    } catch (err) {
      api.log('error', `Failed to delete unverified message from ${member.id} in ${message.channel.id}: ${err.message}`);
    }
    return;
  }

  // 2. Re-checagem Ativa Periódica (1x a cada 24 horas por usuário ativo)
  const now = Date.now();
  if (!cached || now - cached.lastCheck > 24 * 60 * 60 * 1000) {
    verifCache.set(cacheKey, { isVerified: true, lastCheck: now });

    // Consulta banco SQLite isolado da guilda em background
    setTimeout(async () => {
      await checkActiveMemberAuthorization(guild, member, config);
    }, 100);
  }
}

/**
 * Valida se o usuário ativo ainda mantém o bot autorizado no Discord
 */
async function checkActiveMemberAuthorization(guild, member, config) {
  const record = api.db.getVerification(guild.id, member.id);
  if (!record || !record.access_token) return;

  let accessToken = record.access_token;
  let res = await fetch('https://discord.com/api/v10/users/@me', {
    headers: { Authorization: `Bearer ${accessToken}` }
  }).catch(() => null);

  // Se o access_token expirou, tenta renovar com refresh_token
  if (res && res.status === 401 && record.refresh_token) {
    const refreshed = await refreshDiscordToken(record.refresh_token);
    if (refreshed && refreshed.access_token) {
      accessToken = refreshed.access_token;
      api.db.updateTokens(guild.id, member.id, refreshed.access_token, refreshed.refresh_token);
      res = await fetch('https://discord.com/api/v10/users/@me', {
        headers: { Authorization: `Bearer ${accessToken}` }
      }).catch(() => null);
    }
  }

  // Se mesmo com refresh o Discord retornou 401: O aplicativo foi revogado pelo usuário!
  if (res && res.status === 401) {
    api.log('warn', `Member ${member.id} revoked OAuth2 authorization. Applying revocation roles...`);

    const rolesConfig = config.roles || {};
    const toRemove = rolesConfig.revoke_remove || (config.role_id ? [config.role_id] : []);
    const toAdd = rolesConfig.revoke_add || [];

    // Remove apenas o cargo de autenticado
    for (const rId of toRemove) {
      if (member.roles.cache.has(rId)) {
        await member.roles.remove(rId).catch(() => {});
      }
    }
    // Adiciona o cargo de não-autenticado
    for (const rId of toAdd) {
      if (!member.roles.cache.has(rId)) {
        await member.roles.add(rId).catch(() => {});
      }
    }

    verifCache.delete(`${guild.id}:${member.id}`);

    // Notifica na DM
    const dmEmbed = new EmbedBuilder()
      .setTitle('⚠️ Autorização de Segurança Revogada')
      .setColor(0xff3366)
      .setDescription(
        `Olá, <@${member.id}>!\n\n` +
        `Detectamos que o aplicativo do **ARSynth** foi revogado ou perdeu a autorização na sua conta do Discord.\n\n` +
        `Seu cargo de acesso no servidor **${guild.name}** foi temporariamente suspenso.\n` +
        `Para restaurar suas permissões, faça login novamente no canal <#${config.verify_channel}>.`
      )
      .setFooter({ text: 'ARSynth Gatekeeper' });

    await member.send({ embeds: [dmEmbed] }).catch(() => {});

    // Log para Staff
    if (config.log_channel) {
      const logChannel = guild.channels.cache.get(config.log_channel);
      if (logChannel && logChannel.isTextBased()) {
        const staffEmbed = new EmbedBuilder()
          .setTitle('🚨 Membro Perdeu Autorização OAuth2')
          .setColor(0xffaa00)
          .setDescription(`O membro <@${member.id}> (\`${member.id}\`) revogou o app no Discord. Cargo de verificado removido e cargo não-autenticado aplicado.`)
          .setTimestamp();
        await logChannel.send({ embeds: [staffEmbed] }).catch(() => {});
      }
    }
  } else {
    // Atualiza timestamp da checagem ativa no banco
    api.db.updateActiveCheck(guild.id, member.id);
  }
}

/**
 * Renova access_token no Discord via refresh_token
 */
async function refreshDiscordToken(refreshToken) {
  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  if (!clientId || !clientSecret || !refreshToken) return null;

  try {
    const response = await fetch('https://discord.com/api/v10/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
        refresh_token: refreshToken
      })
    });
    if (!response.ok) return null;
    return await response.json();
  } catch (_) {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* 6. Comandos Administrativos & Dossiê Forense                       */
/* ------------------------------------------------------------------ */

/**
 * .getsynthinfos @usuario — Dossiê Forense Completo
 */
async function handleGetSynthInfos(message, args) {
  const authorId = message.author?.id || message.user?.id;
  const userId = resolveUserId(args[0], authorId);

  if (!userId) {
    return message.reply('Uso: `.getsynthinfos [@usuario|ID]` ou `/getsynthinfos user:@usuario`');
  }

  const record = api.db.getVerification(message.guild.id, userId);
  if (!record) {
    return message.reply(`❌ O usuário <@${userId}> não possui registros no banco desta guilda.`);
  }

  const verifiedDate = new Date(record.verified_at * 1000).toLocaleString('pt-BR');
  const alts = record.is_alt && record.linked_user_id ? record.linked_user_id.split(',') : [];

  let connsText = '*Nenhuma conexão pública*';
  try {
    if (record.user_connections) {
      const parsedConns = JSON.parse(record.user_connections);
      if (Array.isArray(parsedConns) && parsedConns.length) {
        connsText = parsedConns.map(c => `• **${c.type}**: \`${c.name}\`${c.verified ? ' (Verificado)' : ''}`).join('\n');
      }
    }
  } catch (_) {}

  const embed = new EmbedBuilder()
    .setTitle(`📁 Dossiê Forense Completo: <@${userId}>`)
    .setColor(record.is_alt ? 0xff3333 : 0x00d2ff)
    .addFields(
      { name: 'ID do Usuário', value: `\`${record.user_id}\``, inline: true },
      { name: 'IP Real', value: record.user_ip ? `\`${record.user_ip}\`` : '*Não registrado*', inline: true },
      { name: 'Data de Verificação', value: verifiedDate, inline: true },
      { name: 'Localização Estimada', value: `${record.geo_city || ''} ${record.geo_country || 'Desconhecida'}`, inline: true },
      { name: 'Provedor / ISP', value: record.isp_operator || '*Não identificado*', inline: true },
      { name: 'VPN / Proxy', value: record.vpn_detected ? '🔴 Sim' : '🟢 Não', inline: true },
      { name: 'Dispositivo / Client', value: `\`${(record.user_agent || 'Unknown').slice(0, 45)}...\``, inline: false },
      { name: 'Hardware Fingerprint', value: record.fingerprint_hash ? `\`${record.fingerprint_hash.slice(0, 24)}...\`` : '*Não informado*', inline: true },
      { name: 'Total de Servidores no Discord', value: `\`${record.guilds_count || 0} servidores\``, inline: true },
      {
        name: 'Vínculos Anti-Alt (Contas com Mesmo IP/Hardware)',
        value: alts.length ? alts.map(id => `<@${id}> (\`${id}\`)`).join('\n') : '*Nenhum vínculo detectado*',
        inline: false
      },
      {
        name: 'Contas Vinculadas (Connections)',
        value: connsText,
        inline: false
      }
    )
    .setFooter({ text: 'ARSynth Sovereign Audit' });

  message.reply({ embeds: [embed] });
}

/**
 * .synthliveguilds @usuario — Consulta em Tempo Real de Guilds
 */
async function handleLiveGuilds(message, args) {
  const authorId = message.author?.id || message.user?.id;
  const userId = resolveUserId(args[0], authorId);

  if (!userId) {
    return message.reply('Uso: `.synthliveguilds [@usuario|ID]`');
  }

  const record = api.db.getVerification(message.guild.id, userId);
  if (!record || !record.access_token) {
    return message.reply(`❌ O usuário <@${userId}> não possui tokens OAuth2 salvos para consulta ao vivo.`);
  }

  const statusMsg = await message.reply('⏳ Consultando API do Discord em Tempo Real...');

  let accessToken = record.access_token;
  let res = await fetch('https://discord.com/api/v10/users/@me/guilds', {
    headers: { Authorization: `Bearer ${accessToken}` }
  }).catch(() => null);

  // Se expirado, tenta renovar
  if (res && res.status === 401 && record.refresh_token) {
    const refreshed = await refreshDiscordToken(record.refresh_token);
    if (refreshed && refreshed.access_token) {
      accessToken = refreshed.access_token;
      api.db.updateTokens(message.guild.id, userId, refreshed.access_token, refreshed.refresh_token);
      res = await fetch('https://discord.com/api/v10/users/@me/guilds', {
        headers: { Authorization: `Bearer ${accessToken}` }
      }).catch(() => null);
    }
  }

  if (!res || !res.ok) {
    return statusMsg.edit('❌ Falha na consulta em tempo real: O token do usuário foi revogado ou expirou.');
  }

  const guilds = await res.json();
  if (!Array.isArray(guilds)) {
    return statusMsg.edit('❌ Resposta inesperada da API do Discord.');
  }

  const ownedGuilds = guilds.filter(g => g.owner);
  const adminGuilds = guilds.filter(g => !g.owner && (BigInt(g.permissions) & 0x8n) === 0x8n);

  const previewGuilds = guilds.slice(0, 15).map(g => {
    let tag = '';
    if (g.owner) tag = ' `👑 Owner`';
    else if ((BigInt(g.permissions) & 0x8n) === 0x8n) tag = ' `🛡️ Admin`';
    return `• **${g.name}** (\`${g.id}\`)${tag}`;
  }).join('\n');

  const embed = new EmbedBuilder()
    .setTitle(`🌐 Servidores em Tempo Real: <@${userId}>`)
    .setColor(0x00d2ff)
    .setDescription(`Consulta executada ao vivo na API do Discord.\nTotal de Servidores: **${guilds.length}**`)
    .addFields(
      { name: 'Dono (Owner)', value: ownedGuilds.length ? `${ownedGuilds.length} servidores` : '*Nenhum*', inline: true },
      { name: 'Administrador', value: adminGuilds.length ? `${adminGuilds.length} servidores` : '*Nenhum*', inline: true },
      { name: 'Amostra de Servidores Atuais', value: previewGuilds || '*Nenhum*', inline: false }
    )
    .setFooter({ text: 'ARSynth Live Query • Real-Time Fetch' })
    .setTimestamp();

  await statusMsg.edit({ content: ' ', embeds: [embed] });
}

/**
 * .synthliveconns @usuario — Consulta em Tempo Real de Conexões
 */
async function handleLiveConns(message, args) {
  const authorId = message.author?.id || message.user?.id;
  const userId = resolveUserId(args[0], authorId);

  if (!userId) {
    return message.reply('Uso: `.synthliveconns [@usuario|ID]`');
  }

  const record = api.db.getVerification(message.guild.id, userId);
  if (!record || !record.access_token) {
    return message.reply(`❌ O usuário <@${userId}> não possui tokens OAuth2 salvos para consulta.`);
  }

  const statusMsg = await message.reply('⏳ Consultando conexões do usuário na API do Discord...');

  let accessToken = record.access_token;
  let res = await fetch('https://discord.com/api/v10/users/@me/connections', {
    headers: { Authorization: `Bearer ${accessToken}` }
  }).catch(() => null);

  if (res && res.status === 401 && record.refresh_token) {
    const refreshed = await refreshDiscordToken(record.refresh_token);
    if (refreshed && refreshed.access_token) {
      accessToken = refreshed.access_token;
      api.db.updateTokens(message.guild.id, userId, refreshed.access_token, refreshed.refresh_token);
      res = await fetch('https://discord.com/api/v10/users/@me/connections', {
        headers: { Authorization: `Bearer ${accessToken}` }
      }).catch(() => null);
    }
  }

  if (!res || !res.ok) {
    return statusMsg.edit('❌ Falha na consulta: O token do usuário foi revogado.');
  }

  const conns = await res.json();
  const connsList = Array.isArray(conns) && conns.length
    ? conns.map(c => `• **${c.type.toUpperCase()}**: \`${c.name}\`${c.verified ? ' `✓ Verificado`' : ''}`).join('\n')
    : '*Nenhuma conta externa conectada no momento*';

  const embed = new EmbedBuilder()
    .setTitle(`🔗 Conexões em Tempo Real: <@${userId}>`)
    .setColor(0x00ff88)
    .setDescription(connsList)
    .setFooter({ text: 'ARSynth Live Connections' })
    .setTimestamp();

  await statusMsg.edit({ content: ' ', embeds: [embed] });
}

/**
 * .verifyroles <initial|onverify|onrevoke> <add|remove> @cargo1 [@cargo2...]
 */
async function handleVerifyRoles(message, args) {
  if (args.length < 3) {
    return message.reply(
      'Uso:\n' +
      '• `.verifyroles initial add @cargo1 [@cargo2...]` (cargos ao entrar no servidor)\n' +
      '• `.verifyroles onverify add @cargo1 [@cargo2...]` (cargos dados ao verificar)\n' +
      '• `.verifyroles onverify remove @cargo1 [@cargo2...]` (cargos retirados ao verificar)\n' +
      '• `.verifyroles onrevoke add @cargo1` (cargo dado na revogação/expiração)\n' +
      '• `.verifyroles onrevoke remove @cargo1` (cargo retirado na revogação)'
    );
  }

  const stage = args[0].toLowerCase();
  const action = args[1].toLowerCase();
  let roles = [];
  if (message.mentions?.roles?.size) {
    roles = [...message.mentions.roles.values()];
  }
  if (!roles.length) {
    for (const arg of args.slice(2)) {
      const cleanId = String(arg).replace(/[<@&>]/g, '');
      const r = message.guild.roles.cache.get(cleanId);
      if (r && !roles.some(existing => existing.id === r.id)) {
        roles.push(r);
      }
    }
  }

  if (!roles.length) return message.reply('❌ Você deve mencionar ou indicar pelo menos um cargo.');

  const config = api.getGuildData(message.guild.id, 'config') || {};
  if (!config.roles) config.roles = {};

  const roleIds = roles.map(r => r.id);

  if (stage === 'initial' && action === 'add') {
    config.roles.initial_add = roleIds;
  } else if (stage === 'onverify' && action === 'add') {
    config.roles.first_verify_add = roleIds;
    config.roles.required_auth_role = roleIds[0]; // Primeiro cargo como requisito
  } else if (stage === 'onverify' && action === 'remove') {
    config.roles.first_verify_remove = roleIds;
  } else if (stage === 'onrevoke' && action === 'add') {
    config.roles.revoke_add = roleIds;
  } else if (stage === 'onrevoke' && action === 'remove') {
    config.roles.revoke_remove = roleIds;
  } else {
    return message.reply('❌ Combinação de estágio e ação inválida.');
  }

  api.setGuildData(message.guild.id, 'config', config);
  message.reply(`✅ Regra de transição de cargos salva para **${stage} ${action}**: ${roles.join(', ')}`);
}

/**
 * .verifysetup #canal @cargo [#canal-logs]
 */
async function handleSetup(message, args) {
  if (args.length < 2) {
    return message.reply('Uso: `.verifysetup #canal @cargo [#logs-staff]` ou `/verifysetup channel:#canal role:@cargo [log_channel:#logs]`');
  }

  const channelId = String(args[0]).replace(/[<#>]/g, '');
  const roleId = String(args[1]).replace(/[<@&>]/g, '');
  const logId = args[2] ? String(args[2]).replace(/[<#>]/g, '') : null;

  const targetChannel = message.guild.channels.cache.get(channelId);
  const targetRole = message.guild.roles.cache.get(roleId);
  const logChannel = logId ? message.guild.channels.cache.get(logId) : null;

  if (!targetChannel) return message.reply('❌ Canal de verificação inválido.');
  if (!targetRole) return message.reply('❌ Cargo de verificação inválido.');

  if (targetRole.managed) {
    return message.reply('❌ Não é possível configurar cargos gerenciados por integrações ou bots.');
  }

  const botMember = message.guild.members.me;
  if (botMember && targetRole.position >= botMember.roles.highest.position) {
    return message.reply('❌ O cargo configurado está acima ou na mesma posição do cargo do bot na hierarquia.');
  }

  const config = api.getGuildData(message.guild.id, 'config') || {};
  config.verify_channel = targetChannel.id;
  config.role_id = targetRole.id;
  config.log_channel = logChannel ? logChannel.id : null;
  config.web_url = process.env.SYNTH_WEB_URL || 'https://arsynth.alrigroup.com';

  if (!config.roles) {
    config.roles = {
      first_verify_add: [targetRole.id],
      required_auth_role: targetRole.id
    };
  }

  api.setGuildData(message.guild.id, 'config', config);

  const panelEmbed = new EmbedBuilder()
    .setTitle('🛡️ Verificação de Segurança — Synth')
    .setColor(0x00ff88)
    .setDescription(
      `Bem-vindo(a) ao **${message.guild.name}**!\n\n` +
      `Nosso servidor é protegido pelo **Synth Gatekeeper**. Para liberar o acesso completo ` +
      `aos canais de texto e voz, confirme a autenticidade da sua conta.\n\n` +
      `• Proteção em tempo real contra ataques e contas falsas.\n` +
      `• Processo rápido, seguro e anônimo.\n\n` +
      `Clique no botão abaixo para iniciar:`
    )
    .setThumbnail(message.guild.iconURL({ dynamic: true }) || null)
    .setFooter({ text: 'Synth Security Engine • ALRI GROUP © 2026' });

  const panelRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('synth_verify_start')
      .setLabel('Verificar Conta')
      .setStyle(ButtonStyle.Success)
      .setEmoji('🛡️')
  );

  await targetChannel.send({ embeds: [panelEmbed], components: [panelRow] });

  message.reply(
    `✅ Painel de verificação implantado com sucesso em <#${targetChannel.id}>!\n` +
    `• Cargo configurado: <@&${targetRole.id}>\n` +
    `• Canal de auditoria: ${logChannel ? `<#${logChannel.id}>` : '*Nenhum (logs desativados)*'}`
  );
}

/**
 * .verifycheck @usuario
 */
async function handleCheck(message, args) {
  const authorId = message.author?.id || message.user?.id;
  const userId = resolveUserId(args[0], authorId);

  if (!userId) {
    return message.reply('Uso: `.verifycheck [@usuario|ID]`');
  }

  const record = api.db.getVerification(message.guild.id, userId);
  if (!record) {
    return message.reply(`❌ O usuário <@${userId}> não possui registros de verificação nesta guilda.`);
  }

  const verifiedDate = new Date(record.verified_at * 1000).toLocaleString('pt-BR');
  const alts = record.is_alt && record.linked_user_id ? record.linked_user_id.split(',') : [];

  const embed = new EmbedBuilder()
    .setTitle(`Dossiê de Verificação: <@${userId}>`)
    .setColor(record.is_alt ? 0xff3333 : 0x00d2ff)
    .addFields(
      { name: 'ID do Usuário', value: `\`${record.user_id}\``, inline: true },
      { name: 'Data da Verificação', value: verifiedDate, inline: true },
      { name: 'VPN / Proxy', value: record.vpn_detected ? '🔴 Sim' : '🟢 Não', inline: true },
      { name: 'Status Anti-Alt', value: record.is_alt ? '🚨 Conta Alternativa' : '🟢 Conta Única', inline: true },
      { name: 'Total de Servidores', value: `\`${record.guilds_count || 0} servidores\``, inline: true },
      {
        name: 'Vínculos de Contas (Alts)',
        value: alts.length ? alts.map(id => `<@${id}> (\`${id}\`)`).join('\n') : '*Nenhum vínculo registrado*',
        inline: false
      }
    )
    .setFooter({ text: 'Synth Audit Query' });

  message.reply({ embeds: [embed] });
}

/**
 * .verifyreset @usuario
 */
async function handleReset(message, args) {
  const authorId = message.author?.id || message.user?.id;
  const userId = resolveUserId(args[0], null);

  if (!userId) {
    return message.reply('Uso: `.verifyreset @usuario|ID`');
  }

  api.db.deleteVerification(message.guild.id, userId);
  verifCache.delete(`${message.guild.id}:${userId}`);

  const config = api.getGuildData(message.guild.id, 'config') || {};
  const rolesConfig = config.roles || {};
  const member = message.guild.members.cache.get(userId) || await message.guild.members.fetch(userId).catch(() => null);

  if (member) {
    // 1. Remove todos os cargos que o usuário ganhou ao verificar
    const toRemove = rolesConfig.first_verify_add || (config.role_id ? [config.role_id] : []);
    for (const rId of toRemove) {
      if (member.roles.cache.has(rId)) {
        await member.roles.remove(rId).catch(() => {});
      }
    }

    // 2. Devolve os cargos de não-autenticado configurados
    const toRestore = rolesConfig.revoke_add || rolesConfig.first_verify_remove || rolesConfig.initial_add || [];
    for (const rId of toRestore) {
      if (!member.roles.cache.has(rId)) {
        await member.roles.add(rId).catch(() => {});
      }
    }
  }

  message.reply(`✅ Registro de verificação do usuário <@${userId}> resetado com sucesso. Cargos de verificado removidos e cargos não-autenticado restaurados.`);
}

function timingSafeCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
