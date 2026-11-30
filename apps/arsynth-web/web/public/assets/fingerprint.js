/**
 * Client-Side Hardware & Canvas Fingerprinting
 * ALRI Development • ARSYNTH Security Engine
 */
async function getDeviceFingerprint() {
  try {
    const components = [];

    // 1. Resolução de tela e profundidade de cor
    components.push(`${screen.width}x${screen.height}x${screen.colorDepth}`);
    components.push(Intl.DateTimeFormat().resolvedOptions().timeZone || '');
    components.push(navigator.language || '');
    components.push(navigator.hardwareConcurrency || '');

    // 2. WebGL Renderer & Vendor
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

    // 3. Canvas 2D Hash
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

    // Gera hash SHA-256 via Web Crypto API nativa do browser
    const rawString = components.join('###');
    const msgUint8 = new TextEncoder().encode(rawString);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (e) {
    return 'unsupported_fp';
  }
}

window.getDeviceFingerprint = getDeviceFingerprint;
