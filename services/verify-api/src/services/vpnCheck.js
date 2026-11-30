/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

const ipCache = new Map();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas

/**
 * Valida se o IP é privado/local
 */
function isPrivateIp(ip) {
  if (!ip) return true;
  return (
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    ip.startsWith('172.16.') ||
    ip.startsWith('fc00:') ||
    ip.startsWith('fe80:')
  );
}

/**
 * Checa VPN/Proxy via Headers do Cloudflare e API ProxyCheck.io
 */
async function checkVpn(ip, headers = {}) {
  // Ignora IPs de desenvolvimento local
  if (isPrivateIp(ip)) {
    return { isVpn: false, provider: 'local', reason: 'private_ip' };
  }

  // 1. Verificação via Headers Cloudflare
  const cfCountry = headers['cf-ipcountry'];
  const cfThreatScore = parseInt(headers['cf-threat-score'] || '0', 10);

  // 'T1' indica tráfego da rede Tor no Cloudflare
  if (cfCountry === 'T1' || cfThreatScore > 40) {
    return { isVpn: true, provider: 'cloudflare_threat', country: cfCountry };
  }

  // 2. Cache em memória (evita chamadas redundantes para o mesmo IP)
  const cached = ipCache.get(ip);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.result;
  }

  const apiKey = process.env.PROXYCHECK_API_KEY;
  if (!apiKey) {
    // Sem chave do ProxyCheck, confia na análise de headers
    const result = { isVpn: false, provider: 'headers_only' };
    ipCache.set(ip, { timestamp: Date.now(), result });
    return result;
  }

  // 3. Consulta à API ProxyCheck.io
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);

    const url = `https://proxycheck.io/v2/${encodeURIComponent(ip)}?key=${apiKey}&vpn=1&asn=1`;
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      return { isVpn: false, provider: 'proxycheck_error', status: response.status };
    }

    const data = await response.json();
    if (data.status === 'ok' && data[ip]) {
      const info = data[ip];
      const isProxyOrVpn = info.proxy === 'yes';

      const result = {
        isVpn: isProxyOrVpn,
        provider: 'proxycheck',
        type: info.type || 'unknown',
        operator: info.operator?.name || null,
        country: info.isocode || null
      };

      if (ipCache.size >= 10000) {
        const oldestKey = ipCache.keys().next().value;
        if (oldestKey !== undefined) ipCache.delete(oldestKey);
      }
      ipCache.set(ip, { timestamp: Date.now(), result });
      return result;
    }

    return { isVpn: false, provider: 'proxycheck_fallback' };
  } catch (err) {
    // Falha limpa em caso de timeout de rede para não travar o usuário
    return { isVpn: false, provider: 'proxycheck_timeout', error: err.message };
  }
}

module.exports = {
  checkVpn,
  isPrivateIp
};
