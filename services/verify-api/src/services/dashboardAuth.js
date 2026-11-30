/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

const crypto = require('crypto');
const { callBridge, getEffectiveClientId } = require('./bridgeClient');

const SESSION_COOKIE = 'synth_dash_sid';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_SESSIONS = 2000;

const sessions = new Map();
const oauthStates = new Map();

// Periodic sweep for expired sessions and OAuth states
const sweepTimer = setInterval(() => {
  const now = Date.now();
  for (const [sid, sess] of sessions) {
    if (sess.expiresAt <= now) sessions.delete(sid);
  }
  for (const [st, info] of oauthStates) {
    if (info.expiresAt <= now) oauthStates.delete(st);
  }
}, 5 * 60 * 1000);
sweepTimer.unref();

function parseCookies(req) {
  const header = req.headers.cookie;
  const out = Object.create(null);
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k && k !== '__proto__' && k !== 'constructor' && k !== 'prototype') {
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        // Ignore malformed cookie value
      }
    }
  }
  return out;
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders
  });
  res.end(body);
}

function getSession(req) {
  const cookies = parseCookies(req);
  const sid = cookies[SESSION_COOKIE];
  if (!sid) return null;
  const sess = sessions.get(sid);
  if (!sess) return null;
  if (sess.expiresAt <= Date.now()) {
    sessions.delete(sid);
    return null;
  }
  // Sliding expiration
  sess.expiresAt = Date.now() + SESSION_TTL_MS;
  return sess;
}

function requireAuth(req, res, { checkCsrf = false } = {}) {
  const sess = getSession(req);
  if (!sess) {
    sendJson(res, 401, { error: 'Authentication required' });
    return null;
  }

  if (checkCsrf) {
    const csrfHeader = String(req.headers['x-synth-csrf'] || '');
    const bufA = Buffer.from(csrfHeader);
    const bufB = Buffer.from(sess.csrfToken);
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      sendJson(res, 403, { error: 'Invalid or missing CSRF token' });
      return null;
    }
  }

  return sess;
}

function buildCookieHeader(sid, maxAgeSec, webUrl) {
  const isSecure = String(webUrl || '').startsWith('https://');
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(sid)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api/dashboard',
    `Max-Age=${maxAgeSec}`
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

function isDashboardOAuthState(state) {
  if (!state) return false;
  const entry = oauthStates.get(String(state));
  return Boolean(entry && entry.expiresAt > Date.now());
}

function getUnifiedRedirectUri(API_URL) {
  const apiRoot = String(API_URL || '').replace(/\/api\/?$/, '').replace(/\/+$/, '');
  return `${apiRoot}/api/auth/callback`;
}

async function processDashboardCallback(req, res, parsedUrl, envCfg) {
  const { WEB_URL, API_URL, CLIENT_SECRET } = envCfg;
  const redirectUri = getUnifiedRedirectUri(API_URL);
  const code = parsedUrl.query.code;
  const state = parsedUrl.query.state;
  const discordErr = parsedUrl.query.error;

  if (discordErr) {
    res.writeHead(302, { Location: `${WEB_URL}/dashboard?auth_error=${encodeURIComponent('Autorização cancelada no Discord.')}` });
    return res.end();
  }

  if (!code || !state || !oauthStates.has(state)) {
    res.writeHead(302, { Location: `${WEB_URL}/dashboard?auth_error=${encodeURIComponent('Estado OAuth2 inválido ou expirado.')}` });
    return res.end();
  }
  oauthStates.delete(state);

  const clientId = await getEffectiveClientId();
  try {
    const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: CLIENT_SECRET,
        grant_type: 'authorization_code',
        code: String(code),
        redirect_uri: redirectUri
      })
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text();
      console.error('[dashboardAuth] Token exchange failed:', errBody);
      res.writeHead(302, { Location: `${WEB_URL}/dashboard?auth_error=${encodeURIComponent('Falha ao trocar código OAuth2 com o Discord.')}` });
      return res.end();
    }

    const tokenData = await tokenRes.json();
    const [userRes, guildsRes] = await Promise.all([
      fetch('https://discord.com/api/v10/users/@me', { headers: { Authorization: `Bearer ${tokenData.access_token}` } }),
      fetch('https://discord.com/api/v10/users/@me/guilds', { headers: { Authorization: `Bearer ${tokenData.access_token}` } })
    ]);

    if (!userRes.ok) {
      res.writeHead(302, { Location: `${WEB_URL}/dashboard?auth_error=${encodeURIComponent('Falha ao obter perfil do usuário no Discord.')}` });
      return res.end();
    }

    const discordUser = await userRes.json();
    const userGuilds = guildsRes.ok ? await guildsRes.json() : [];

    const sid = crypto.randomBytes(32).toString('base64url');
    const csrfToken = crypto.randomBytes(24).toString('base64url');

    if (sessions.size >= MAX_SESSIONS) {
      const oldestKey = sessions.keys().next().value;
      if (oldestKey) sessions.delete(oldestKey);
    }

    sessions.set(sid, {
      sid,
      csrfToken,
      user: {
        id: discordUser.id,
        username: discordUser.username,
        globalName: discordUser.global_name || discordUser.username,
        avatarUrl: discordUser.avatar
          ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.webp?size=128`
          : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(discordUser.id) % 5n)}.png`
      },
      userGuilds: Array.isArray(userGuilds) ? userGuilds : [],
      expiresAt: Date.now() + SESSION_TTL_MS
    });

    res.writeHead(302, {
      'Set-Cookie': buildCookieHeader(sid, Math.floor(SESSION_TTL_MS / 1000), WEB_URL),
      'Location': `${WEB_URL}/dashboard`
    });
    return res.end();
  } catch (err) {
    console.error('[dashboardAuth] Callback exception:', err);
    res.writeHead(302, { Location: `${WEB_URL}/dashboard?auth_error=${encodeURIComponent('Erro interno na autenticação do Dashboard.')}` });
    return res.end();
  }
}

async function handleDashboardAuth(req, res, pathname, parsedUrl, envCfg) {
  const { WEB_URL, API_URL, CLIENT_SECRET } = envCfg;
  const redirectUri = getUnifiedRedirectUri(API_URL);

  // 1. Public Bot Identity (BYOB discovery)
  if (pathname === '/api/dashboard/public-meta' && req.method === 'GET') {
    try {
      const bridgeRes = await callBridge('GET', '/internal/meta');
      const clientId = await getEffectiveClientId();
      const meta = bridgeRes.data || {};
      return sendJson(res, 200, {
        ...meta,
        oauthReady: Boolean(clientId && CLIENT_SECRET)
      });
    } catch (err) {
      return sendJson(res, 200, {
        botId: null,
        username: 'ARSynth',
        avatarUrl: '/assets/arsynth-avatar.webp',
        online: false,
        oauthReady: false,
        bridgeError: err.message
      });
    }
  }

  // 2. Start OAuth2 Login
  if (pathname === '/api/dashboard/auth/login' && req.method === 'GET') {
    const clientId = await getEffectiveClientId();
    if (!clientId || !CLIENT_SECRET) {
      res.writeHead(302, { Location: `${WEB_URL}/dashboard?auth_error=${encodeURIComponent('DISCORD_CLIENT_ID ou DISCORD_CLIENT_SECRET não configurados no .env do servidor.')}` });
      return res.end();
    }

    const state = `dash_${crypto.randomBytes(24).toString('base64url')}`;
    if (oauthStates.size >= 5000) {
      const oldestKey = oauthStates.keys().next().value;
      if (oldestKey !== undefined) oauthStates.delete(oldestKey);
    }
    oauthStates.set(state, { expiresAt: Date.now() + STATE_TTL_MS });

    const authUrl = `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(clientId)}&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent('identify guilds')}&state=${encodeURIComponent(state)}`;
    res.writeHead(302, { Location: authUrl });
    return res.end();
  }

  // 3. OAuth2 Callback (legacy alias if called directly)
  if (pathname === '/api/dashboard/auth/callback' && req.method === 'GET') {
    return processDashboardCallback(req, res, parsedUrl, envCfg);
  }

  // 4. Logout
  if (pathname === '/api/dashboard/auth/logout' && req.method === 'POST') {
    const sess = getSession(req);
    if (sess) sessions.delete(sess.sid);
    return sendJson(res, 200, { success: true }, {
      'Set-Cookie': buildCookieHeader('', 0, WEB_URL)
    });
  }

  // 5. Current Session & Intersected Guilds
  if (pathname === '/api/dashboard/auth/me' && req.method === 'GET') {
    const sess = getSession(req);
    if (!sess) {
      return sendJson(res, 200, { authenticated: false });
    }

    try {
      const intersectRes = await callBridge('POST', '/internal/guilds/intersect', {
        body: {
          userId: sess.user.id,
          userGuilds: sess.userGuilds
        }
      });

      return sendJson(res, 200, {
        authenticated: true,
        csrfToken: sess.csrfToken,
        user: sess.user,
        isInstanceOwner: !!intersectRes.data?.isInstanceOwner,
        managedGuilds: intersectRes.data?.managedGuilds || [],
        invitableGuilds: intersectRes.data?.invitableGuilds || []
      });
    } catch (err) {
      return sendJson(res, 502, { error: `Bot CoreBridge unreachable: ${err.message}` });
    }
  }

  return false;
}

module.exports = {
  handleDashboardAuth,
  isDashboardOAuthState,
  processDashboardCallback,
  getSession,
  requireAuth,
  sendJson
};
