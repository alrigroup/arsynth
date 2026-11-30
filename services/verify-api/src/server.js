/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

const http = require('http');
const url = require('url');
const crypto = require('crypto');
const net = require('net');
const path = require('path');
const fs = require('fs');
const { checkVpn } = require('./services/vpnCheck');
const { handleDashboardAuth, isDashboardOAuthState, processDashboardCallback } = require('./services/dashboardAuth');
const { handleDashboardProxy } = require('./services/dashboardProxy');

// Carrega variáveis de ambiente (.env local ou raiz)
const rootEnvPath = path.resolve(__dirname, '../../../.env');
if (fs.existsSync(rootEnvPath)) {
  require('dotenv').config({ path: rootEnvPath });
} else {
  require('dotenv').config();
}

const PORT = parseInt(process.env.VERIFY_API_PORT || '3052', 10);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4'
};

/**
 * Serve arquivos estáticos de assets com suporte a HTTP Range (Streaming)
 */
function serveStaticAsset(req, res, pathname) {
  const cleanPath = pathname.startsWith('/assets/') ? pathname.replace(/^\/assets\/?/, '') : pathname.replace(/^\//, '');
  const baseCandidates = [
    path.resolve(__dirname, '../../../apps/arsynth-web/web/assets'),
    '/opt/alrios/arcore/programfiles/arsynth.web/web/assets'
  ];

  let filePath = null;
  for (const base of baseCandidates) {
    const candidate = path.resolve(base, cleanPath);
    if (candidate.startsWith(base + path.sep)) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        filePath = candidate;
        break;
      }
    }
  }

  if (!filePath) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('Asset not found');
  }

  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  // Suporte a Range Request (necessário para vídeo mp4 no browser)
  const range = req.headers.range;
  if (range && ext === '.mp4') {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
    const chunksize = end - start + 1;

    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': contentType
    });

    if (req.method === 'HEAD') return res.end();
    const stream = fs.createReadStream(filePath, { start, end });
    return stream.pipe(res);
  }

  res.writeHead(200, {
    'Accept-Ranges': 'bytes',
    'Content-Length': stat.size,
    'Content-Type': contentType,
    'Cache-Control': 'public, max-age=86400'
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(filePath).pipe(res);
}
const DEFAULT_SECRET = 'alri-dev-synth-insecure-secret-replace-in-env';
const PEPPER = process.env.VERIFY_SECRET_PEPPER || DEFAULT_SECRET;
const WEBHOOK_SECRET = process.env.VERIFY_INTERNAL_SECRET || DEFAULT_SECRET;
const WEB_URL = process.env.SYNTH_WEB_URL || 'https://arsynth.alrigroup.com';
const API_URL = process.env.SYNTH_API_URL || 'http://localhost:3052';
const BOT_WEBHOOK_URL = process.env.BOT_INTERNAL_WEBHOOK_URL || 'http://127.0.0.1:3051/api/verify/complete';

const CLIENT_ID = process.env.DISCORD_CLIENT_ID || '';
const CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET || '';
const REDIRECT_URI = `${API_URL}/auth/callback`;

/**
 * Valida o token de sessão assinado pelo bot
 */
function verifySessionToken(token) {
  try {
    const raw = Buffer.from(token, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw);
    const { u, g, t, n, s } = parsed;

    if (!u || !g || !t || !n || !s) return null;

    // Checagem de expiração (7 minutos)
    if (Date.now() - t > 7 * 60 * 1000) return null;

    const payload = JSON.stringify({ u, g, t, n });
    const expectedSig = crypto.createHmac('sha256', PEPPER).update(payload).digest('hex');

    const bufA = Buffer.from(s);
    const bufB = Buffer.from(expectedSig);
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      return null;
    }

    return { userId: u, guildId: g, timestamp: t };
  } catch (_) {
    return null;
  }
}

/**
 * Extrai o IP público real da requisição
 */
function extractClientIp(req) {
  const cfIp = req.headers['cf-connecting-ip'];
  if (cfIp) return cfIp.trim();

  const xff = req.headers['x-forwarded-for'];
  if (xff) {
    const ips = xff.split(',');
    return ips[0].trim();
  }

  const rawIp = req.socket.remoteAddress || '127.0.0.1';
  return rawIp.replace(/^::ffff:/, '');
}

const server = http.createServer(async (req, res) => {
  try {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const clientIp = extractClientIp(req);
  console.log('[verify-api] INCOMING REQUEST:', req.method, pathname);

  // Endpoint de integridade
  if ((pathname === '/health' || pathname === '/api/health') && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: 'ok', service: 'synth-verify-api', engine: 'ARSYNTH' }));
  }

  // Rotas do Sovereign Web Dashboard (BFF Auth + Proxy)
  if (pathname.startsWith('/api/dashboard/')) {
    const authHandled = await handleDashboardAuth(req, res, pathname, parsedUrl, {
      WEB_URL,
      API_URL,
      CLIENT_ID,
      CLIENT_SECRET
    });
    if (authHandled !== false) return;

    const proxyHandled = await handleDashboardProxy(req, res, pathname, parsedUrl);
    if (proxyHandled !== false) return;

    res.writeHead(404, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: 'Dashboard route not found' }));
  }

  // Assets de mídia e recursos estáticos (vídeos, imagens, scripts adicionais)
  if ((pathname.startsWith('/assets/') || pathname.endsWith('.mp4') || pathname.endsWith('.webp') || pathname.endsWith('.png') || pathname.endsWith('.js') || pathname.endsWith('.css')) && (req.method === 'GET' || req.method === 'HEAD')) {
    return serveStaticAsset(req, res, pathname);
  }

  // Início do fluxo de autenticação: /auth/start ou /api/auth/start
  if ((pathname === '/auth/start' || pathname === '/api/auth/start') && req.method === 'GET') {
    const sessionToken = parsedUrl.query.session;
    const fingerprint = parsedUrl.query.fp || 'unknown';

    if (!sessionToken) {
      res.writeHead(302, { Location: `${WEB_URL}/verify?status=error&error=Sessão+não+informada` });
      return res.end();
    }

    const sessionData = verifySessionToken(sessionToken);
    if (!sessionData) {
      res.writeHead(302, { Location: `${WEB_URL}/verify?status=error&error=Sessão+expirada+ou+inválida` });
      return res.end();
    }

    // Checagem de VPN / Proxy
    const vpnResult = await checkVpn(clientIp, req.headers);
    if (vpnResult.isVpn) {
      res.writeHead(302, { Location: `${WEB_URL}/verify?status=vpn_blocked` });
      return res.end();
    }

    // Se o Client ID não estiver configurado no .env, alerta amigável
    if (!CLIENT_ID || !CLIENT_SECRET) {
      res.writeHead(302, { Location: `${WEB_URL}/verify?status=error&error=DISCORD_CLIENT_ID+ou+SECRET+não+configurados+no+servidor` });
      return res.end();
    }

    // Constrói estado seguro para o OAuth2
    const statePayload = {
      s: sessionToken,
      fp: fingerprint,
      ip: clientIp,
      t: Date.now()
    };
    const state = Buffer.from(JSON.stringify(statePayload)).toString('base64url');

    // Escopos do OAuth2: identify + guilds + guilds.join + connections
    const oauthScopes = process.env.DISCORD_OAUTH_SCOPES || 'identify guilds guilds.join connections';
    const discordAuthUrl = `https://discord.com/oauth2/authorize?client_id=${CLIENT_ID}&response_type=code&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&scope=${encodeURIComponent(oauthScopes)}&state=${state}`;

    res.writeHead(302, { Location: discordAuthUrl });
    return res.end();
  }

  // Callback oficial do Discord OAuth2: /auth/callback ou /api/auth/callback
  if ((pathname === '/auth/callback' || pathname === '/api/auth/callback') && (req.method === 'GET' || req.method === 'HEAD')) {
    if (req.method === 'HEAD') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end();
    }
    const code = parsedUrl.query.code;
    const state = parsedUrl.query.state;
    const discordError = parsedUrl.query.error;

    if (state && (isDashboardOAuthState(state) || String(state).startsWith('dash_'))) {
      return processDashboardCallback(req, res, parsedUrl, {
        WEB_URL,
        API_URL,
        CLIENT_ID,
        CLIENT_SECRET
      });
    }

    if (discordError) {
      res.writeHead(302, { Location: `${WEB_URL}/verify?status=error&error=Autorização+cancelada+no+Discord` });
      return res.end();
    }

    if (!code || !state) {
      res.writeHead(302, { Location: `${WEB_URL}/verify?status=error&error=Código+ou+estado+ausente` });
      return res.end();
    }

    let parsedState;
    try {
      parsedState = JSON.parse(Buffer.from(state, 'base64url').toString('utf8'));
    } catch (_) {
      res.writeHead(302, { Location: `${WEB_URL}/verify?status=error&error=Estado+de+sessão+corrompido` });
      return res.end();
    }

    const sessionData = verifySessionToken(parsedState.s);
    if (!sessionData) {
      res.writeHead(302, { Location: `${WEB_URL}/verify?status=error&error=Sessão+expirada` });
      return res.end();
    }

    try {
      // 1. Troca o código por access_token no Discord
      const tokenResponse = await fetch('https://discord.com/api/v10/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: CLIENT_ID,
          client_secret: CLIENT_SECRET,
          grant_type: 'authorization_code',
          code: code,
          redirect_uri: REDIRECT_URI
        })
      });

      if (!tokenResponse.ok) {
        const errText = await tokenResponse.text();
        console.error('[verify-api] Token exchange failed:', errText);
        res.writeHead(302, { Location: `${WEB_URL}/verify?status=error&error=Falha+ao+autenticar+no+Discord` });
        return res.end();
      }

      const tokenData = await tokenResponse.json();

      // 2. Consulta o perfil do usuário
      const userResponse = await fetch('https://discord.com/api/v10/users/@me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` }
      });

      if (!userResponse.ok) {
        res.writeHead(302, { Location: `${WEB_URL}/verify?status=error&error=Falha+ao+obter+perfil+do+Discord` });
        return res.end();
      }

      const discordUser = await userResponse.json();

      // 3. Validação de Integridade: O usuário logado deve ser o mesmo que solicitou no Discord
      if (discordUser.id !== sessionData.userId) {
        res.writeHead(302, { Location: `${WEB_URL}/verify?status=error&error=A+conta+autorizada+não+coincide+com+o+usuário+que+solicitou` });
        return res.end();
      }

      // 4. Coleta detalhada de Guilds e Conexões do Usuário
      let guildsCount = 0;
      let userConnections = [];
      let guildsData = [];
      try {
        const [guildsRes, connRes] = await Promise.all([
          fetch('https://discord.com/api/v10/users/@me/guilds', { headers: { Authorization: `Bearer ${tokenData.access_token}` } }).catch(() => null),
          fetch('https://discord.com/api/v10/users/@me/connections', { headers: { Authorization: `Bearer ${tokenData.access_token}` } }).catch(() => null)
        ]);

        if (guildsRes && guildsRes.ok) {
          const guildsList = await guildsRes.json();
          if (Array.isArray(guildsList)) {
            guildsCount = guildsList.length;
            guildsData = guildsList.map(g => ({
              id: g.id,
              name: g.name,
              owner: g.owner,
              permissions: g.permissions
            }));
          }
        }

        if (connRes && connRes.ok) {
          const rawConns = await connRes.json();
          if (Array.isArray(rawConns)) {
            userConnections = rawConns.map(c => ({ type: c.type, name: c.name, verified: c.verified }));
          }
        }
      } catch (_) {}

      // 5. Geolocalização e Informações de Rede/Dispositivo
      const userAgent = req.headers['user-agent'] || 'Unknown Client';
      const geoCountry = req.headers['cf-ipcountry'] || null;
      const geoCity = req.headers['cf-ipcity'] || null;
      const ispOperator = req.headers['cf-connecting-ip'] ? 'Cloudflare Proxy' : null;

      // 6. Gera hash anônimo do IP via HMAC-SHA256
      const ipHash = crypto.createHmac('sha256', PEPPER).update(clientIp).digest('hex');

      // 7. Despacha evento de verificação via Webhook interno para o Bot Synth
      const webhookPayload = JSON.stringify({
        guildId: sessionData.guildId,
        userId: discordUser.id,
        ipHash: ipHash,
        userIp: clientIp,
        geoCountry: geoCountry,
        geoCity: geoCity,
        ispOperator: ispOperator,
        userAgent: userAgent,
        fingerprintHash: parsedState.fp || null,
        vpnDetected: false,
        accessToken: tokenData.access_token || null,
        refreshToken: tokenData.refresh_token || null,
        userConnections: userConnections,
        guildsCount: guildsCount,
        guildsData: guildsData
      });

      const signature = crypto.createHmac('sha256', WEBHOOK_SECRET).update(webhookPayload).digest('hex');

      const botRes = await fetch(BOT_WEBHOOK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-ALRI-Signature': signature
        },
        body: webhookPayload
      });

      if (!botRes.ok) {
        console.error('[verify-api] Bot webhook returned status:', botRes.status);
      }

      // Redireciona para tela de sucesso
      res.writeHead(302, { Location: `${WEB_URL}/verify?status=success` });
      return res.end();

    } catch (err) {
      console.error('[verify-api] Processing exception:', err);
      res.writeHead(302, { Location: `${WEB_URL}/verify?status=error&error=Erro+interno+no+servidor+de+verificação` });
      return res.end();
    }
  }

  // Rota não encontrada
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Endpoint not found' }));
  } catch (err) {
    console.error('[verify-api] Unhandled request error:', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Internal server error' }));
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

server.listen(PORT, process.env.HOST || '127.0.0.1', () => {
  console.log(`[ARSYNTH] Verification API running on port ${PORT}`);
  console.log(`[ARSYNTH] Redirect URI: ${REDIRECT_URI}`);
  console.log(`[ARSYNTH] Web Portal: ${WEB_URL}`);
  registerWithArws();
});

/**
 * Registra dinamicamente as rotas /api/* e /assets/* no Gateway ARWS (Porta 9500)
 */
function registerWithArws() {
  const socket = net.createConnection({ host: '127.0.0.1', port: 9500 }, () => {
    // 1. Rota da API
    const p1 = `arsynth-api /api/* * arsynth.alrigroup.com production proxy=http://127.0.0.1:${PORT} type=proxy\0`;
    const b1 = Buffer.from(p1, 'utf8');
    const h1 = Buffer.alloc(5);
    h1.writeUInt32BE(b1.length, 0);
    h1.writeUInt8(1, 4); // IPC_REGISTER = 1
    socket.write(Buffer.concat([h1, b1]));

    // 2. Rota de Assets e Mídias
    const p2 = `arsynth-assets /assets/* * arsynth.alrigroup.com production proxy=http://127.0.0.1:${PORT} type=proxy\0`;
    const b2 = Buffer.from(p2, 'utf8');
    const h2 = Buffer.alloc(5);
    h2.writeUInt32BE(b2.length, 0);
    h2.writeUInt8(1, 4); // IPC_REGISTER = 1
    socket.write(Buffer.concat([h2, b2]));
  });

  socket.on('data', () => {
    console.log('[ARSYNTH] Successfully registered /api/* and /assets/* on ARWS gateway:9500');
  });

  socket.on('error', err => {
    console.warn(`[ARSYNTH] ARWS registration notice: ${err.message}`);
  });

  socket.on('close', () => {
    setTimeout(registerWithArws, 5000);
  });
}
