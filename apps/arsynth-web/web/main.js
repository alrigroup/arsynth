/**
 * ARSYNTH (Synth) Web Portal Engine & Fingerprint Collector
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 * License: ARGLR
 */

async function getDeviceFingerprint() {
  try {
    const components = [];
    components.push(`${screen.width}x${screen.height}x${screen.colorDepth}`);
    components.push(Intl.DateTimeFormat().resolvedOptions().timeZone || '');
    components.push(navigator.language || '');
    components.push(navigator.hardwareConcurrency || '');

    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (gl) {
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugInfo) {
          components.push(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL));
          components.push(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL));
        }
      }
    } catch (_) {}

    try {
      const canvas2d = document.createElement('canvas');
      canvas2d.width = 200;
      canvas2d.height = 50;
      const ctx = canvas2d.getContext('2d');
      if (ctx) {
        ctx.textBaseline = 'top';
        ctx.font = "14px 'Arial'";
        ctx.fillStyle = '#f60';
        ctx.fillRect(125, 1, 62, 20);
        ctx.fillStyle = '#069';
        ctx.fillText('ALRI-SYNTH-FP, 😃', 2, 15);
        ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
        ctx.fillText('ALRI-SYNTH-FP, 😃', 4, 17);
        components.push(canvas2d.toDataURL());
      }
    } catch (_) {}

    const rawString = components.join('###');
    const msgUint8 = new TextEncoder().encode(rawString);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (e) {
    return 'unsupported_fp';
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const session = urlParams.get('session');
  const status = urlParams.get('status');
  const err = urlParams.get('error');

  const viewLanding = document.getElementById('view-landing');
  const viewVerify = document.getElementById('view-verify');

  // Se tiver sessão, status de verificação ou caminho for /verify, ativa a visualização de verificação
  const isVerify = session || status || err || window.location.pathname.startsWith('/verify');

  if (isVerify && viewLanding && viewVerify) {
    viewLanding.style.display = 'none';
    viewVerify.style.display = 'flex';

    const stateReady = document.getElementById('state-ready');
    const stateSuccess = document.getElementById('state-success');
    const stateVpn = document.getElementById('state-vpn');
    const stateError = document.getElementById('state-error');
    const errorMsg = document.getElementById('error-message');

    if (status === 'success') {
      stateReady.style.display = 'none';
      stateSuccess.style.display = 'block';
      return;
    }

    if (status === 'vpn_blocked') {
      stateReady.style.display = 'none';
      stateVpn.style.display = 'block';
      return;
    }

    if (status === 'error' || err) {
      stateReady.style.display = 'none';
      stateError.style.display = 'block';
      if (err && errorMsg) errorMsg.textContent = decodeURIComponent(err);
      return;
    }

    if (!session) {
      stateReady.style.display = 'none';
      stateError.style.display = 'block';
      if (errorMsg) errorMsg.textContent = 'Nenhuma sessão de verificação foi informada. Acesse o link fornecido pelo bot no Discord.';
      return;
    }

    // Coleta do fingerprint
    const fpStatus = document.getElementById('fp-status');
    const btnAuthorize = document.getElementById('btn-authorize');

    const fp = await getDeviceFingerprint();
    if (fpStatus) {
      fpStatus.textContent = 'Hardware Concluído';
      fpStatus.style.color = 'var(--accent-green)';
    }
    if (btnAuthorize) {
      btnAuthorize.removeAttribute('disabled');
      btnAuthorize.addEventListener('click', () => {
        btnAuthorize.textContent = 'Redirecionando...';
        btnAuthorize.setAttribute('disabled', 'true');
        // Rota oficial da API de verificação no mesmo host
        window.location.href = `/api/auth/start?session=${encodeURIComponent(session)}&fp=${encodeURIComponent(fp)}`;
      });
    }
  } else {
    if (viewLanding) viewLanding.style.display = 'block';
    if (viewVerify) viewVerify.style.display = 'none';
  }
});
