/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

export async function mount(container, sdk) {
  const { el, createCard, createBadge, createDataTable, createChannelPicker, renderSettingsForm } = sdk.ui;

  let activeSubTab = 'ledger'; // ledger | live_lookup | gatekeeper
  let currentFilter = 'all';
  let currentQuery = '';
  let selectedDossierUserId = null;

  const root = el('div', { className: 'verif-root' });
  const subnav = el('div', { className: 'verif-subnav' });
  const content = el('div', { className: 'verif-content' });
  root.appendChild(subnav);
  root.appendChild(content);
  container.appendChild(root);

  function renderSubnav() {
    subnav.textContent = '';
    const tabs = [
      { id: 'ledger', label: '🔍 Verification Ledger (DB)' },
      { id: 'live_lookup', label: '⚡ Live Discord Member Lookup' },
      { id: 'gatekeeper', label: '🛡️ Gatekeeper, Roles & Panel' }
    ];
    for (const t of tabs) {
      subnav.appendChild(el('button', {
        type: 'button',
        className: `verif-tab-btn ${activeSubTab === t.id ? 'is-active' : ''}`,
        textContent: t.label,
        onClick: () => {
          activeSubTab = t.id;
          selectedDossierUserId = null;
          renderSubnav();
          renderActiveView();
        }
      }));
    }
  }

  async function renderDossierView(userId) {
    content.textContent = '';
    const backBtn = el('button', {
      type: 'button',
      className: 'btn btn-secondary synth-btn-sm',
      textContent: '← Back to Ledger',
      onClick: () => {
        selectedDossierUserId = null;
        renderActiveView();
      }
    });

    const { card, body } = createCard({
      title: `Forensic Dossier: ${userId}`,
      subtitle: 'Deep inspection of stored telemetry and real-time OAuth2 queries.',
      badge: createBadge('ADMIN ONLY', 'red'),
      actions: [backBtn]
    });
    body.appendChild(el('p', { className: 'synth-muted', textContent: 'Loading forensic dossier...' }));
    content.appendChild(card);

    try {
      const data = await sdk.api.get(`/dossier/${encodeURIComponent(userId)}`);
      body.textContent = '';

      const m = data.member;
      const v = data.verification;

      if (m) {
        const headerRow = el('div', { className: 'verif-user-cell', style: { marginBottom: '1rem' } }, [
          el('img', { src: m.avatarUrl, alt: m.username, style: { width: '44px', height: '44px' } }),
          el('div', {}, [
            el('div', { style: { fontWeight: '700', fontSize: '1rem' }, textContent: `${m.displayName} (@${m.username})` }),
            el('div', { className: 'synth-muted-sm', textContent: `Roles: ${m.roles.map(r => r.name).join(', ') || 'None'}` })
          ])
        ]);
        body.appendChild(headerRow);
      }

      if (v) {
        let ipRevealed = false;
        const ipValNode = el('span', { className: 'font-mono', textContent: v.userIp ? '•••.•••.•••.•••' : 'Not recorded' });
        const revealBtn = v.userIp ? el('button', {
          type: 'button',
          className: 'btn btn-secondary synth-btn-sm',
          style: { marginLeft: '0.5rem', padding: '0.15rem 0.5rem' },
          textContent: 'Reveal',
          onClick: () => {
            ipRevealed = !ipRevealed;
            ipValNode.textContent = ipRevealed ? v.userIp : '•••.•••.•••.•••';
            revealBtn.textContent = ipRevealed ? 'Hide' : 'Reveal';
          }
        }) : null;

        const kvGrid = el('div', { className: 'verif-dossier-grid' }, [
          el('div', { className: 'verif-kv' }, [
            el('div', { className: 'verif-kv-label', textContent: 'REAL IP ADDRESS' }),
            el('div', { className: 'verif-kv-val' }, [ipValNode, revealBtn])
          ]),
          el('div', { className: 'verif-kv' }, [
            el('div', { className: 'verif-kv-label', textContent: 'GEO / ISP' }),
            el('div', { className: 'verif-kv-val', textContent: `${v.geoCity || ''} ${v.geoCountry || 'Unknown'} • ${v.ispOperator || 'N/A'}` })
          ]),
          el('div', { className: 'verif-kv' }, [
            el('div', { className: 'verif-kv-label', textContent: 'SECURITY FLAGS' }),
            el('div', { className: 'verif-kv-val' }, [
              createBadge(v.isAlt ? 'ALT ACCOUNT' : 'UNIQUE', v.isAlt ? 'red' : 'green'),
              ' ',
              createBadge(v.vpnDetected ? 'VPN DETECTED' : 'CLEAN IP', v.vpnDetected ? 'amber' : 'green')
            ])
          ]),
          el('div', { className: 'verif-kv' }, [
            el('div', { className: 'verif-kv-label', textContent: 'HARDWARE FINGERPRINT' }),
            el('div', { className: 'verif-kv-val font-mono', textContent: v.fingerprintHash || 'None' })
          ]),
          el('div', { className: 'verif-kv' }, [
            el('div', { className: 'verif-kv-label', textContent: 'USER AGENT' }),
            el('div', { className: 'verif-kv-val font-mono', textContent: v.userAgent || 'Unknown' })
          ]),
          el('div', { className: 'verif-kv' }, [
            el('div', { className: 'verif-kv-label', textContent: 'VERIFIED AT' }),
            el('div', { className: 'verif-kv-val', textContent: new Date(v.verifiedAt * 1000).toLocaleString() })
          ])
        ]);
        body.appendChild(kvGrid);

        if (v.linkedAlts?.length) {
          const altsWrap = el('div', { style: { marginBottom: '1.1rem' } }, [
            el('div', { className: 'synth-label', style: { marginBottom: '0.45rem' }, textContent: 'Linked Alternate Accounts (Same IP/Hardware)' }),
            el('div', { className: 'verif-live-results' }, v.linkedAlts.map(alt => (
              el('div', { className: 'verif-live-item' }, [
                el('span', { textContent: `${alt.username || 'Unknown'} (${alt.userId})` }),
                el('div', {}, [
                  alt.sameIp ? createBadge('SAME IP', 'red') : null,
                  ' ',
                  alt.sameFingerprint ? createBadge('SAME HW', 'amber') : null
                ])
              ])
            )))
          ]);
          body.appendChild(altsWrap);
        }
      }

      // Real-Time OAuth2 & Reset Action Bar
      const liveOutput = el('div', { className: 'verif-live-results' });

      const btnLiveGuilds = el('button', {
        type: 'button',
        className: 'btn btn-secondary synth-btn-sm',
        textContent: '⚡ Run Live Guilds Scan',
        onClick: async () => {
          btnLiveGuilds.disabled = true;
          liveOutput.textContent = 'Querying Discord API /users/@me/guilds...';
          try {
            const res = await sdk.api.post(`/live-guilds/${encodeURIComponent(userId)}`);
            liveOutput.textContent = '';
            liveOutput.appendChild(el('div', {
              className: 'synth-muted-sm',
              textContent: `Total: ${res.total} servers • Owner in ${res.ownedCount} • Admin in ${res.adminCount}`
            }));
            for (const g of res.guilds.slice(0, 40)) {
              liveOutput.appendChild(el('div', { className: 'verif-live-item' }, [
                el('span', { textContent: `${g.name} (${g.id})` }),
                el('div', {}, [
                  g.owner ? createBadge('👑 OWNER', 'amber') : null,
                  g.admin ? createBadge('🛡️ ADMIN', 'cyan') : null,
                  g.manageGuild ? createBadge('MANAGE', 'neutral') : null
                ])
              ]));
            }
          } catch (err) {
            liveOutput.textContent = '';
            sdk.toast.error(err.message);
          } finally {
            btnLiveGuilds.disabled = false;
          }
        }
      });

      const btnLiveConns = el('button', {
        type: 'button',
        className: 'btn btn-secondary synth-btn-sm',
        textContent: '🔗 Run Live Connections Scan',
        onClick: async () => {
          btnLiveConns.disabled = true;
          liveOutput.textContent = 'Querying Discord API /users/@me/connections...';
          try {
            const res = await sdk.api.post(`/live-connections/${encodeURIComponent(userId)}`);
            liveOutput.textContent = '';
            if (!res.connections.length) {
              liveOutput.appendChild(el('div', { className: 'synth-muted-sm', textContent: 'No public external connections found.' }));
            } else {
              for (const c of res.connections) {
                liveOutput.appendChild(el('div', { className: 'verif-live-item' }, [
                  el('span', { textContent: `${c.type.toUpperCase()}: ${c.name}` }),
                  c.verified ? createBadge('VERIFIED', 'green') : createBadge('UNVERIFIED', 'neutral')
                ]));
              }
            }
          } catch (err) {
            liveOutput.textContent = '';
            sdk.toast.error(err.message);
          } finally {
            btnLiveConns.disabled = false;
          }
        }
      });

      const btnReset = el('button', {
        type: 'button',
        className: 'btn dash-btn-danger synth-btn-sm',
        textContent: '🔄 Reset Verification & Revoke Roles',
        onClick: async () => {
          if (!window.confirm(`Reset verification for ${userId} and revoke verified roles?`)) return;
          btnReset.disabled = true;
          try {
            await sdk.api.post(`/reset/${encodeURIComponent(userId)}`);
            sdk.toast.success('Verification reset and roles updated.');
            selectedDossierUserId = null;
            renderActiveView();
          } catch (err) {
            sdk.toast.error(err.message);
          } finally {
            btnReset.disabled = false;
          }
        }
      });

      body.appendChild(el('div', { className: 'verif-toolbar' }, [btnLiveGuilds, btnLiveConns, btnReset]));
      body.appendChild(liveOutput);
    } catch (err) {
      body.textContent = '';
      body.appendChild(el('p', { className: 'dash-alert-error', textContent: err.message }));
    }
  }

  async function renderLedgerView() {
    content.textContent = '';
    const { card, body } = createCard({
      title: 'Verification Ledger & DB Search',
      subtitle: 'Search verified members by User ID, IP hash, fingerprint, country, or ISP.',
      badge: createBadge(sdk.actor.isAdmin ? 'FULL ACCESS' : 'STANDARD RBAC', sdk.actor.isAdmin ? 'green' : 'cyan')
    });

    const searchInput = el('input', {
      type: 'text',
      className: 'synth-input verif-search-input',
      placeholder: sdk.actor.isAdmin
        ? 'Search User ID, Real IP, IP Hash, Fingerprint, Country, ISP...'
        : 'Search User ID, IP Hash, Fingerprint, Country...',
      value: currentQuery
    });

    const filterSelect = el('select', { className: 'synth-select synth-select-sm' }, [
      el('option', { value: 'all', textContent: 'All Records' }),
      el('option', { value: 'alts', textContent: '🚨 Alts Only' }),
      el('option', { value: 'vpn', textContent: '🔴 VPN Flagged' }),
      el('option', { value: 'expired_check', textContent: '⏱️ Active Check > 24h' })
    ]);
    filterSelect.value = currentFilter;

    const searchBtn = el('button', { type: 'button', className: 'btn btn-primary synth-btn-sm', textContent: 'Search' });
    const tableMount = el('div');

    async function loadRows() {
      tableMount.textContent = '';
      tableMount.appendChild(el('p', { className: 'synth-muted-sm', textContent: 'Querying sharded guild database...' }));
      try {
        const res = await sdk.api.get('/verifications', {
          q: currentQuery,
          filter: currentFilter,
          limit: 60
        });
        tableMount.textContent = '';
        tableMount.appendChild(createDataTable({
          columns: [
            {
              label: 'Member',
              render: (row) => el('div', { className: 'verif-user-cell' }, [
                row.avatarUrl ? el('img', { src: row.avatarUrl, alt: row.username || row.userId }) : null,
                el('div', {}, [
                  el('div', { style: { fontWeight: '600' }, textContent: row.username || 'Left Server' }),
                  el('div', { className: 'synth-muted-sm font-mono', textContent: row.userId })
                ])
              ])
            },
            {
              label: 'Status',
              render: (row) => el('div', { style: { display: 'flex', gap: '0.35rem', flexWrap: 'wrap' } }, [
                createBadge(row.isAlt ? 'ALT' : 'UNIQUE', row.isAlt ? 'red' : 'green'),
                row.vpnDetected ? createBadge('VPN', 'amber') : null
              ])
            },
            {
              label: 'Location / Hash',
              render: (row) => el('div', {}, [
                el('div', { textContent: `${row.geoCity || ''} ${row.geoCountry || 'Unknown'}` }),
                el('div', { className: 'synth-muted-sm font-mono', textContent: row.userIp || row.ipHashShort })
              ])
            },
            {
              label: 'Servers',
              render: (row) => el('span', { className: 'font-mono', textContent: `${row.guildsCount} guilds` })
            },
            {
              label: 'Verified At',
              render: (row) => el('span', { className: 'synth-muted-sm', textContent: new Date(row.verifiedAt * 1000).toLocaleString() })
            }
          ],
          rows: res.items || [],
          emptyText: 'No verification records match this query.',
          onRowClick: sdk.actor.isAdmin
            ? (row) => {
                selectedDossierUserId = row.userId;
                renderDossierView(row.userId);
              }
            : null
        }));
      } catch (err) {
        tableMount.textContent = '';
        tableMount.appendChild(el('p', { className: 'dash-alert-error', textContent: err.message }));
      }
    }

    searchBtn.addEventListener('click', () => {
      currentQuery = searchInput.value;
      currentFilter = filterSelect.value;
      loadRows();
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        currentQuery = searchInput.value;
        currentFilter = filterSelect.value;
        loadRows();
      }
    });
    filterSelect.addEventListener('change', () => {
      currentFilter = filterSelect.value;
      loadRows();
    });

    body.appendChild(el('div', { className: 'verif-toolbar' }, [searchInput, filterSelect, searchBtn]));
    body.appendChild(tableMount);
    content.appendChild(card);
    loadRows();
  }

  async function renderLiveLookupView() {
    content.textContent = '';
    const { card, body } = createCard({
      title: 'Live Discord Guild Member Lookup',
      subtitle: 'Search any member currently in the Discord server in real time (even if unverified).',
      badge: createBadge('REAL-TIME', 'cyan')
    });

    const input = el('input', {
      type: 'text',
      className: 'synth-input verif-search-input',
      placeholder: 'Enter Discord username, display name, or User ID...'
    });
    const btn = el('button', { type: 'button', className: 'btn btn-primary synth-btn-sm', textContent: 'Lookup Member' });
    const resultsMount = el('div');

    async function doLookup() {
      const q = input.value.trim();
      if (!q) return;
      resultsMount.textContent = '';
      resultsMount.appendChild(el('p', { className: 'synth-muted-sm', textContent: 'Fetching live member data from Discord...' }));
      try {
        const res = await fetch(
          `/api/dashboard/guilds/${encodeURIComponent(sdk.guild.id)}/members/lookup?q=${encodeURIComponent(q)}`,
          { credentials: 'same-origin' }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Lookup failed');
        resultsMount.textContent = '';
        resultsMount.appendChild(createDataTable({
          columns: [
            {
              label: 'Discord Member',
              render: (m) => el('div', { className: 'verif-user-cell' }, [
                el('img', { src: m.avatarUrl, alt: m.username }),
                el('div', {}, [
                  el('div', { style: { fontWeight: '600' }, textContent: `${m.displayName} (@${m.username})` }),
                  el('div', { className: 'synth-muted-sm font-mono', textContent: m.id })
                ])
              ])
            },
            {
              label: 'Current Roles',
              render: (m) => el('span', { className: 'synth-muted-sm', textContent: m.roles.map(r => r.name).join(', ') || '@everyone only' })
            },
            {
              label: 'Gatekeeper Status',
              render: (m) => m.verification
                ? createBadge(m.verification.isAlt ? 'VERIFIED (ALT)' : 'VERIFIED', m.verification.isAlt ? 'red' : 'green')
                : createBadge('UNVERIFIED', 'neutral')
            }
          ],
          rows: data.members || [],
          emptyText: 'No server members matched your query.',
          onRowClick: sdk.actor.isAdmin
            ? (m) => {
                selectedDossierUserId = m.id;
                renderDossierView(m.id);
              }
            : null
        }));
      } catch (err) {
        resultsMount.textContent = '';
        resultsMount.appendChild(el('p', { className: 'dash-alert-error', textContent: err.message }));
      }
    }

    btn.addEventListener('click', doLookup);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doLookup(); });

    body.appendChild(el('div', { className: 'verif-toolbar' }, [input, btn]));
    body.appendChild(resultsMount);
    content.appendChild(card);
  }

  function renderGatekeeperView() {
    content.textContent = '';

    // 1. Declarative Settings Form (Channels & Role Transitions)
    renderSettingsForm(content, {
      title: 'Gatekeeper Channels & Multi-Role Transitions',
      subtitle: 'Configure which roles are assigned on server join, granted on verification, and stripped on revocation.'
    });

    // 2. 1-Click Panel Deployer
    const cfg = sdk.plugin.getConfig();
    let targetChannelId = cfg.verify_channel || '';
    const titleInp = el('input', { type: 'text', className: 'synth-input', value: '🛡️ Verificação de Segurança — Synth' });
    const btnLabelInp = el('input', { type: 'text', className: 'synth-input', value: 'Verificar Conta' });
    const deployBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary synth-btn-sm',
      textContent: 'Deploy Verification Panel'
    });

    const { card, body } = createCard({
      title: 'Deploy Interactive Gatekeeper Panel',
      subtitle: 'Posts the official verification embed with the "Verificar Conta" button to the chosen Discord channel.',
      actions: [deployBtn]
    });

    const formGrid = el('div', { className: 'synth-form-grid' }, [
      createChannelPicker({
        label: 'Target Channel',
        selectedId: targetChannelId,
        channelTypes: [0, 5],
        onChange: (val) => { targetChannelId = val; }
      }),
      el('div', { className: 'synth-field' }, [
        el('label', { className: 'synth-label', textContent: 'Panel Title' }),
        titleInp
      ]),
      el('div', { className: 'synth-field' }, [
        el('label', { className: 'synth-label', textContent: 'Button Label' }),
        btnLabelInp
      ])
    ]);

    deployBtn.addEventListener('click', async () => {
      deployBtn.disabled = true;
      deployBtn.textContent = 'Deploying...';
      try {
        await sdk.api.post('/deploy-panel', {
          channelId: targetChannelId,
          title: titleInp.value,
          buttonLabel: btnLabelInp.value
        });
        sdk.toast.success('Verification panel deployed to Discord!');
      } catch (err) {
        sdk.toast.error(err.message);
      } finally {
        deployBtn.disabled = false;
        deployBtn.textContent = 'Deploy Verification Panel';
      }
    });

    body.appendChild(formGrid);
    content.appendChild(card);

    // 3. Bulk Quarantine Unverified Members (Admin Only)
    if (sdk.actor.isAdmin) {
      const syncBtn = el('button', {
        type: 'button',
        className: 'btn dash-btn-danger synth-btn-sm',
        textContent: 'Assign Unverified Roles to All'
      });

      const { card: qCard, body: qBody } = createCard({
        title: 'Bulk Sync Unverified Members',
        subtitle: 'Applies your configured "Initial Roles on Join (Unverified)" to every human non-admin member who does not yet have the Authenticated role.',
        badge: createBadge('BULK ACTION', 'amber'),
        actions: [syncBtn]
      });

      qBody.appendChild(el('p', {
        className: 'synth-muted-sm',
        textContent: 'Useful when deploying ARSynth to an existing server with hundreds of members. Runs safely in the background respecting Discord rate limits.'
      }));

      syncBtn.addEventListener('click', async () => {
        if (!window.confirm('Apply the configured unverified role(s) to all unauthenticated non-admin members in this server?')) return;
        syncBtn.disabled = true;
        syncBtn.textContent = 'Starting...';
        try {
          const res = await sdk.api.post('/quarantine-unverified');
          if (res.started) {
            sdk.toast.info(`Bulk sync started for ${res.targetCount} members! Watch Live Logs for progress.`);
          } else {
            sdk.toast.success(res.message || 'All unverified members already have the roles.');
          }
        } catch (err) {
          sdk.toast.error(err.message);
        } finally {
          syncBtn.disabled = false;
          syncBtn.textContent = 'Assign Unverified Roles to All';
        }
      });

      content.appendChild(qCard);
    }
  }

  function renderActiveView() {
    if (selectedDossierUserId && sdk.actor.isAdmin) {
      return renderDossierView(selectedDossierUserId);
    }
    if (activeSubTab === 'live_lookup') return renderLiveLookupView();
    if (activeSubTab === 'gatekeeper') return renderGatekeeperView();
    return renderLedgerView();
  }

  const unsubVerified = sdk.events.on('member_verified', () => {
    if (activeSubTab === 'ledger' && !selectedDossierUserId) {
      renderLedgerView();
    }
  });

  const unsubQuarantine = sdk.events.on('quarantine_complete', (data) => {
    sdk.toast.success(`Bulk unverified sync finished: ${data.updated} updated, ${data.failed} failed.`);
  });

  renderSubnav();
  renderActiveView();

  return () => {
    if (unsubVerified) unsubVerified();
    if (unsubQuarantine) unsubQuarantine();
  };
}
