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

const DEFAULT_SECRET = 'alri-dev-synth-insecure-secret-replace-in-env';
const BRIDGE_PORT = parseInt(process.env.VERIFY_INTERNAL_PORT || '3051', 10);
const BRIDGE_HOST = process.env.BOT_INTERNAL_HOST || '127.0.0.1';
const WEBHOOK_SECRET = process.env.VERIFY_INTERNAL_SECRET || DEFAULT_SECRET;

let cachedAppId = process.env.DISCORD_CLIENT_ID || '';

function encodeActor(actor) {
  if (!actor || !actor.userId) return '';
  return Buffer.from(JSON.stringify({
    userId: String(actor.userId),
    username: String(actor.username || 'Operator')
  })).toString('base64url');
}

function signRequest(method, reqPath, rawBody = '') {
  const ts = String(Date.now());
  const canonical = `${ts}.${method}.${reqPath}.${rawBody}`;
  const sig = crypto.createHmac('sha256', WEBHOOK_SECRET).update(canonical).digest('hex');
  return { ts, sig };
}

async function callBridge(method, reqPath, { body = null, actor = null, timeoutMs = 15000 } = {}) {
  const upperMethod = String(method || 'GET').toUpperCase();
  const rawBody = body !== null && body !== undefined && upperMethod !== 'GET' && upperMethod !== 'HEAD'
    ? JSON.stringify(body)
    : '';

  const { ts, sig } = signRequest(upperMethod, reqPath, rawBody);
  const headers = {
    'X-ALRI-Timestamp': ts,
    'X-ALRI-Signature': sig
  };
  if (rawBody) {
    headers['Content-Type'] = 'application/json';
    headers['Content-Length'] = Buffer.byteLength(rawBody);
  }
  const actorHeader = encodeActor(actor);
  if (actorHeader) {
    headers['X-ALRI-Actor'] = actorHeader;
  }

  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: BRIDGE_HOST,
        port: BRIDGE_PORT,
        path: reqPath,
        method: upperMethod,
        headers,
        timeout: timeoutMs
      },
      (res) => {
        let chunks = '';
        res.on('data', c => { chunks += c; });
        res.on('end', () => {
          let parsed = null;
          try {
            parsed = chunks ? JSON.parse(chunks) : {};
          } catch (_) {
            parsed = { raw: chunks };
          }
          resolve({ status: res.statusCode || 500, data: parsed });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('Bridge request timed out'));
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (rawBody) req.write(rawBody);
    req.end();
  });
}

function openBridgeStream(reqPath, clientReq, clientRes, actor = null) {
  const { ts, sig } = signRequest('GET', reqPath, '');
  const headers = {
    'X-ALRI-Timestamp': ts,
    'X-ALRI-Signature': sig,
    'Accept': 'text/event-stream'
  };
  const actorHeader = encodeActor(actor);
  if (actorHeader) {
    headers['X-ALRI-Actor'] = actorHeader;
  }

  const upstreamReq = http.request(
    {
      hostname: BRIDGE_HOST,
      port: BRIDGE_PORT,
      path: reqPath,
      method: 'GET',
      headers
    },
    (upstreamRes) => {
      if (upstreamRes.statusCode !== 200) {
        let errBody = '';
        upstreamRes.on('data', c => { errBody += c; });
        upstreamRes.on('end', () => {
          if (!clientRes.headersSent) {
            clientRes.writeHead(upstreamRes.statusCode || 502, { 'Content-Type': 'application/json' });
            clientRes.end(errBody || JSON.stringify({ error: 'Stream rejected by bot bridge' }));
          }
        });
        return;
      }

      clientRes.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no'
      });

      upstreamRes.pipe(clientRes);
    }
  );

  upstreamReq.on('error', (err) => {
    if (!clientRes.headersSent) {
      clientRes.writeHead(502, { 'Content-Type': 'application/json' });
      clientRes.end(JSON.stringify({ error: `Bot bridge offline: ${err.message}` }));
    } else {
      try { clientRes.end(); } catch (_) {}
    }
  });

  clientReq.on('close', () => {
    upstreamReq.destroy();
  });

  upstreamReq.end();
}

async function getEffectiveClientId() {
  if (process.env.DISCORD_CLIENT_ID) {
    return process.env.DISCORD_CLIENT_ID;
  }
  if (cachedAppId) return cachedAppId;
  try {
    const res = await callBridge('GET', '/internal/meta');
    if (res.status === 200 && res.data?.applicationId) {
      cachedAppId = String(res.data.applicationId);
      return cachedAppId;
    }
  } catch (_) {}
  return '';
}

module.exports = {
  callBridge,
  openBridgeStream,
  getEffectiveClientId
};
