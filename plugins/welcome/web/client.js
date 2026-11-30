/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

export async function mount(container, sdk) {
  const { el, createCard, createBadge, createChannelPicker, renderSettingsForm } = sdk.ui;

  renderSettingsForm(container, {
    title: 'Welcome, Goodbye & Auto-Role Configuration',
    subtitle: 'Configure automatic roles granted upon member join and announcement templates.'
  });

  const cfg = sdk.plugin.getConfig();
  let testChannelId = cfg.welcome_channel || '';
  const testBtn = el('button', {
    type: 'button',
    className: 'btn btn-primary synth-btn-sm',
    textContent: 'Send Test Welcome'
  });

  const { card, body } = createCard({
    title: 'Test Welcome Embed',
    subtitle: 'Dispatches a live preview embed using your current template to the selected channel.',
    badge: createBadge('PREVIEW', 'green'),
    actions: [testBtn]
  });

  body.appendChild(createChannelPicker({
    label: 'Preview Channel',
    selectedId: testChannelId,
    channelTypes: [0, 5],
    onChange: (val) => { testChannelId = val; }
  }));

  testBtn.addEventListener('click', async () => {
    testBtn.disabled = true;
    try {
      const latestCfg = sdk.plugin.getConfig();
      await sdk.api.post('/test-welcome', {
        channelId: testChannelId || latestCfg.welcome_channel,
        template: latestCfg.welcome_message
      });
      sdk.toast.success('Test welcome embed sent!');
    } catch (err) {
      sdk.toast.error(err.message);
    } finally {
      testBtn.disabled = false;
    }
  });

  container.appendChild(card);
}
