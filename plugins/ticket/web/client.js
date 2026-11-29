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

  renderSettingsForm(container, {
    title: 'Support Ticket System Settings',
    subtitle: 'Configure category provisioning, staff role permissions, audit logs, and open ticket caps.'
  });

  // Active Tickets Card
  const refreshBtn = el('button', { type: 'button', className: 'btn btn-secondary synth-btn-sm', textContent: 'Refresh' });
  const { card: activeCard, body: activeBody } = createCard({
    title: 'Active Support Tickets',
    subtitle: 'Live list of open ticket channels in this server.',
    badge: createBadge('LIVE', 'cyan'),
    actions: [refreshBtn]
  });
  container.appendChild(activeCard);

  async function loadActiveTickets() {
    activeBody.textContent = 'Loading active tickets...';
    try {
      const res = await sdk.api.get('/active');
      activeBody.textContent = '';
      activeBody.appendChild(createDataTable({
        columns: [
          { label: 'Channel', render: (t) => `#${t.channelName}` },
          { label: 'Opened By', render: (t) => `${t.username || 'User'} (${t.userId || 'unknown'})` },
          { label: 'Reason', key: 'reason' },
          {
            label: 'Opened At',
            render: (t) => (t.openedAt ? new Date(t.openedAt).toLocaleString() : 'Unknown')
          },
          {
            label: 'Action',
            render: (t) => el('button', {
              type: 'button',
              className: 'btn dash-btn-danger synth-btn-sm',
              textContent: 'Close Ticket',
              onClick: async () => {
                if (!window.confirm(`Close #${t.channelName}?`)) return;
                try {
                  await sdk.api.post(`/close/${encodeURIComponent(t.channelId)}`, {
                    reason: 'Closed via ARSynth Web Dashboard'
                  });
                  sdk.toast.success(`Ticket #${t.channelName} closing...`);
                  loadActiveTickets();
                } catch (err) {
                  sdk.toast.error(err.message);
                }
              }
            })
          }
        ],
        rows: res.tickets || [],
        emptyText: 'No open support tickets at the moment.'
      }));
    } catch (err) {
      activeBody.textContent = '';
      activeBody.appendChild(el('p', { className: 'dash-alert-error', textContent: err.message }));
    }
  }

  refreshBtn.addEventListener('click', loadActiveTickets);
  loadActiveTickets();

  // Panel Deployer Card
  const cfg = sdk.plugin.getConfig();
  let panelChannelId = cfg.ticket_panel || '';
  const deployBtn = el('button', { type: 'button', className: 'btn btn-primary synth-btn-sm', textContent: 'Deploy Ticket Panel' });
  const { card: panelCard, body: panelBody } = createCard({
    title: 'Deploy Ticket Creation Panel',
    subtitle: 'Sends an interactive "Open Ticket" button embed to the target channel.',
    actions: [deployBtn]
  });

  panelBody.appendChild(createChannelPicker({
    label: 'Target Channel',
    selectedId: panelChannelId,
    channelTypes: [0, 5],
    onChange: (val) => { panelChannelId = val; }
  }));

  deployBtn.addEventListener('click', async () => {
    deployBtn.disabled = true;
    try {
      await sdk.api.post('/deploy-panel', { channelId: panelChannelId });
      sdk.toast.success('Ticket panel deployed!');
    } catch (err) {
      sdk.toast.error(err.message);
    } finally {
      deployBtn.disabled = false;
    }
  });

  container.appendChild(panelCard);

  const unsub1 = sdk.events.on('ticket_opened', loadActiveTickets);
  const unsub2 = sdk.events.on('ticket_closed', loadActiveTickets);
  return () => {
    if (unsub1) unsub1();
    if (unsub2) unsub2();
  };
}
