/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

import React, { useState, useEffect } from 'react';

async function computeDeviceFingerprint() {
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

import { LEGAL_UI_COPY } from '../legal/legalData.js';

export default function Verify({ onNavigate, onManageCookies }) {
  const legal = LEGAL_UI_COPY.en.footer;
  const [session, setSession] = useState('');
  const [status, setStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [fingerprint, setFingerprint] = useState('');
  const [fpStatus, setFpStatus] = useState('Analyzing...');
  const [isRedirecting, setIsRedirecting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const s = params.get('session');
    const st = params.get('status');
    const err = params.get('error');

    if (s) setSession(s);
    if (st) setStatus(st);
    if (err) setErrorMsg(decodeURIComponent(err));

    // Executa o fingerprint de hardware
    computeDeviceFingerprint().then(fp => {
      setFingerprint(fp);
      setFpStatus('Secured');
    });
  }, []);

  const handleAuthorize = () => {
    if (!session) return;
    setIsRedirecting(true);
    window.location.href = `/api/auth/start?session=${encodeURIComponent(session)}&fp=${encodeURIComponent(fingerprint)}`;
  };

  return (
    <>
      {/* Floating Capsule Navbar */}
      <header>
        <nav className="nav-capsule" aria-label="Primary navigation">
          <div className="logo-wrapper">
            <img
              src="/assets/arsynth-avatar.webp"
              alt="ARSynth Mascot"
              style={{
                height: '28px',
                width: '28px',
                objectFit: 'cover',
                borderRadius: '6px',
                filter: 'drop-shadow(0 0 10px rgba(255, 255, 255, 0.35))'
              }}
            />
            <a href="/" className="logo-brand">ARSYNTH</a>
            <span className="logo-badge">GATEKEEPER</span>
          </div>
          <a href="/" style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 500 }}>
            ← Back to Overview
          </a>
        </nav>
      </header>

      {/* Precision Corner Viewport Brackets */}
      <div className="corner-bracket bracket-tl"></div>
      <div className="corner-bracket bracket-tr"></div>
      <div className="corner-bracket bracket-bl"></div>
      <div className="corner-bracket bracket-br"></div>

      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '85vh', padding: '2rem 1rem' }}>
        <div className="verify-container">

          {/* STATE: SUCCESS */}
          {status === 'success' && (
            <div className="verify-card">
              <div
                className="verify-icon-circle"
                style={{
                  background: 'rgba(0, 255, 136, 0.08)',
                  border: '1px solid rgba(0, 255, 136, 0.3)',
                  color: 'var(--accent-green)'
                }}
              >
                ✓
              </div>
              <h2 className="verify-title">
                Verification Complete<br />
                <span className="verify-title-sub">Access Granted</span>
              </h2>
              <p className="verify-desc">
                Your Discord account was successfully authenticated by the ARSynth Gatekeeper. Your verified member role has been issued on the server.
              </p>
              <div className="status-box">
                <div className="status-line">
                  <span className="status-label">Gatekeeper Status:</span>
                  <span className="status-value" style={{ color: 'var(--accent-green)' }}>VERIFIED &amp; APPROVED</span>
                </div>
                <div className="status-line">
                  <span className="status-label">Channel Permissions:</span>
                  <span className="status-value">UNLOCKED</span>
                </div>
                <div className="status-line">
                  <span className="status-label">Encryption:</span>
                  <span className="status-value">HMAC-SHA256 (ANONYMOUS)</span>
                </div>
              </div>
              <a
                href="https://discord.com/channels/@me"
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center' }}
              >
                <span>Return to Discord</span>
                <span>→</span>
              </a>
            </div>
          )}

          {/* STATE: VPN BLOCKED */}
          {status === 'vpn_blocked' && (
            <div className="verify-card">
              <div
                className="verify-icon-circle"
                style={{
                  background: 'rgba(255, 51, 102, 0.08)',
                  border: '1px solid rgba(255, 51, 102, 0.3)',
                  color: 'var(--accent-red)'
                }}
              >
                ✕
              </div>
              <h2 className="verify-title" style={{ color: 'var(--accent-red)' }}>
                VPN / Proxy Detected<br />
                <span className="verify-title-sub" style={{ color: '#fca5a5' }}>Connection Flagged</span>
              </h2>
              <div className="alert-box">
                To protect community members from automated raids and alternate accounts, verification through anonymous VPNs, Tor exit nodes, or datacenter relays is restricted.
              </div>
              <p className="verify-desc">
                Please disable your VPN, proxy, or iCloud Private Relay and reload this page to complete verification.
              </p>
              <button
                onClick={() => window.location.reload()}
                className="btn btn-secondary"
                style={{ width: '100%', justifyContent: 'center' }}
              >
                <span>Retry Verification</span>
                <span>↻</span>
              </button>
            </div>
          )}

          {/* STATE: EXPIRED / ERROR OR NO SESSION */}
          {(status === 'error' || (!session && status !== 'success' && status !== 'vpn_blocked')) && (
            <div className="verify-card">
              <div
                className="verify-icon-circle"
                style={{
                  background: 'rgba(255, 170, 0, 0.08)',
                  border: '1px solid rgba(255, 170, 0, 0.3)',
                  color: 'var(--accent-amber)'
                }}
              >
                !
              </div>
              <h2 className="verify-title">
                Session Expired<br />
                <span className="verify-title-sub">Invalid Security Nonce</span>
              </h2>
              <p className="verify-desc">
                {errorMsg || 'No verification session token provided. Please use the private link generated by the bot in Discord.'}
              </p>
              <a href="/" className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center' }}>
                <span>Return to Overview</span>
                <span>←</span>
              </a>
            </div>
          )}

          {/* DEFAULT STATE: READY TO VERIFY */}
          {session && !status && (
            <div className="verify-card">
              <div className="verify-avatar-badge">
                <img src="/assets/arsynth-avatar.webp" alt="ARSynth Gatekeeper" />
              </div>

              <h1 className="verify-title">
                Member Verification<br />
                <span className="verify-title-sub">Zero-Trust Gatekeeper</span>
              </h1>

              <p className="verify-desc">
                Authorize your Discord identity to unlock full channel permissions and protect the community from automated attacks.
              </p>

              <div className="status-box">
                <div className="status-line">
                  <span className="status-label">Privacy Standard:</span>
                  <span className="status-value">HMAC-SHA256 (ANONYMOUS)</span>
                </div>
                <div className="status-line">
                  <span className="status-label">Architecture:</span>
                  <span className="status-value">ALRIOS Zero-Trust Gatekeeper</span>
                </div>
                <div className="status-line">
                  <span className="status-label">Hardware Check:</span>
                  <span
                    className="status-value"
                    style={{ color: fingerprint ? 'var(--accent-green)' : 'var(--accent-amber)' }}
                  >
                    {fpStatus}
                  </span>
                </div>
              </div>

              <button
                id="btn-authorize"
                onClick={handleAuthorize}
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center' }}
                disabled={!fingerprint || isRedirecting}
              >
                <span>{isRedirecting ? 'Redirecting to Discord...' : 'Authorize with Discord'}</span>
                <span>→</span>
              </button>

              <p style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: '1.25rem', lineHeight: 1.5 }}>
                🔒 Your IP address is never stored in plain text. HMAC hashing protects identity telemetry in full compliance with GDPR and Discord ToS.
              </p>
            </div>
          )}

        </div>
      </main>

      {/* Corporate Footer */}
      <footer>
        <div className="footer-bottom" style={{ borderTop: 'none', padding: '1rem 0' }}>
          <span>© 2026 ALRI GROUP and its affiliates. All rights reserved.</span>
          <div className="alri-footer-legal">
            <button type="button" className="alri-footer-legal-btn" onClick={() => onNavigate?.('/legal/terms')}>
              {legal.terms}
            </button>
            <button type="button" className="alri-footer-legal-btn" onClick={() => onNavigate?.('/legal/privacy')}>
              {legal.privacy}
            </button>
            <button type="button" className="alri-footer-legal-btn" onClick={() => onNavigate?.('/legal/cookies')}>
              {legal.cookies}
            </button>
            <button type="button" className="alri-footer-legal-btn" onClick={() => onManageCookies?.()}>
              {legal.manage}
            </button>
          </div>
          <span className="font-mono">ARSYNTH GATEKEEPER</span>
        </div>
      </footer>
    </>
  );
}
