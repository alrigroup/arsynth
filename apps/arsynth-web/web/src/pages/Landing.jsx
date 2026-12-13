/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

import React, { useRef } from 'react';

import { LEGAL_UI_COPY } from '../legal/legalData.js';

export default function Landing({ onNavigate, onManageCookies }) {
  const legal = LEGAL_UI_COPY.en.footer;
  const videoRef = useRef(null);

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
            <span className="logo-badge">SOVEREIGN FRAMEWORK</span>
          </div>
          <div className="nav-links">
            <a href="#philosophy">Philosophy</a>
            <a href="#architecture">Architecture</a>
            <a href="#comparison">Comparison</a>
            <a href="#plugins">Plugins</a>
            <a href="https://github.com/alrigroup/arsynth" target="_blank" rel="noopener noreferrer">GitHub</a>
            <a href="/dashboard" className="nav-dash-pill">Dashboard →</a>
          </div>
        </nav>
      </header>

      <main>
        {/* REFINED FIXED HERO SECTION */}
        <section id="hero-section">
          {/* Precision Corner Viewport Brackets */}
          <div className="corner-bracket bracket-tl"></div>
          <div className="corner-bracket bracket-tr"></div>
          <div className="corner-bracket bracket-bl"></div>
          <div className="corner-bracket bracket-br"></div>

          {/* Background Looping Video Canvas */}
          <div className="hero-video-container">
            <video
              ref={videoRef}
              id="hero-video"
              src="/assets/banner.mp4"
              autoPlay
              loop
              muted
              playsInline
            />
            <div id="hero-stage-overlay"></div>
          </div>

          {/* Central Bottom Content Wrapper */}
          <div className="hero-content">
            <div className="hero-scrim"></div>

            <h1 className="hero-title">
              <span className="title-lead">Stop Renting Bots.</span>
              <span className="title-sub">Engineer Your Sovereign Hub.</span>
            </h1>

            <p className="hero-desc">
              An open-source microkernel runtime and anti-alt gatekeeper built for Discord communities,
              enterprises, and developers that demand full ownership of their infrastructure.
            </p>

            <div className="hero-cta">
              <a href="#quickstart" className="btn btn-primary">
                <span>Get Started with ARSynth</span>
                <span>→</span>
              </a>
              <a
                href="https://github.com/alrigroup/arsynth"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
              >
                <span>Explore Source Code</span>
                <span>↗</span>
              </a>
            </div>

            {/* Trust Badge */}
            <div className="hero-trust-badge">
              <span className="trust-pill">OPEN-SOURCE</span>
              <span>// 🛡️ Built for teams that cannot afford black-box failure.</span>
            </div>

            <a href="#philosophy" className="scroll-discover">
              <span>SCROLL TO DISCOVER</span>
              <span>↓</span>
            </a>
          </div>
        </section>

        {/* METRICS STRIP */}
        <section className="metrics-strip">
          <div className="metrics-grid">
            <div>
              <div className="metric-item-val">100%</div>
              <div className="metric-item-lbl">Open-Source &amp; Auditable</div>
            </div>
            <div>
              <div className="metric-item-val">0 C++</div>
              <div className="metric-item-lbl">Zero Native Build Failures</div>
            </div>
            <div>
              <div className="metric-item-val">sql.js</div>
              <div className="metric-item-lbl">Deterministic WASM SQLite</div>
            </div>
            <div>
              <div className="metric-item-val">ARWE</div>
              <div className="metric-item-lbl">Memory Container Zero-Disk I/O</div>
            </div>
          </div>
        </section>

        {/* PHILOSOPHY: FRAMEWORK VS COMMERCIAL BOTS */}
        <section id="philosophy" className="section-wrapper">
          <span className="section-eyebrow">The Architectural Paradigm Shift</span>
          <div className="section-header">
            <h2>Why build on a framework instead of renting a bot?</h2>
            <p>
              Corporate servers and gaming communities are frequently held hostage by multi-tenant SaaS bots.
              When closed providers suffer outages, data breaches, or arbitrary Discord bans, you lose your operational hub.
            </p>
          </div>

          <div className="comparison-grid" id="comparison">
            {/* Traditional Commercial Bots */}
            <div className="comparison-card card-flawed">
              <span className="comparison-tag">Traditional SaaS Bots</span>
              <h3 style={{ fontSize: '1.35rem', color: '#fff', marginBottom: '0.5rem' }}>The Black-Box Trap</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                Charge recurring subscriptions for basic ticket management and audit logs while storing your members' telemetry on unknown servers.
              </p>
              <ul className="comparison-list">
                <li><span className="icon-cross">✕</span> Closed proprietary code — zero visibility into background data collectors.</li>
                <li><span className="icon-cross">✕</span> Shared Discord rate limits alongside thousands of noisy foreign servers.</li>
                <li><span className="icon-cross">✕</span> Recurring tier paywalls required to customize embeds, permissions, and roles.</li>
                <li><span className="icon-cross">✕</span> Impossible to extend with custom enterprise logic or internal APIs.</li>
              </ul>
            </div>

            {/* ARSynth Sovereign Framework */}
            <div className="comparison-card card-sovereign">
              <span className="comparison-tag">ARSynth Framework</span>
              <h3 style={{ fontSize: '1.35rem', color: '#fff', marginBottom: '0.5rem' }}>Total Technical Sovereignty</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                Your code, your relational database, and your bot tokens run exclusively under your own infrastructure with plugin-based extensibility.
              </p>
              <ul className="comparison-list">
                <li><span className="icon-check">✓</span> <strong>100% Free &amp; Open-Source</strong>: Governed under clean ALRI engineering standards.</li>
                <li><span className="icon-check">✓</span> <strong>Decoupled Microkernel</strong>: Build custom plugins tailored to your exact workflows.</li>
                <li><span className="icon-check">✓</span> <strong>Cryptographic Privacy (GDPR/LGPD)</strong>: HMAC-SHA256 IP hashing with a private pepper.</li>
                <li><span className="icon-check">✓</span> <strong>Cross-Platform WASM</strong>: SQLite runs in WebAssembly without native node-gyp builds.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* TECHNICAL ARSENAL (CORE PILLARS) */}
        <section id="architecture" className="section-wrapper">
          <span className="section-eyebrow">Core Engineering</span>
          <div className="section-header">
            <h2>Architected for long-term production resilience</h2>
            <p>
              Built following ALRI Development's strict engineering mandates: privilege separation,
              constant-time cryptographic safety, and zero unnecessary runtime bloat.
            </p>
          </div>

          <div className="arsenal-grid">
            <div className="arsenal-card">
              <div className="arsenal-icon-box">🛡️</div>
              <h3>Zero-Trust Anti-Alt Gatekeeper</h3>
              <p>
                An advanced Double Counter alternative. Combines Cloudflare threat intelligence, ProxyCheck.io heuristics,
                and client-side hardware canvas fingerprinting to detect alts while protecting member privacy.
              </p>
            </div>

            <div className="arsenal-card">
              <div className="arsenal-icon-box">🧩</div>
              <h3>Sandboxed Plugin Runtime</h3>
              <p>
                Event listeners and slash commands are dynamically isolated through the formal <code>PluginAPI</code>.
                Automatic error containment and mandatory cleanup in <code>onUnload</code> guarantee zero memory leaks.
              </p>
            </div>

            <div className="arsenal-card">
              <div className="arsenal-icon-box">⚡</div>
              <h3>ARWE Memory Containers</h3>
              <p>
                The member verification portal compiles into native <code>.arweb</code> binary containers served directly
                from physical RAM through the ALRI Web Engine with zero disk I/O on request time.
              </p>
            </div>

            <div className="arsenal-card">
              <div className="arsenal-icon-box">💾</div>
              <h3>Embedded WASM SQLite</h3>
              <p>
                Zero-native-dependency persistence using <code>sql.js</code>. Eliminates C++ compiler failures across
                Linux, macOS, and Windows with atomic buffer flushes to local disk.
              </p>
            </div>

            <div className="arsenal-card">
              <div className="arsenal-icon-box">📡</div>
              <h3>GitHub Webhook Provisioner</h3>
              <p>
                Automatically routes GitHub pushes, commit lists, and branch updates into dedicated repo channels,
                formatting clean embed summaries and purging raw webhooks.
              </p>
            </div>

            <div className="arsenal-card">
              <div className="arsenal-icon-box">📊</div>
              <h3>Debounced Telemetry Sink</h3>
              <p>
                Asynchronous audit log queue with circuit-breaker protection, buffering up to 8 messages with a 1500ms
                window to safeguard the bot from Discord REST API 429 rate limits.
              </p>
            </div>
          </div>
        </section>

        {/* DEVELOPER EXPERIENCE: BUILD A PLUGIN IN 12 LINES */}
        <section id="plugins" className="section-wrapper">
          <span className="section-eyebrow">Developer Experience</span>
          <div className="section-header">
            <h2>Building custom plugins is this simple</h2>
            <p>
              Developers and community engineers can package new commands, background tasks,
              and event listeners by implementing ARSynth's lifecycle contract.
            </p>
          </div>

          <div className="code-terminal">
            <div className="terminal-header">
              <div className="terminal-dots">
                <div className="terminal-dot" style={{ background: '#ff5f56' }}></div>
                <div className="terminal-dot" style={{ background: '#ffbd2e' }}></div>
                <div className="terminal-dot" style={{ background: '#27c93f' }}></div>
              </div>
              <span className="terminal-title">plugins/custom-notifier/index.js</span>
              <span style={{ fontSize: '0.75rem', color: '#a1a1aa' }}>JavaScript (ES2024)</span>
            </div>
            <pre className="terminal-body">
              <code>
                <span className="comment">{'/* ARSynth Plugin • Isolated Lifecycle Contract */'}&#10;</span>
                <span className="keyword">{'module.exports'}</span> = &#123;&#10;
                {'  '}<span className="property">name</span>: <span className="string">'custom-notifier'</span>,&#10;&#10;
                {'  '}<span className="keyword">async</span> <span className="function">onLoad</span>(api) &#123;&#10;
                {'    '}api.<span className="function">log</span>(<span className="string">'info'</span>, <span className="string">'Custom notifier loaded!'</span>);&#10;&#10;
                {'    '}api.<span className="function">registerCommand</span>(<span className="string">'pingcustom'</span>, <span className="keyword">async</span> (message) =&gt; &#123;&#10;
                {'      '}<span className="keyword">await</span> message.<span className="function">reply</span>(<span className="string">'📡 Sovereign Pong from ARSynth!'</span>);&#10;
                {'    '}&#125;, &#123; <span className="property">description</span>: <span className="string">'Custom bot heartbeat command'</span> &#125;);&#10;
                {'  '}&#125;,&#10;&#10;
                {'  '}<span className="keyword">async</span> <span className="function">onUnload</span>(api) &#123;&#10;
                {'    '}api.<span className="function">log</span>(<span className="string">'info'</span>, <span className="string">'Cleaning intervals and unloading plugin...'</span>);&#10;
                {'  '}&#125;&#10;
                &#125;;
              </code>
            </pre>
          </div>
        </section>

        {/* QUICKSTART & CALL TO ACTION */}
        <section id="quickstart" className="section-wrapper">
          <div className="get-started-box">
            <span className="section-eyebrow">Deploy in Minutes</span>
            <h2>Launch your sovereign bot hub today</h2>
            <p>
              Clone the repository, install pure dependencies without compilers, and take complete control
              over your Discord community's automation.
            </p>

            <div
              style={{
                background: 'rgba(0, 0, 0, 0.45)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '1rem 1.4rem',
                maxWidth: '650px',
                margin: '0 auto 2.2rem',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.85rem',
                textAlign: 'left',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <span style={{ color: '#ffffff' }}>$ git clone https://github.com/alrigroup/arsynth.git &amp;&amp; cd arsynth &amp;&amp; npm install</span>
              <span style={{ color: 'var(--text-dim)', fontSize: '0.72rem' }}>Terminal</span>
            </div>

            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <a href="https://github.com/alrigroup/arsynth" target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                <span>Access on GitHub</span>
                <span>↗</span>
              </a>
              <a href="/verify" className="btn btn-secondary">
                <span>Test Gatekeeper Portal</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Corporate Footer */}
      <footer>
        <div className="footer-content">
          <div className="footer-brand">
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
              <picture>
                <source media="(prefers-color-scheme: dark)" srcSet="https://cdn.alrigroup.com/alridev_short-v-white.png" />
                <source media="(prefers-color-scheme: light)" srcSet="https://cdn.alrigroup.com/alridev_short-v-black.png" />
                <img
                  src="https://cdn.alrigroup.com/alridev_short-v-white.png"
                  alt="ALRI Development Logo"
                  style={{
                    height: '64px',
                    width: 'auto',
                    objectFit: 'contain',
                    filter: 'drop-shadow(0 4px 14px rgba(0, 0, 0, 0.6))'
                  }}
                />
              </picture>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <h4 style={{ fontSize: '1.35rem', fontFamily: 'var(--font-heading)', color: '#fff', margin: 0 }}>ARSYNTH</h4>
                  <span className="logo-badge" style={{ fontSize: '0.62rem', padding: '0.12rem 0.45rem' }}>SOVEREIGN</span>
                </div>
                <span
                  style={{
                    display: 'block',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.68rem',
                    letterSpacing: '0.08em',
                    color: 'var(--text-dim)',
                    textTransform: 'uppercase',
                    marginTop: '0.25rem'
                  }}
                >
                  ALRI DEVELOPMENT • SOFTWARE &amp; SYSTEMS
                </span>
              </div>
            </div>

            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', maxWidth: '400px', lineHeight: 1.6, marginBottom: '1.5rem' }}>
              The sovereign, open-source bot orchestration framework, anti-alt gatekeeper, and modular plugin runtime for Discord in the ALRIOS ecosystem.
            </p>

            <a
              href="https://alrigroup.com"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              style={{
                padding: '0.48rem 1rem',
                fontSize: '0.78rem',
                fontFamily: 'var(--font-mono)',
                borderRadius: '6px'
              }}
            >
              <span>VISIT ALRI GROUP HOLDING</span>
              <span style={{ fontSize: '0.7rem' }}>↗</span>
            </a>
          </div>

          <div className="footer-columns">
            <div className="footer-col">
              <h5>Navigation</h5>
              <ul>
                <li><a href="#hero-section">Home</a></li>
                <li><a href="#philosophy">Philosophy</a></li>
                <li><a href="#architecture">Architecture</a></li>
                <li><a href="#plugins">Plugins</a></li>
              </ul>
            </div>

            <div className="footer-col">
              <h5>Ecosystem</h5>
              <ul>
                <li><a href="/verify">Gatekeeper Portal</a></li>
                <li><a href="https://alrigroup.com" target="_blank" rel="noopener noreferrer">ALRI Group</a></li>
                <li><a href="https://github.com/alrigroup/alrios" target="_blank" rel="noopener noreferrer">ALRIOS Core</a></li>
                <li><a href="https://github.com/alrigroup/arwe" target="_blank" rel="noopener noreferrer">ARWE Engine</a></li>
              </ul>
            </div>

            <div className="footer-col">
              <h5>Source &amp; Licenses</h5>
              <ul>
                <li><a href="https://github.com/alrigroup/arsynth" target="_blank" rel="noopener noreferrer">GitHub Repository</a></li>
                <li><a href="https://github.com/alrigroup/licenses" target="_blank" rel="noopener noreferrer">ARGLR License</a></li>
                <li><a href="https://github.com/alrigroup/arsynth/blob/main/DOCS.md" target="_blank" rel="noopener noreferrer">Technical Manual</a></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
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
          <span className="font-mono">ARSYNTH RUNTIME v0.3.00</span>
        </div>
      </footer>
    </>
  );
}
