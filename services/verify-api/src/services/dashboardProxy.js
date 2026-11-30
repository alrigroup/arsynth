/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

const { callBridge, openBridgeStream } = require('./bridgeClient');
const { requireAuth, sendJson } = require('./dashboardAuth');

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const MAX_BFF_BODY = 524288;

async function readJsonBody(req, res) {
  if (!MUTATING_METHODS.has(req.method)) return null;
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > MAX_BFF_BODY) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (_) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  }).catch(err => {
    if (!res.headersSent) {
      sendJson(res, err.message === 'Payload too large' ? 413 : 400, { error: err.message });
    }
    return undefined;
  });
}

async function handleDashboardProxy(req, res, pathname, parsedUrl) {
  const isMutating = MUTATING_METHODS.has(req.method);

  // 1. Plugin Web ES Module & CSS Asset Loader
  const assetMatch = pathname.match(/^\/api\/dashboard\/plugins\/([a-zA-Z0-9_-]+)\/(client\.js|style\.css)$/);
  if (req.method === 'GET' && assetMatch) {
    const sess = requireAuth(req, res, { checkCsrf: false });
    if (!sess) return true;

    const pluginName = assetMatch[1];
    const type = assetMatch[2] === 'style.css' ? 'style' : 'client';
    try {
      const bridgeRes = await callBridge('GET', `/internal/plugins/${pluginName}/web-asset?type=${type}`);
      if (bridgeRes.status !== 200) {
        return sendJson(res, bridgeRes.status, bridgeRes.data);
      }
      const { contentType, etag, content } = bridgeRes.data;
      if (req.headers['if-none-match'] && req.headers['if-none-match'] === etag) {
        res.writeHead(304);
        res.end();
        return true;
      }
      res.writeHead(200, {
        'Content-Type': contentType,
        'ETag': etag,
        'Cache-Control': 'no-store'
      });
      res.end(content);
      return true;
    } catch (err) {
      return sendJson(res, 502, { error: `Failed to load plugin asset: ${err.message}` });
    }
  }

  // 2. Global Plugin Lifecycle Actions (enable, disable, reload, sync_slash)
  const pluginActionMatch = pathname.match(/^\/api\/dashboard\/plugins\/([a-zA-Z0-9_-]+)\/action$/);
  if (req.method === 'POST' && pluginActionMatch) {
    const sess = requireAuth(req, res, { checkCsrf: true });
    if (!sess) return true;
    const body = await readJsonBody(req, res);
    if (body === undefined) return true;

    try {
      const bridgeRes = await callBridge('POST', `/internal/plugins/${pluginActionMatch[1]}/action`, {
        body,
        actor: { userId: sess.user.id, username: sess.user.username }
      });
      return sendJson(res, bridgeRes.status, bridgeRes.data);
    } catch (err) {
      return sendJson(res, 502, { error: err.message });
    }
  }

  // 3. Guild-Scoped Routes (/api/dashboard/guilds/:guildId/...)
  const guildMatch = pathname.match(/^\/api\/dashboard\/guilds\/(\d{15,22})(\/.*)?$/);
  if (!guildMatch) return false;

  const guildId = guildMatch[1];
  const restPath = guildMatch[2] || '/';
  const sess = requireAuth(req, res, { checkCsrf: isMutating });
  if (!sess) return true;

  const actor = { userId: sess.user.id, username: sess.user.username };

  // 3a. Live Logs & Events SSE Stream
  if (req.method === 'GET' && restPath === '/logs/stream') {
    openBridgeStream(
      `/internal/events/stream?guildId=${encodeURIComponent(guildId)}&userId=${encodeURIComponent(sess.user.id)}`,
      req,
      res,
      actor
    );
    return true;
  }

  const body = isMutating ? await readJsonBody(req, res) : null;
  if (isMutating && body === undefined) return true;

  const qs = parsedUrl.search || '';

  // 3b. Guild Bootstrap
  if (req.method === 'GET' && restPath === '/bootstrap') {
    try {
      const bridgeRes = await callBridge('GET', `/internal/guilds/${guildId}/bootstrap`, { actor });
      return sendJson(res, bridgeRes.status, bridgeRes.data);
    } catch (err) {
      return sendJson(res, 502, { error: err.message });
    }
  }

  // 3c. Live Member Lookup
  if (req.method === 'GET' && restPath === '/members/lookup') {
    try {
      const bridgeRes = await callBridge('GET', `/internal/guilds/${guildId}/members/lookup${qs}`, { actor });
      return sendJson(res, bridgeRes.status, bridgeRes.data);
    } catch (err) {
      return sendJson(res, 502, { error: err.message });
    }
  }

  // 3d. Core Settings Update
  if (req.method === 'PATCH' && restPath === '/settings') {
    try {
      const bridgeRes = await callBridge('PATCH', `/internal/guilds/${guildId}/core-settings`, { body, actor });
      return sendJson(res, bridgeRes.status, bridgeRes.data);
    } catch (err) {
      return sendJson(res, 502, { error: err.message });
    }
  }

  // 3e. Plugin Config & Custom Plugin Web Routes
  if (restPath.startsWith('/plugins/')) {
    try {
      const bridgeRes = await callBridge(req.method, `/internal/guilds/${guildId}${restPath}${qs}`, { body, actor });
      return sendJson(res, bridgeRes.status, bridgeRes.data);
    } catch (err) {
      return sendJson(res, 502, { error: err.message });
    }
  }

  sendJson(res, 404, { error: 'Dashboard endpoint not found' });
  return true;
}

module.exports = {
  handleDashboardProxy
};
