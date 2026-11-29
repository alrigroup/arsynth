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
const url = require('url');
const fs = require('fs');
const path = require('path');
const { PermissionFlagsBits } = require('discord.js');

const DEFAULT_SECRET = 'alri-dev-synth-insecure-secret-replace-in-env';
const MAX_BODY_BYTES = 524288; // 512 KB

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function matchSubPath(pattern, actualPath) {
  const cleanPattern = pattern.replace(/\/+$/, '') || '/';
  const cleanActual = actualPath.replace(/\/+$/, '') || '/';

  if (cleanPattern === cleanActual) {
    return { matched: true, params: {} };
  }

  const pSegs = cleanPattern.split('/').filter(Boolean);
  const aSegs = cleanActual.split('/').filter(Boolean);
  if (pSegs.length !== aSegs.length) return { matched: false, params: {} };

  const params = {};
  for (let i = 0; i < pSegs.length; i++) {
    const p = pSegs[i];
    const a = aSegs[i];
    if (p.startsWith(':')) {
      params[p.slice(1)] = decodeURIComponent(a);
    } else if (p !== a) {
      return { matched: false, params: {} };
    }
  }
  return { matched: true, params };
}

class CoreBridge {
  constructor(bot) {
    this.bot = bot;
    this.log = bot.log.child('bridge');
    this.server = null;
    this.port = parseInt(process.env.VERIFY_INTERNAL_PORT || '3051', 10);
    this.secret = process.env.VERIFY_INTERNAL_SECRET || DEFAULT_SECRET;
    this.pluginRoutes = []; // Array<{ plugin, method, subPath, permission, handler }>
    this.webhooks = [];     // Array<{ plugin, method, subPath, legacyPath, handler }>
    this.sseClients = new Set(); // Set<{ res, guildId, isInstanceOwner, timer, unsubLog }>
    this._appOwnerIdsCache = null;
    this._appOwnerFetchedAt = 0;
  }

  registerPluginRoute(routeDef) {
    this.pluginRoutes.push(routeDef);
  }

  registerPluginWebhook(hookDef) {
    this.webhooks.push(hookDef);
  }

  unregisterPlugin(pluginName) {
    this.pluginRoutes = this.pluginRoutes.filter(r => r.plugin !== pluginName);
    this.webhooks = this.webhooks.filter(w => w.plugin !== pluginName);
  }

  emitGuildEvent(guildId, eventPayload) {
    const frame = `event: plugin_event\ndata: ${JSON.stringify({ guildId, ...eventPayload })}\n\n`;
    for (const client of this.sseClients) {
      if (!client.guildId || client.guildId === guildId || client.isInstanceOwner) {
        try { client.res.write(frame); } catch (_) {}
      }
    }
  }

  async start() {
    if (this.server) return;
    this.secret = process.env.VERIFY_INTERNAL_SECRET || DEFAULT_SECRET;
    this.port = parseInt(process.env.VERIFY_INTERNAL_PORT || '3051', 10);

    this.server = http.createServer((req, res) => {
      this._handleRequest(req, res).catch(err => {
        this.log.error(`Unhandled bridge error: ${err.message}`);
        if (!res.headersSent) {
          this._json(res, 500, { error: 'Internal bridge error' });
        }
      });
    });

    this.server.on('error', err => {
      this.log.error(`Internal bridge server error: ${err.message}`);
    });

    await new Promise((resolve) => {
      this.server.listen(this.port, '127.0.0.1', () => {
        this.log.info(`ARSynth Core Bridge listening on 127.0.0.1:${this.port}`);
        resolve();
      });
    });
  }

  async stop() {
    for (const client of this.sseClients) {
      if (client.timer) clearInterval(client.timer);
      if (client.unsubLog) client.unsubLog();
      try { client.res.end(); } catch (_) {}
    }
    this.sseClients.clear();

    if (this.server) {
      await new Promise((resolve) => {
        this.server.close(() => resolve());
      });
      this.server = null;
      this.log.info('ARSynth Core Bridge stopped');
    }
  }

  _json(res, status, payload, extraHeaders = {}) {
    const body = JSON.stringify(payload);
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      ...extraHeaders
    });
    res.end(body);
  }

  _verifySignature(req, rawBody) {
    const sig = req.headers['x-alri-signature'];
    if (!sig) return false;

    const tsHeader = req.headers['x-alri-timestamp'];
    if (tsHeader) {
      const ts = Number(tsHeader);
      if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > 60000) {
        return false;
      }
      const canonical = `${tsHeader}.${req.method}.${req.url}.${rawBody}`;
      const expectedV2 = crypto.createHmac('sha256', this.secret).update(canonical).digest('hex');
      if (timingSafeHexEqual(sig, expectedV2)) return true;
    }

    // Fallback v1 compatibility for internal webhooks (e.g. POST /api/verify/complete)
    const expectedV1 = crypto.createHmac('sha256', this.secret).update(rawBody).digest('hex');
    return timingSafeHexEqual(sig, expectedV1);
  }

  _parseActor(req) {
    const raw = req.headers['x-alri-actor'];
    if (!raw) return null;
    try {
      const decoded = JSON.parse(Buffer.from(String(raw), 'base64url').toString('utf8'));
      if (decoded && decoded.userId) return decoded;
    } catch (_) {}
    return null;
  }

  async _getApplicationOwnerIds() {
    const configured = (this.bot.config.get('permissions.owner_ids', []) || []).map(String);
    const now = Date.now();
    if (this._appOwnerIdsCache && now - this._appOwnerFetchedAt < 300000) {
      return new Set([...configured, ...this._appOwnerIdsCache]);
    }

    const discovered = [];
    try {
      if (this.bot.client?.application) {
        const app = await this.bot.client.application.fetch();
        if (app?.owner) {
          if (app.owner.id && !app.owner.members) {
            discovered.push(String(app.owner.id));
          } else if (app.owner.members) {
            for (const [memberId] of app.owner.members) {
              discovered.push(String(memberId));
            }
          }
        }
      }
    } catch (_) {}

    this._appOwnerIdsCache = discovered;
    this._appOwnerFetchedAt = now;
    return new Set([...configured, ...discovered]);
  }

  async evaluateActorAccess(guildId, userId) {
    if (!userId) {
      return { allowed: false, isInstanceOwner: false, isGuildOwner: false, isAdmin: false, canManageGuild: false, permissions: [] };
    }

    const ownerSet = await this._getApplicationOwnerIds();
    const isInstanceOwner = ownerSet.has(String(userId));

    if (!guildId) {
      return {
        allowed: isInstanceOwner,
        isInstanceOwner,
        isGuildOwner: false,
        isAdmin: isInstanceOwner,
        canManageGuild: isInstanceOwner,
        permissions: isInstanceOwner ? ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels'] : []
      };
    }

    const guild = this.bot.client?.guilds?.cache?.get(guildId)
      || await this.bot.client?.guilds?.fetch(guildId).catch(() => null);

    if (!guild) {
      return { allowed: false, isInstanceOwner, isGuildOwner: false, isAdmin: false, canManageGuild: false, permissions: [] };
    }

    const isGuildOwner = String(guild.ownerId) === String(userId);
    const member = guild.members.cache.get(userId) || await guild.members.fetch(userId).catch(() => null);

    let isAdmin = isInstanceOwner || isGuildOwner;
    let canManageGuild = isAdmin;
    const permNames = new Set();

    if (member) {
      if (member.permissions.has(PermissionFlagsBits.Administrator)) {
        isAdmin = true;
        canManageGuild = true;
      }
      if (member.permissions.has(PermissionFlagsBits.ManageGuild)) {
        canManageGuild = true;
      }
      const adminRole = this.bot.config.get('permissions.admin_role', null);
      if (adminRole && member.roles.cache.has(adminRole)) {
        canManageGuild = true;
      }

      for (const flagName of ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 'ManageMessages', 'KickMembers', 'BanMembers']) {
        if (PermissionFlagsBits[flagName] && member.permissions.has(PermissionFlagsBits[flagName])) {
          permNames.add(flagName);
        }
      }
    }

    if (isAdmin) {
      permNames.add('Administrator');
      permNames.add('ManageGuild');
      permNames.add('ManageRoles');
      permNames.add('ManageChannels');
    } else if (canManageGuild) {
      permNames.add('ManageGuild');
    }

    return {
      allowed: canManageGuild || permNames.size > 0,
      isInstanceOwner,
      isGuildOwner,
      isAdmin,
      canManageGuild,
      permissions: [...permNames]
    };
  }

  _satisfiesPermission(access, requiredPermission) {
    if (!access) return false;
    if (access.isInstanceOwner || access.isAdmin || access.isGuildOwner) return true;
    if (!requiredPermission || requiredPermission === 'ManageGuild') {
      return access.canManageGuild;
    }
    if (requiredPermission === 'InstanceOwner') {
      return access.isInstanceOwner;
    }
    if (requiredPermission === 'Administrator') {
      return access.isAdmin || access.isGuildOwner || access.isInstanceOwner;
    }
    return access.permissions.includes(requiredPermission);
  }

  async _handleRequest(req, res) {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname || '/';

    // Stream SSE endpoint (GET without body)
    if (req.method === 'GET' && pathname === '/internal/events/stream') {
      if (!this._verifySignature(req, '')) {
        return this._json(res, 403, { error: 'Invalid bridge signature' });
      }
      return this._handleSseStream(req, res, parsedUrl.query);
    }

    // Read body for standard HTTP requests
    const rawBody = await new Promise((resolve, reject) => {
      let data = '';
      req.on('data', chunk => {
        data += chunk;
        if (data.length > MAX_BODY_BYTES) {
          req.destroy();
          reject(new Error('Payload too large'));
        }
      });
      req.on('end', () => resolve(data));
      req.on('error', reject);
    }).catch(err => {
      if (err.message === 'Payload too large') {
        this._json(res, 413, { error: 'Payload too large' });
        return null;
      }
      throw err;
    });

    if (rawBody === null) return;

    if (!this._verifySignature(req, rawBody)) {
      return this._json(res, 403, { error: 'Invalid HMAC signature' });
    }

    let body = {};
    if (rawBody) {
      try {
        body = JSON.parse(rawBody);
      } catch (_) {
        return this._json(res, 400, { error: 'Invalid JSON body' });
      }
    }

    const actor = this._parseActor(req);

    // 1. Check plugin webhooks (including legacy /api/verify/complete)
    for (const hook of this.webhooks) {
      const fullHookPath = `/webhooks/${hook.plugin}${hook.subPath}`;
      if (req.method === hook.method && (pathname === fullHookPath || (hook.legacyPath && pathname === hook.legacyPath))) {
        const result = await hook.handler(req, body);
        return this._json(res, result?.status || 200, result?.data || { success: true });
      }
    }

    // 2. Public/System Bot Meta
    if (req.method === 'GET' && pathname === '/internal/meta') {
      const cu = this.bot.client?.user;
      const appId = process.env.DISCORD_CLIENT_ID || cu?.id || null;
      return this._json(res, 200, {
        botId: cu?.id || null,
        applicationId: appId,
        username: cu?.username || 'ARSynth',
        tag: cu?.tag || 'ARSynth',
        avatarUrl: cu ? cu.displayAvatarURL({ extension: 'webp', size: 128 }) : '/assets/arsynth-avatar.webp',
        online: !!this.bot.isRunning(),
        wsPing: this.bot.client?.ws?.ping ?? -1,
        uptimeSec: Math.floor(process.uptime()),
        guildCount: this.bot.client?.guilds?.cache?.size || 0,
        memoryRssMb: Math.round((process.memoryUsage().rss / 1048576) * 10) / 10,
        version: '0.4.0'
      });
    }

    // 3. Guild Intersection for OAuth2 Dashboard Login
    if (req.method === 'POST' && pathname === '/internal/guilds/intersect') {
      const userId = String(body.userId || '');
      const userGuilds = Array.isArray(body.userGuilds) ? body.userGuilds : [];
      if (!userId) return this._json(res, 400, { error: 'Missing userId' });

      const ownerSet = await this._getApplicationOwnerIds();
      const isInstanceOwner = ownerSet.has(userId);
      const clientId = process.env.DISCORD_CLIENT_ID || this.bot.client?.user?.id || '';

      const managedGuilds = [];
      const invitableGuilds = [];
      const seenIds = new Set();

      for (const ug of userGuilds) {
        if (!ug || !ug.id) continue;
        seenIds.add(String(ug.id));
        const permsBig = BigInt(ug.permissions || '0');
        const hasOAuthAdmin = !!ug.owner || (permsBig & 0x8n) === 0x8n;
        const hasOAuthManage = hasOAuthAdmin || (permsBig & 0x20n) === 0x20n;

        const botGuild = this.bot.client?.guilds?.cache?.get(String(ug.id));
        if (botGuild) {
          const access = await this.evaluateActorAccess(botGuild.id, userId);
          if (access.canManageGuild || hasOAuthManage || isInstanceOwner) {
            managedGuilds.push({
              id: botGuild.id,
              name: botGuild.name,
              iconUrl: botGuild.iconURL({ extension: 'webp', size: 128 }) || null,
              memberCount: botGuild.memberCount || 0,
              isGuildOwner: access.isGuildOwner || !!ug.owner,
              isAdmin: access.isAdmin || hasOAuthAdmin,
              canManageGuild: true,
              permissions: access.permissions
            });
          }
        } else if (hasOAuthManage && clientId) {
          const inviteUrl = `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(clientId)}&permissions=8&scope=bot%20applications.commands&guild_id=${encodeURIComponent(ug.id)}&disable_guild_select=true`;
          invitableGuilds.push({
            id: String(ug.id),
            name: ug.name,
            iconUrl: ug.icon ? `https://cdn.discordapp.com/icons/${ug.id}/${ug.icon}.webp?size=128` : null,
            isGuildOwner: !!ug.owner,
            inviteUrl
          });
        }
      }

      // Instance owners can also inspect any guild the bot is currently in
      if (isInstanceOwner && this.bot.client?.guilds?.cache) {
        for (const [gid, g] of this.bot.client.guilds.cache) {
          if (!managedGuilds.some(mg => mg.id === gid)) {
            managedGuilds.push({
              id: g.id,
              name: g.name,
              iconUrl: g.iconURL({ extension: 'webp', size: 128 }) || null,
              memberCount: g.memberCount || 0,
              isGuildOwner: String(g.ownerId) === userId,
              isAdmin: true,
              canManageGuild: true,
              permissions: ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels']
            });
          }
        }
      }

      return this._json(res, 200, {
        isInstanceOwner,
        managedGuilds,
        invitableGuilds
      });
    }

    // 4. Plugin Web Assets (client.js / style.css)
    const assetMatch = pathname.match(/^\/internal\/plugins\/([a-zA-Z0-9_-]+)\/web-asset$/);
    if (req.method === 'GET' && assetMatch) {
      const pluginName = assetMatch[1];
      const assetType = parsedUrl.query.type === 'style' ? 'style' : 'client';
      const discovered = this.bot.pluginLoader.discoverAll().find(p => p.name === pluginName);
      if (!discovered || !discovered.web) {
        return this._json(res, 404, { error: 'Plugin web manifest not found' });
      }
      const relFile = assetType === 'style' ? discovered.web.style : discovered.web.entry;
      if (!relFile) {
        return this._json(res, 404, { error: 'Asset not declared by plugin' });
      }
      const baseDir = path.resolve(discovered.dir);
      const targetFile = path.resolve(baseDir, relFile);
      if (!targetFile.startsWith(baseDir + path.sep) || !fs.existsSync(targetFile) || !fs.statSync(targetFile).isFile()) {
        return this._json(res, 404, { error: 'Plugin asset file not found' });
      }
      const content = fs.readFileSync(targetFile, 'utf8');
      const etag = `"${crypto.createHash('sha256').update(content).digest('hex').slice(0, 16)}"`;
      return this._json(res, 200, {
        contentType: assetType === 'style' ? 'text/css; charset=utf-8' : 'application/javascript; charset=utf-8',
        etag,
        content
      });
    }

    // 5. Global Plugin Lifecycle Actions (enable / disable / reload / sync_slash)
    const pluginActionMatch = pathname.match(/^\/internal\/plugins\/([a-zA-Z0-9_-]+)\/action$/);
    if (req.method === 'POST' && pluginActionMatch) {
      const pluginName = pluginActionMatch[1];
      const action = String(body.action || '');
      const guildId = body.guildId ? String(body.guildId) : null;
      const access = await this.evaluateActorAccess(guildId, actor?.userId);

      if (action === 'sync_slash') {
        if (!this._satisfiesPermission(access, 'ManageGuild')) {
          return this._json(res, 403, { error: 'Insufficient permissions to sync slash commands' });
        }
        const ok = await this.bot.commandLoader.syncSlashCommands(guildId || null);
        return this._json(res, 200, { success: ok });
      }

      if (!access.isInstanceOwner) {
        return this._json(res, 403, { error: 'Only the instance owner can enable, disable, or reload plugins globally' });
      }

      let ok = false;
      if (action === 'enable') ok = await this.bot.pluginLoader.enable(pluginName);
      else if (action === 'disable') ok = await this.bot.pluginLoader.disable(pluginName);
      else if (action === 'reload') ok = await this.bot.pluginLoader.reload(pluginName);
      else return this._json(res, 400, { error: 'Unknown plugin action' });

      this.log.info(`Plugin action '${action}' on '${pluginName}' by ${actor?.username || actor?.userId} -> ${ok}`);
      return this._json(res, 200, {
        success: ok,
        plugins: this.bot.pluginLoader.discoverAll()
      });
    }

    // 6. Guild-scoped endpoints
    const guildPrefixMatch = pathname.match(/^\/internal\/guilds\/(\d{15,22})(\/.*)?$/);
    if (guildPrefixMatch) {
      const guildId = guildPrefixMatch[1];
      const restPath = guildPrefixMatch[2] || '/';
      const userId = actor?.userId || parsedUrl.query.userId;
      const access = await this.evaluateActorAccess(guildId, userId);

      if (req.method === 'GET' && restPath === '/access') {
        return this._json(res, 200, access);
      }

      if (!access.allowed) {
        return this._json(res, 403, { error: 'Access denied to this guild' });
      }

      const guild = this.bot.client?.guilds?.cache?.get(guildId)
        || await this.bot.client?.guilds?.fetch(guildId).catch(() => null);
      if (!guild) {
        return this._json(res, 404, { error: 'Guild not found in bot runtime' });
      }

      // 6a. Guild Bootstrap
      if (req.method === 'GET' && restPath === '/bootstrap') {
        if (!this._satisfiesPermission(access, 'ManageGuild')) {
          return this._json(res, 403, { error: 'ManageGuild permission required' });
        }
        return this._handleGuildBootstrap(res, guild, access);
      }

      // 6b. Live Hybrid Guild Member Lookup
      if (req.method === 'GET' && restPath === '/members/lookup') {
        if (!this._satisfiesPermission(access, 'ManageGuild')) {
          return this._json(res, 403, { error: 'ManageGuild permission required' });
        }
        return this._handleMemberLookup(res, guild, String(parsedUrl.query.q || '').trim(), access);
      }

      // 6c. Core Guild & Instance Settings
      if (req.method === 'PATCH' && restPath === '/core-settings') {
        if (!this._satisfiesPermission(access, 'ManageGuild')) {
          return this._json(res, 403, { error: 'ManageGuild permission required' });
        }
        return this._handlePatchCoreSettings(res, guild, body, access, actor);
      }

      // 6d. Universal Plugin Config GET/PUT
      const pluginCfgMatch = restPath.match(/^\/plugins\/([a-zA-Z0-9_-]+)\/config$/);
      if (pluginCfgMatch && (req.method === 'GET' || req.method === 'PUT')) {
        const pluginName = pluginCfgMatch[1];
        if (!this._satisfiesPermission(access, 'ManageGuild')) {
          return this._json(res, 403, { error: 'ManageGuild permission required' });
        }
        const discovered = this.bot.pluginLoader.discoverAll().find(p => p.name === pluginName);
        if (!discovered) return this._json(res, 404, { error: 'Plugin not found' });

        if (req.method === 'GET') {
          const saved = this.bot.db.getPluginData(pluginName, guildId, 'config') || {};
          return this._json(res, 200, {
            plugin: pluginName,
            config: { ...(discovered.defaultConfig || {}), ...saved }
          });
        }

        const current = this.bot.db.getPluginData(pluginName, guildId, 'config') || {};
        const nextConfig = (body && typeof body.config === 'object' && !Array.isArray(body.config))
          ? { ...current, ...body.config }
          : current;

        this.bot.db.setPluginData(pluginName, guildId, 'config', nextConfig);
        const loadedPlugin = this.bot.pluginLoader.get(pluginName);
        if (loadedPlugin?.api) {
          await loadedPlugin.api._notifyConfigUpdate(guildId, nextConfig, actor);
        }
        this.log.info(`Updated config for plugin '${pluginName}' in guild ${guildId} by ${actor?.username || actor?.userId}`);
        this.emitGuildEvent(guildId, { plugin: pluginName, event: 'config_updated', payload: { plugin: pluginName } });

        return this._json(res, 200, { success: true, config: nextConfig });
      }

      // 6e. Custom Plugin Web Routes
      const pluginRouteMatch = restPath.match(/^\/plugins\/([a-zA-Z0-9_-]+)(\/.*)?$/);
      if (pluginRouteMatch) {
        const pluginName = pluginRouteMatch[1];
        const pluginSubPath = pluginRouteMatch[2] || '/';

        for (const route of this.pluginRoutes) {
          if (route.plugin !== pluginName || route.method !== req.method) continue;
          const m = matchSubPath(route.subPath, pluginSubPath);
          if (!m.matched) continue;

          if (!this._satisfiesPermission(access, route.permission)) {
            return this._json(res, 403, {
              error: `Requires permission: ${route.permission}`
            });
          }

          const ctx = {
            bot: this.bot,
            guild,
            guildId,
            actor: {
              userId: actor?.userId || userId,
              username: actor?.username || 'Operator',
              ...access
            },
            query: parsedUrl.query || {},
            body,
            params: m.params
          };

          const result = await route.handler(req, ctx);
          const status = result?.status || 200;
          const payload = result?.data !== undefined ? result.data : (result || {});
          return this._json(res, status, payload);
        }

        return this._json(res, 404, { error: `Plugin route not found: ${req.method} ${pluginSubPath}` });
      }
    }

    return this._json(res, 404, { error: 'Bridge endpoint not found' });
  }

  async _handleGuildBootstrap(res, guild, access) {
    const me = guild.members.me || await guild.members.fetchMe().catch(() => null);
    const botHighestPos = me ? me.roles.highest.position : 0;

    const channels = [...guild.channels.cache.values()]
      .map(c => ({
        id: c.id,
        name: c.name,
        type: c.type,
        parentId: c.parentId || null,
        position: c.rawPosition ?? 0
      }))
      .sort((a, b) => a.position - b.position);

    const roles = [...guild.roles.cache.values()]
      .filter(r => r.id !== guild.id) // Exclude @everyone
      .sort((a, b) => b.position - a.position)
      .map(r => ({
        id: r.id,
        name: r.name,
        colorHex: r.hexColor && r.hexColor !== '#000000' ? r.hexColor : '#a1a1aa',
        position: r.position,
        managed: !!r.managed,
        assignableByBot: !r.managed && r.position < botHighestPos
      }));

    const discoveredPlugins = this.bot.pluginLoader.discoverAll().map(p => {
      const savedCfg = this.bot.db.getPluginData(p.name, guild.id, 'config') || {};
      return {
        name: p.name,
        version: p.version,
        description: p.description,
        author: p.author,
        commands: p.commands,
        permissions: p.permissions,
        enabled: p.enabled,
        web: p.web,
        config: { ...(p.defaultConfig || {}), ...savedCfg }
      };
    });

    const guildCoreConfig = this.bot.db.getGuildConfig(guild.id) || {};
    const verifStats = this.bot.db.getVerificationStats(guild.id);

    return this._json(res, 200, {
      guild: {
        id: guild.id,
        name: guild.name,
        iconUrl: guild.iconURL({ extension: 'webp', size: 128 }) || null,
        memberCount: guild.memberCount || 0,
        ownerId: guild.ownerId,
        botHighestRole: me
          ? { id: me.roles.highest.id, name: me.roles.highest.name, position: botHighestPos }
          : { id: null, name: 'Unknown', position: 0 }
      },
      access,
      channels,
      roles,
      plugins: discoveredPlugins,
      coreSettings: {
        guild: guildCoreConfig,
        bot: {
          prefix: this.bot.config.get('bot.prefix', '.'),
          status: this.bot.config.get('bot.status', 'online'),
          status_text: this.bot.config.get('bot.status_text', 'Synth | .help'),
          discord_log_channel_id: this.bot.config.get('logging.discord_channel_id', null),
          admin_role: guildCoreConfig.admin_role || this.bot.config.get('permissions.admin_role', null)
        }
      },
      metrics: {
        ...verifStats,
        activePlugins: discoveredPlugins.filter(p => p.enabled).length,
        totalPlugins: discoveredPlugins.length,
        wsPing: this.bot.client?.ws?.ping ?? -1,
        uptimeSec: Math.floor(process.uptime()),
        memoryRssMb: Math.round((process.memoryUsage().rss / 1048576) * 10) / 10
      }
    });
  }

  async _handleMemberLookup(res, guild, q, access) {
    if (!q) return this._json(res, 200, { members: [] });

    const cleanId = q.replace(/[<@!>]/g, '');
    const foundMembers = new Map();

    if (/^\d{15,22}$/.test(cleanId)) {
      const exact = guild.members.cache.get(cleanId) || await guild.members.fetch(cleanId).catch(() => null);
      if (exact) foundMembers.set(exact.id, exact);
    } else {
      try {
        const fetched = await guild.members.fetch({ query: q, limit: 15 });
        for (const [id, m] of fetched) foundMembers.set(id, m);
      } catch (_) {
        const lower = q.toLowerCase();
        for (const [id, m] of guild.members.cache) {
          if (m.user.username.toLowerCase().includes(lower) || (m.displayName || '').toLowerCase().includes(lower)) {
            foundMembers.set(id, m);
            if (foundMembers.size >= 15) break;
          }
        }
      }
    }

    const list = [];
    for (const [id, m] of foundMembers) {
      const verif = this.bot.db.getVerification(guild.id, id);
      list.push({
        id: m.id,
        username: m.user.username,
        displayName: m.displayName,
        tag: m.user.tag,
        bot: !!m.user.bot,
        avatarUrl: m.user.displayAvatarURL({ extension: 'webp', size: 64 }),
        joinedAt: m.joinedTimestamp || null,
        roles: [...m.roles.cache.values()]
          .filter(r => r.id !== guild.id)
          .sort((a, b) => b.position - a.position)
          .map(r => ({ id: r.id, name: r.name, colorHex: r.hexColor !== '#000000' ? r.hexColor : '#a1a1aa' })),
        verification: verif
          ? {
              verifiedAt: verif.verified_at,
              isAlt: !!verif.is_alt,
              vpnDetected: !!verif.vpn_detected,
              geoCountry: verif.geo_country || null,
              geoCity: verif.geo_city || null,
              guildsCount: verif.guilds_count || 0,
              ipHashPreview: verif.ip_hash ? `${verif.ip_hash.slice(0, 14)}...` : null,
              ...(access.isAdmin ? { userIp: verif.user_ip || null, ispOperator: verif.isp_operator || null } : {})
            }
          : null
      });
    }

    return this._json(res, 200, { members: list });
  }

  async _handlePatchCoreSettings(res, guild, body, access, actor) {
    const guildCfg = this.bot.db.getGuildConfig(guild.id) || {};
    if (body.admin_role !== undefined) {
      guildCfg.admin_role = body.admin_role || null;
    }
    if (body.custom_prefix !== undefined) {
      guildCfg.prefix = String(body.custom_prefix || '.').slice(0, 5);
    }
    this.bot.db.setGuildConfig(guild.id, guildCfg);

    // Instance-level settings if caller is instance owner
    if (access.isInstanceOwner && body.global && typeof body.global === 'object') {
      if (typeof body.global.prefix === 'string' && body.global.prefix.trim()) {
        this.bot.config.set('bot.prefix', body.global.prefix.trim().slice(0, 5));
      }
      if (typeof body.global.status_text === 'string') {
        const text = body.global.status_text.trim().slice(0, 80);
        this.bot.config.set('bot.status_text', text);
        try {
          this.bot.client?.user?.setPresence({
            status: this.bot.config.get('bot.status', 'online'),
            activities: [{ name: text, type: 0 }]
          });
        } catch (_) {}
      }
      if (body.global.discord_log_channel_id !== undefined) {
        const chId = body.global.discord_log_channel_id || null;
        this.bot.config.set('logging.discord_channel_id', chId);
        this.bot.log.setDiscordSink(
          this.bot.client,
          chId,
          this.bot.config.get('logging.discord_min_level', 'info'),
          this.bot.config.get('logging.batch_ms', 1500)
        );
      }
    }

    this.log.info(`Core settings updated in guild ${guild.id} by ${actor?.username || actor?.userId}`);
    return this._json(res, 200, { success: true, guildConfig: guildCfg });
  }

  async _handleSseStream(req, res, query) {
    const guildId = query.guildId ? String(query.guildId) : null;
    const userId = query.userId ? String(query.userId) : null;
    const access = await this.evaluateActorAccess(guildId, userId);

    if (!access.allowed && !access.isInstanceOwner) {
      return this._json(res, 403, { error: 'Forbidden log stream' });
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    });

    const recent = this.bot.log.getRecentLogs(150);
    res.write(`event: history\ndata: ${JSON.stringify({ logs: recent })}\n\n`);

    const unsubLog = this.bot.log.subscribe((entry) => {
      try {
        res.write(`event: log\ndata: ${JSON.stringify(entry)}\n\n`);
      } catch (_) {}
    });

    const timer = setInterval(() => {
      try {
        res.write(`: ping ${Date.now()}\n\n`);
      } catch (_) {}
    }, 15000);
    timer.unref();

    const clientEntry = {
      res,
      guildId,
      isInstanceOwner: access.isInstanceOwner,
      timer,
      unsubLog
    };
    this.sseClients.add(clientEntry);

    req.on('close', () => {
      clearInterval(timer);
      unsubLog();
      this.sseClients.delete(clientEntry);
    });
  }
}

module.exports = CoreBridge;
