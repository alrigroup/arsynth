/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPluginSDK } from '../sdk/SynthWebSDK';

function formatUptime(sec) {
  const s = Number(sec || 0);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export default function Dashboard() {
  const [publicMeta, setPublicMeta] = useState({ username: 'ARSynth', avatarUrl: '/assets/arsynth-avatar.webp', online: false });
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [session, setSession] = useState(null); // { user, csrfToken, isInstanceOwner, managedGuilds, invitableGuilds }

  const [selectedGuildId, setSelectedGuildId] = useState(() => localStorage.getItem('synth_dash_guild') || '');
  const [bootstrap, setBootstrap] = useState(null);
  const [bootLoading, setBootLoading] = useState(false);

  const [activeTab, setActiveTab] = useState('overview'); // overview | logs | settings | plugins | plugin:<name>
  const [toasts, setToasts] = useState([]);

  // Live SSE Logs & Plugin Events
  const [logs, setLogs] = useState([]);
  const [logFilterLevel, setLogFilterLevel] = useState('all');
  const [logFilterSource, setLogFilterSource] = useState('all');
  const [logSearch, setLogSearch] = useState('');
  const [liveEvents, setLiveEvents] = useState([]);
  const eventSubscribersRef = useRef(new Map()); // pluginName -> Map<eventName, Set<fn>>

  // Core Settings draft
  const [coreDraft, setCoreDraft] = useState({ admin_role: '', prefix: '.', status_text: '', discord_log_channel_id: '' });
  const [savingCore, setSavingCore] = useState(false);

  // Plugin viewport ref
  const pluginViewportRef = useRef(null);

  const pushToast = useCallback((type, message) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts(prev => [...prev.slice(-4), { id, type, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  }, []);

  const toastApi = useRef({
    success: (m) => pushToast('success', m),
    error: (m) => pushToast('error', m),
    info: (m) => pushToast('info', m)
  });

  // 1. Load public bot meta & current OAuth session
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get('auth_error');
    if (err) setAuthError(err);

    Promise.all([
      fetch('/api/dashboard/public-meta').then(r => r.json()).catch(() => null),
      fetch('/api/dashboard/auth/me', { credentials: 'same-origin' }).then(r => r.json()).catch(() => ({ authenticated: false }))
    ]).then(([meta, me]) => {
      if (meta) setPublicMeta(meta);
      if (me && me.authenticated) {
        setSession(me);
        const guilds = me.managedGuilds || [];
        const saved = localStorage.getItem('synth_dash_guild');
        if (saved && guilds.some(g => g.id === saved)) {
          setSelectedGuildId(saved);
        } else if (guilds.length > 0) {
          setSelectedGuildId(guilds[0].id);
        }
      }
      setAuthLoading(false);
    });
  }, []);

  // 2. Load Guild Bootstrap when selectedGuildId changes
  const loadBootstrap = useCallback(async (gid) => {
    if (!gid) return;
    setBootLoading(true);
    try {
      const res = await fetch(`/api/dashboard/guilds/${encodeURIComponent(gid)}/bootstrap`, { credentials: 'same-origin' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load server data');
      setBootstrap(data);
      setCoreDraft({
        admin_role: data.coreSettings?.bot?.admin_role || '',
        prefix: data.coreSettings?.bot?.prefix || '.',
        status_text: data.coreSettings?.bot?.status_text || '',
        discord_log_channel_id: data.coreSettings?.bot?.discord_log_channel_id || ''
      });
    } catch (err) {
      pushToast('error', err.message);
    } finally {
      setBootLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    if (session?.authenticated && selectedGuildId) {
      localStorage.setItem('synth_dash_guild', selectedGuildId);
      loadBootstrap(selectedGuildId);
    }
  }, [session, selectedGuildId, loadBootstrap]);

  // 3. Connect SSE Stream for Live Logs & Plugin Events
  useEffect(() => {
    if (!session?.authenticated || !selectedGuildId) return undefined;

    const es = new EventSource(`/api/dashboard/guilds/${encodeURIComponent(selectedGuildId)}/logs/stream`);
    es.addEventListener('history', (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (Array.isArray(data.logs)) setLogs(data.logs);
      } catch (_) {}
    });

    es.addEventListener('log', (ev) => {
      try {
        const entry = JSON.parse(ev.data);
        setLogs(prev => [...prev.slice(-349), entry]);
      } catch (_) {}
    });

    es.addEventListener('plugin_event', (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        setLiveEvents(prev => [payload, ...prev].slice(0, 25));

        const pMap = eventSubscribersRef.current.get(payload.plugin);
        if (pMap && pMap.has(payload.event)) {
          for (const cb of pMap.get(payload.event)) {
            try { cb(payload.payload); } catch (_) {}
          }
        }
      } catch (_) {}
    });

    return () => {
      es.close();
    };
  }, [session, selectedGuildId]);

  // 4. Dynamic Plugin Module Loader (Isomorphic Web Mods)
  useEffect(() => {
    if (!activeTab.startsWith('plugin:') || !bootstrap || !pluginViewportRef.current) return undefined;

    const pluginName = activeTab.slice('plugin:'.length);
    const pluginMeta = (bootstrap.plugins || []).find(p => p.name === pluginName);
    const container = pluginViewportRef.current;
    container.textContent = '';

    if (!pluginMeta || !pluginMeta.enabled) {
      const msg = document.createElement('div');
      msg.className = 'synth-card';
      msg.textContent = `Plugin "${pluginName}" is currently disabled.`;
      container.appendChild(msg);
      return undefined;
    }

    let cancelled = false;
    let cleanupFn = null;
    let injectedStyleEl = null;
    const localSubs = [];

    const subscribeEvent = (pName, eventName, cb) => {
      if (!eventSubscribersRef.current.has(pName)) {
        eventSubscribersRef.current.set(pName, new Map());
      }
      const pMap = eventSubscribersRef.current.get(pName);
      if (!pMap.has(eventName)) pMap.set(eventName, new Set());
      pMap.get(eventName).add(cb);
      localSubs.push({ pName, eventName, cb });
      return () => pMap.get(eventName)?.delete(cb);
    };

    const sdk = createPluginSDK({
      guild: bootstrap.guild,
      channels: bootstrap.channels,
      roles: bootstrap.roles,
      access: bootstrap.access,
      plugin: pluginMeta,
      csrfToken: session?.csrfToken,
      onConfigSaved: (pName, newCfg) => {
        setBootstrap(prev => prev ? {
          ...prev,
          plugins: prev.plugins.map(p => (p.name === pName ? { ...p, config: newCfg } : p))
        } : prev);
      },
      onEventSubscribe: subscribeEvent,
      toast: toastApi.current
    });

    async function mountPlugin() {
      if (pluginMeta.web?.hasCustomStyle) {
        injectedStyleEl = document.createElement('link');
        injectedStyleEl.rel = 'stylesheet';
        injectedStyleEl.href = `/api/dashboard/plugins/${encodeURIComponent(pluginName)}/style.css?v=${encodeURIComponent(pluginMeta.version)}`;
        document.head.appendChild(injectedStyleEl);
      }

      if (pluginMeta.web?.hasCustomClient) {
        const loaderMsg = document.createElement('div');
        loaderMsg.className = 'synth-loading-inline';
        loaderMsg.textContent = `Loading ${pluginName} module...`;
        container.appendChild(loaderMsg);

        try {
          const modUrl = `/api/dashboard/plugins/${encodeURIComponent(pluginName)}/client.js?v=${encodeURIComponent(pluginMeta.version)}`;
          const mod = await import(/* @vite-ignore */ modUrl);
          if (cancelled) return;
          container.textContent = '';
          if (typeof mod.mount === 'function') {
            const res = await mod.mount(container, sdk);
            if (typeof res === 'function') cleanupFn = res;
          } else {
            sdk.ui.renderSettingsForm(container);
          }
        } catch (err) {
          if (cancelled) return;
          container.textContent = '';
          pushToast('error', `Failed to load web UI for ${pluginName}: ${err.message}`);
          sdk.ui.renderSettingsForm(container);
        }
      } else {
        // Zero-Frontend Declarative Mode
        sdk.ui.renderSettingsForm(container);
      }
    }

    mountPlugin();

    return () => {
      cancelled = true;
      for (const s of localSubs) {
        eventSubscribersRef.current.get(s.pName)?.get(s.eventName)?.delete(s.cb);
      }
      if (typeof cleanupFn === 'function') {
        try { cleanupFn(); } catch (_) {}
      }
      if (injectedStyleEl && injectedStyleEl.parentNode) {
        injectedStyleEl.parentNode.removeChild(injectedStyleEl);
      }
      container.textContent = '';
    };
  }, [activeTab, bootstrap, session, pushToast]);

  const handleLogout = async () => {
    await fetch('/api/dashboard/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'X-Synth-CSRF': session?.csrfToken || '' }
    }).catch(() => {});
    setSession(null);
    setBootstrap(null);
    localStorage.removeItem('synth_dash_guild');
  };

  const handleSaveCoreSettings = async (e) => {
    e.preventDefault();
    if (!selectedGuildId || !session) return;
    setSavingCore(true);
    try {
      const payload = {
        admin_role: coreDraft.admin_role || null,
        ...(bootstrap?.access?.isInstanceOwner
          ? {
              global: {
                prefix: coreDraft.prefix,
                status_text: coreDraft.status_text,
                discord_log_channel_id: coreDraft.discord_log_channel_id || null
              }
            }
          : {})
      };
      const res = await fetch(`/api/dashboard/guilds/${encodeURIComponent(selectedGuildId)}/settings`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Synth-CSRF': session.csrfToken
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save core settings');
      pushToast('success', 'Core settings saved!');
      loadBootstrap(selectedGuildId);
    } catch (err) {
      pushToast('error', err.message);
    } finally {
      setSavingCore(false);
    }
  };

  const handlePluginAction = async (pluginName, action) => {
    if (!session) return;
    try {
      const res = await fetch(`/api/dashboard/plugins/${encodeURIComponent(pluginName)}/action`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Synth-CSRF': session.csrfToken
        },
        body: JSON.stringify({ action, guildId: selectedGuildId || null })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Plugin action failed');
      pushToast('success', `Action "${action}" executed on ${pluginName}`);
      if (selectedGuildId) await loadBootstrap(selectedGuildId);
    } catch (err) {
      pushToast('error', err.message);
    }
  };

  /* ------------------------------------------------------------------ */
  /* Render: Loading & Unauthenticated BYOB Login                       */
  /* ------------------------------------------------------------------ */

  if (authLoading) {
    return (
      <div className="dash-auth-screen">
        <div className="dash-auth-card">
          <div className="dash-spinner"></div>
          <p className="synth-muted">Connecting to ARSynth Sovereign Bridge...</p>
        </div>
      </div>
    );
  }

  if (!session?.authenticated) {
    return (
      <div className="dash-auth-screen">
        <header>
          <nav className="nav-capsule" aria-label="Dashboard navigation">
            <div className="logo-wrapper">
              <img src={publicMeta.avatarUrl || '/assets/arsynth-avatar.webp'} alt="Bot Avatar" className="dash-bot-avatar-sm" />
              <a href="/" className="logo-brand">{(publicMeta.username || 'ARSYNTH').toUpperCase()}</a>
              <span className="logo-badge">DASHBOARD</span>
            </div>
            <div className="nav-links">
              <a href="/">Home</a>
              <a href="/verify">Verify Portal</a>
            </div>
          </nav>
        </header>

        <div className="dash-auth-card">
          <img
            src={publicMeta.avatarUrl || '/assets/arsynth-avatar.webp'}
            alt={publicMeta.username}
            className="dash-auth-avatar"
          />
          <div className="dash-status-pill">
            <span className={`dash-dot ${publicMeta.online ? 'is-online' : 'is-offline'}`}></span>
            <span>{publicMeta.online ? `ONLINE • ${publicMeta.guildCount || 0} SERVERS` : 'BOT OFFLINE'}</span>
          </div>
          <h1>Sign in to {publicMeta.username || 'ARSynth'}</h1>
          <p className="synth-muted">
            Self-hosted Sovereign Control Plane. Authenticate with your Discord account to manage servers,
            inspect verifications, stream live logs, and configure modular plugins.
          </p>

          {authError && (
            <div className="dash-alert-error">{authError}</div>
          )}

          <div className="dash-auth-actions">
            <a href="/api/dashboard/auth/login" className="btn btn-primary dash-login-btn">
              <span>Sign in with Discord</span>
              <span>→</span>
            </a>
            {publicMeta.inviteUrl && (
              <a href={publicMeta.inviteUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                <span>Add Bot to Server</span>
                <span>↗</span>
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* Render: Authenticated Sovereign App Shell                          */
  /* ------------------------------------------------------------------ */

  const managedGuilds = session.managedGuilds || [];
  const invitableGuilds = session.invitableGuilds || [];
  const webPlugins = (bootstrap?.plugins || []).filter(p => p.enabled && p.web?.enabled);
  const logSources = ['all', ...new Set(logs.map(l => l.source).filter(Boolean))];
  const filteredLogs = logs.filter(l => {
    if (logFilterLevel !== 'all' && l.level !== logFilterLevel) return false;
    if (logFilterSource !== 'all' && l.source !== logFilterSource) return false;
    if (logSearch.trim()) {
      const hay = `${l.prefix} ${l.msg} ${l.extra ? JSON.stringify(l.extra) : ''}`.toLowerCase();
      if (!hay.includes(logSearch.trim().toLowerCase())) return false;
    }
    return true;
  });

  return (
    <div className="dash-shell">
      {/* Topbar */}
      <header className="dash-topbar">
        <div className="dash-topbar-left">
          <a href="/" className="dash-brand-link">
            <img src={publicMeta.avatarUrl || '/assets/arsynth-avatar.webp'} alt="Bot" className="dash-bot-avatar-sm" />
            <span className="logo-brand">{publicMeta.username || 'ARSYNTH'}</span>
          </a>
          <span className={`dash-dot ${publicMeta.online ? 'is-online' : 'is-offline'}`} title="Gateway Status"></span>

          {managedGuilds.length > 0 && (
            <select
              className="synth-select dash-guild-select"
              value={selectedGuildId}
              onChange={(e) => {
                setSelectedGuildId(e.target.value);
                setActiveTab('overview');
              }}
            >
              {managedGuilds.map(g => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.memberCount} members)
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="dash-topbar-right">
          {session.isInstanceOwner && <span className="synth-badge synth-badge-cyan">INSTANCE OWNER</span>}
          <div className="dash-user-pill">
            <img src={session.user.avatarUrl} alt={session.user.username} />
            <span>{session.user.globalName || session.user.username}</span>
          </div>
          <button type="button" className="btn btn-secondary synth-btn-sm" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <div className="dash-body">
        {/* Sidebar */}
        <aside className="dash-sidebar">
          <div className="dash-nav-group">
            <div className="dash-nav-label">CORE RUNTIME</div>
            <button type="button" className={`dash-nav-item ${activeTab === 'overview' ? 'is-active' : ''}`} onClick={() => setActiveTab('overview')}>
              <span>📊</span><span>Overview</span>
            </button>
            <button type="button" className={`dash-nav-item ${activeTab === 'logs' ? 'is-active' : ''}`} onClick={() => setActiveTab('logs')}>
              <span>🖥️</span><span>Live Logs & Console</span>
            </button>
            <button type="button" className={`dash-nav-item ${activeTab === 'settings' ? 'is-active' : ''}`} onClick={() => setActiveTab('settings')}>
              <span>⚙️</span><span>Core Settings</span>
            </button>
            <button type="button" className={`dash-nav-item ${activeTab === 'plugins' ? 'is-active' : ''}`} onClick={() => setActiveTab('plugins')}>
              <span>🧩</span><span>Plugins & Mods</span>
            </button>
          </div>

          {webPlugins.length > 0 && (
            <div className="dash-nav-group">
              <div className="dash-nav-label">INSTALLED MODULES</div>
              {webPlugins.map(p => (
                <button
                  key={p.name}
                  type="button"
                  className={`dash-nav-item ${activeTab === `plugin:${p.name}` ? 'is-active' : ''}`}
                  onClick={() => setActiveTab(`plugin:${p.name}`)}
                >
                  <span>{p.web?.nav?.icon === 'shield' ? '🛡️' : p.web?.nav?.icon === 'users' ? '👋' : p.web?.nav?.icon === 'inbox' ? '📩' : p.web?.nav?.icon === 'git-branch' ? '🔀' : '🔌'}</span>
                  <span>{p.web?.nav?.label || p.name}</span>
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* Main Viewport */}
        <main className="dash-main">
          {managedGuilds.length === 0 ? (
            <div className="synth-card">
              <div className="synth-card-header">
                <div className="synth-card-title-wrap">
                  <h3 className="synth-card-title">No Mutual Servers Found</h3>
                  <p className="synth-card-subtitle">
                    Add {publicMeta.username || 'ARSynth'} to one of your Discord servers below to start managing it.
                  </p>
                </div>
              </div>
              <div className="synth-card-body">
                {invitableGuilds.length === 0 ? (
                  <p className="synth-muted">You do not have Manage Server / Administrator permissions on any Discord server.</p>
                ) : (
                  <div className="dash-invite-grid">
                    {invitableGuilds.map(g => (
                      <div key={g.id} className="dash-invite-card">
                        <div>
                          <strong>{g.name}</strong>
                          <div className="synth-muted-sm">{g.id}</div>
                        </div>
                        <a href={g.inviteUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary synth-btn-sm">
                          Deploy Bot →
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : bootLoading && !bootstrap ? (
            <div className="synth-card">
              <div className="synth-card-body">
                <p className="synth-muted">Loading server telemetry...</p>
              </div>
            </div>
          ) : (
            <>
              {/* TAB: OVERVIEW */}
              {activeTab === 'overview' && bootstrap && (
                <div className="dash-stack">
                  <div className="dash-kpi-grid">
                    <div className="dash-kpi-card">
                      <div className="dash-kpi-label">VERIFIED MEMBERS</div>
                      <div className="dash-kpi-val">{bootstrap.metrics.totalVerified}</div>
                      <div className="dash-kpi-sub">+{bootstrap.metrics.last24h} in last 24h</div>
                    </div>
                    <div className="dash-kpi-card">
                      <div className="dash-kpi-label">ALTS & VPN FLAGGED</div>
                      <div className="dash-kpi-val" style={{ color: 'var(--accent-red)' }}>
                        {bootstrap.metrics.totalAlts} / {bootstrap.metrics.totalVpn}
                      </div>
                      <div className="dash-kpi-sub">Alts detected / VPN blocks</div>
                    </div>
                    <div className="dash-kpi-card">
                      <div className="dash-kpi-label">ACTIVE PLUGINS</div>
                      <div className="dash-kpi-val" style={{ color: 'var(--accent-cyan)' }}>
                        {bootstrap.metrics.activePlugins} / {bootstrap.metrics.totalPlugins}
                      </div>
                      <div className="dash-kpi-sub">Bot highest role pos: {bootstrap.guild.botHighestRole.position}</div>
                    </div>
                    <div className="dash-kpi-card">
                      <div className="dash-kpi-label">GATEWAY HEALTH</div>
                      <div className="dash-kpi-val" style={{ color: 'var(--accent-green)' }}>
                        {bootstrap.metrics.wsPing}ms
                      </div>
                      <div className="dash-kpi-sub">Uptime {formatUptime(bootstrap.metrics.uptimeSec)} • {bootstrap.metrics.memoryRssMb} MB</div>
                    </div>
                  </div>

                  <div className="dash-two-col">
                    <div className="synth-card">
                      <div className="synth-card-header">
                        <div className="synth-card-title-wrap">
                          <h3 className="synth-card-title">Quick Module Access</h3>
                          <p className="synth-card-subtitle">Jump directly into any active plugin interface for {bootstrap.guild.name}.</p>
                        </div>
                      </div>
                      <div className="synth-card-body dash-module-grid">
                        {webPlugins.map(p => (
                          <button
                            key={p.name}
                            type="button"
                            className="dash-module-tile"
                            onClick={() => setActiveTab(`plugin:${p.name}`)}
                          >
                            <div className="dash-module-tile-top">
                              <strong>{p.web?.nav?.label || p.name}</strong>
                              <span className="synth-badge synth-badge-cyan">v{p.version}</span>
                            </div>
                            <span className="synth-muted-sm">{p.description}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="synth-card">
                      <div className="synth-card-header">
                        <div className="synth-card-title-wrap">
                          <h3 className="synth-card-title">Live Event Feed</h3>
                          <p className="synth-card-subtitle">Real-time SSE events emitted by plugins in this server.</p>
                        </div>
                      </div>
                      <div className="synth-card-body">
                        {liveEvents.length === 0 ? (
                          <p className="synth-muted-sm">Listening for live events (verifications, tickets, config updates)...</p>
                        ) : (
                          <div className="dash-event-feed">
                            {liveEvents.map((ev, i) => (
                              <div key={i} className="dash-event-row">
                                <span className="synth-badge synth-badge-green">{ev.plugin}</span>
                                <span className="font-mono">{ev.event}</span>
                                <span className="synth-muted-sm">{new Date(ev.ts).toLocaleTimeString()}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: LIVE LOGS */}
              {activeTab === 'logs' && (
                <div className="synth-card">
                  <div className="synth-card-header">
                    <div className="synth-card-title-wrap">
                      <h3 className="synth-card-title">Live Runtime Console (SSE)</h3>
                      <p className="synth-card-subtitle">Streaming real-time logs directly from the bot microkernel.</p>
                    </div>
                    <div className="synth-card-actions">
                      <select className="synth-select synth-select-sm" value={logFilterLevel} onChange={e => setLogFilterLevel(e.target.value)}>
                        <option value="all">All Levels</option>
                        <option value="info">INFO</option>
                        <option value="warn">WARN</option>
                        <option value="error">ERROR</option>
                      </select>
                      <select className="synth-select synth-select-sm" value={logFilterSource} onChange={e => setLogFilterSource(e.target.value)}>
                        {logSources.map(s => <option key={s} value={s}>{s === 'all' ? 'All Sources' : s}</option>)}
                      </select>
                      <input
                        type="text"
                        className="synth-input synth-input-sm"
                        placeholder="Filter logs..."
                        value={logSearch}
                        onChange={e => setLogSearch(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="synth-card-body">
                    <div className="dash-terminal">
                      {filteredLogs.length === 0 ? (
                        <div className="synth-muted-sm">No log entries matching current filters.</div>
                      ) : (
                        filteredLogs.map(l => (
                          <div key={l.id} className={`dash-log-line is-${l.level}`}>
                            <span className="dash-log-ts">{l.ts.slice(11, 19)}</span>
                            <span className="dash-log-lvl">[{l.level.toUpperCase()}]</span>
                            <span className="dash-log-src">[{l.source}]</span>
                            <span className="dash-log-msg">{l.msg}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: CORE SETTINGS */}
              {activeTab === 'settings' && bootstrap && (
                <form className="synth-card" onSubmit={handleSaveCoreSettings}>
                  <div className="synth-card-header">
                    <div className="synth-card-title-wrap">
                      <h3 className="synth-card-title">Core Bot & Guild Settings</h3>
                      <p className="synth-card-subtitle">Configure permissions and runtime behavior for {bootstrap.guild.name}.</p>
                    </div>
                    <button type="submit" className="btn btn-primary synth-btn-sm" disabled={savingCore}>
                      {savingCore ? 'Saving...' : 'Save Settings'}
                    </button>
                  </div>
                  <div className="synth-card-body">
                    <div className="synth-form-grid">
                      <div className="synth-field">
                        <label className="synth-label">Guild Dashboard Admin Role (Optional)</label>
                        <select
                          className="synth-select"
                          value={coreDraft.admin_role}
                          onChange={e => setCoreDraft({ ...coreDraft, admin_role: e.target.value })}
                        >
                          <option value="">-- Only Discord ManageGuild / Admin --</option>
                          {bootstrap.roles.map(r => (
                            <option key={r.id} value={r.id}>{r.name} ({r.id})</option>
                          ))}
                        </select>
                      </div>

                      {bootstrap.access.isInstanceOwner && (
                        <>
                          <div className="synth-field">
                            <label className="synth-label">Global Command Prefix</label>
                            <input
                              type="text"
                              className="synth-input"
                              maxLength={5}
                              value={coreDraft.prefix}
                              onChange={e => setCoreDraft({ ...coreDraft, prefix: e.target.value })}
                            />
                          </div>
                          <div className="synth-field">
                            <label className="synth-label">Bot Presence Status Text</label>
                            <input
                              type="text"
                              className="synth-input"
                              maxLength={80}
                              value={coreDraft.status_text}
                              onChange={e => setCoreDraft({ ...coreDraft, status_text: e.target.value })}
                            />
                          </div>
                          <div className="synth-field">
                            <label className="synth-label">Global Discord Sink Log Channel</label>
                            <select
                              className="synth-select"
                              value={coreDraft.discord_log_channel_id}
                              onChange={e => setCoreDraft({ ...coreDraft, discord_log_channel_id: e.target.value })}
                            >
                              <option value="">-- Disabled --</option>
                              {bootstrap.channels.filter(c => c.type === 0).map(c => (
                                <option key={c.id} value={c.id}># {c.name} ({c.id})</option>
                              ))}
                            </select>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </form>
              )}

              {/* TAB: PLUGINS & MOD MANAGER */}
              {activeTab === 'plugins' && bootstrap && (
                <div className="synth-card">
                  <div className="synth-card-header">
                    <div className="synth-card-title-wrap">
                      <h3 className="synth-card-title">Plugins & Isomorphic Web Mods</h3>
                      <p className="synth-card-subtitle">
                        Plugins discovered in <code>./plugins/</code>. Full-stack plugins automatically expose commands, events, and Web UI modules.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary synth-btn-sm"
                      onClick={() => handlePluginAction(bootstrap.plugins[0]?.name || 'verification', 'sync_slash')}
                    >
                      Sync Slash Commands
                    </button>
                  </div>
                  <div className="synth-card-body">
                    <div className="dash-plugin-list">
                      {bootstrap.plugins.map(p => (
                        <div key={p.name} className="dash-plugin-card">
                          <div className="dash-plugin-info">
                            <div className="dash-plugin-title-row">
                              <strong>{p.name}</strong>
                              <span className="synth-badge synth-badge-neutral">v{p.version}</span>
                              <span className={`synth-badge ${p.enabled ? 'synth-badge-green' : 'synth-badge-red'}`}>
                                {p.enabled ? 'ACTIVE' : 'DISABLED'}
                              </span>
                              {p.web?.hasCustomClient ? (
                                <span className="synth-badge synth-badge-cyan">Full Web UI</span>
                              ) : p.web?.settingsSchema?.length ? (
                                <span className="synth-badge synth-badge-amber">Declarative UI</span>
                              ) : null}
                            </div>
                            <p className="synth-muted-sm">{p.description}</p>
                            <div className="dash-plugin-meta">
                              <span>Author: {p.author}</span>
                              <span>•</span>
                              <span>Commands: {p.commands?.length ? p.commands.map(c => `.${c}`).join(', ') : 'None'}</span>
                            </div>
                          </div>

                          <div className="dash-plugin-actions">
                            {p.enabled && p.web?.enabled && (
                              <button type="button" className="btn btn-secondary synth-btn-sm" onClick={() => setActiveTab(`plugin:${p.name}`)}>
                                Open UI
                              </button>
                            )}
                            {bootstrap.access.isInstanceOwner && (
                              <>
                                {p.enabled && (
                                  <button type="button" className="btn btn-secondary synth-btn-sm" onClick={() => handlePluginAction(p.name, 'reload')}>
                                    Hot-Reload
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className={`btn synth-btn-sm ${p.enabled ? 'dash-btn-danger' : 'btn-primary'}`}
                                  onClick={() => handlePluginAction(p.name, p.enabled ? 'disable' : 'enable')}
                                >
                                  {p.enabled ? 'Disable' : 'Enable'}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: DYNAMIC PLUGIN VIEWPORT */}
              {activeTab.startsWith('plugin:') && (
                <div ref={pluginViewportRef} className="synth-plugin-viewport" />
              )}
            </>
          )}
        </main>
      </div>

      {/* Toast Container */}
      <div className="dash-toast-stack">
        {toasts.map(t => (
          <div key={t.id} className={`dash-toast is-${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
