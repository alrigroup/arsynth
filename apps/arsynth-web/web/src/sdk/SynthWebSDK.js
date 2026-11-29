/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

function getNested(obj, pathStr) {
  if (!obj || !pathStr) return undefined;
  return pathStr.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), obj);
}

function setNested(obj, pathStr, value) {
  const keys = pathStr.split('.');
  const root = structuredClone(obj || {});
  let cur = root;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    if (!cur[k] || typeof cur[k] !== 'object' || Array.isArray(cur[k])) {
      cur[k] = {};
    }
    cur = cur[k];
  }
  cur[keys[keys.length - 1]] = value;
  return root;
}

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'className') node.className = v;
    else if (k === 'textContent') node.textContent = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v === true) {
      node.setAttribute(k, '');
    } else {
      node.setAttribute(k, String(v));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

export function createBadge(text, variant = 'neutral') {
  return el('span', { className: `synth-badge synth-badge-${variant}`, textContent: text });
}

export function createCard({ title, subtitle = '', badge = null, actions = [] } = {}) {
  const headerLeft = el('div', { className: 'synth-card-title-wrap' }, [
    el('div', { className: 'synth-card-title-row' }, [
      el('h3', { className: 'synth-card-title', textContent: title || '' }),
      badge
    ]),
    subtitle ? el('p', { className: 'synth-card-subtitle', textContent: subtitle }) : null
  ]);

  const headerRight = actions.length
    ? el('div', { className: 'synth-card-actions' }, actions)
    : null;

  const header = (title || actions.length)
    ? el('div', { className: 'synth-card-header' }, [headerLeft, headerRight])
    : null;

  const body = el('div', { className: 'synth-card-body' });
  const card = el('div', { className: 'synth-card' }, [header, body]);
  return { card, body };
}

export function createChannelPicker({ channels = [], selectedId = '', channelTypes = [0], label = '', onChange }) {
  const filtered = channels.filter(c => !channelTypes || channelTypes.includes(c.type));
  const select = el('select', { className: 'synth-select' });
  select.appendChild(el('option', { value: '', textContent: '-- Not configured --' }));

  for (const ch of filtered) {
    const prefix = ch.type === 4 ? '📁 ' : ch.type === 2 ? '🔊 ' : '# ';
    const opt = el('option', {
      value: ch.id,
      textContent: `${prefix}${ch.name} (${ch.id})`
    });
    if (ch.id === selectedId) opt.selected = true;
    select.appendChild(opt);
  }

  select.addEventListener('change', () => {
    if (onChange) onChange(select.value || null);
  });

  if (!label) return select;
  return el('div', { className: 'synth-field' }, [
    el('label', { className: 'synth-label', textContent: label }),
    select
  ]);
}

export function createRolePicker({ roles = [], selectedIds = [], multi = true, label = '', onChange }) {
  const current = new Set(
    Array.isArray(selectedIds)
      ? selectedIds.filter(Boolean)
      : (selectedIds ? [selectedIds] : [])
  );

  const root = el('div', { className: 'synth-role-picker' });
  if (label) {
    root.appendChild(el('label', { className: 'synth-label', textContent: label }));
  }

  const pillsWrap = el('div', { className: 'synth-role-pills' });
  const searchInput = el('input', {
    type: 'text',
    className: 'synth-input synth-input-sm',
    placeholder: multi ? 'Filter roles to add/remove...' : 'Filter role...'
  });
  const listWrap = el('div', { className: 'synth-role-list' });

  function emitChange() {
    if (!onChange) return;
    const arr = [...current];
    onChange(multi ? arr : (arr[0] || null));
  }

  function renderPills() {
    pillsWrap.textContent = '';
    if (!current.size) {
      pillsWrap.appendChild(el('span', { className: 'synth-muted-sm', textContent: 'No roles selected' }));
      return;
    }
    for (const rId of current) {
      const role = roles.find(r => r.id === rId);
      const pill = el('span', { className: 'synth-role-pill' }, [
        el('span', { className: 'synth-role-dot', style: { backgroundColor: role?.colorHex || '#a1a1aa' } }),
        el('span', { textContent: role ? role.name : `Unknown (${rId})` }),
        role && !role.assignableByBot
          ? el('span', { className: 'synth-role-warn', title: 'Role is managed or above bot highest role', textContent: '⚠️' })
          : null,
        el('button', {
          type: 'button',
          className: 'synth-role-remove',
          textContent: '×',
          onClick: () => {
            current.delete(rId);
            renderPills();
            renderList();
            emitChange();
          }
        })
      ]);
      pillsWrap.appendChild(pill);
    }
  }

  function renderList() {
    listWrap.textContent = '';
    const q = searchInput.value.trim().toLowerCase();
    const matched = roles.filter(r => !q || r.name.toLowerCase().includes(q) || r.id.includes(q));

    for (const role of matched.slice(0, 40)) {
      const active = current.has(role.id);
      const item = el('button', {
        type: 'button',
        className: `synth-role-option ${active ? 'is-selected' : ''} ${!role.assignableByBot ? 'is-locked' : ''}`,
        onClick: () => {
          if (multi) {
            if (active) current.delete(role.id);
            else current.add(role.id);
          } else {
            current.clear();
            if (!active) current.add(role.id);
          }
          renderPills();
          renderList();
          emitChange();
        }
      }, [
        el('span', { className: 'synth-role-dot', style: { backgroundColor: role.colorHex } }),
        el('span', { className: 'synth-role-opt-name', textContent: role.name }),
        !role.assignableByBot
          ? createBadge(role.managed ? 'MANAGED' : 'ABOVE BOT', 'amber')
          : (active ? createBadge('SELECTED', 'green') : null)
      ]);
      listWrap.appendChild(item);
    }
  }

  searchInput.addEventListener('input', renderList);
  renderPills();
  renderList();

  root.appendChild(pillsWrap);
  root.appendChild(searchInput);
  root.appendChild(listWrap);
  return root;
}

export function createDataTable({ columns = [], rows = [], emptyText = 'No records found.', onRowClick = null }) {
  const wrap = el('div', { className: 'synth-table-wrap' });
  if (!rows.length) {
    wrap.appendChild(el('div', { className: 'synth-empty-state', textContent: emptyText }));
    return wrap;
  }

  const thead = el('thead', {}, el('tr', {}, columns.map(c => el('th', { textContent: c.label }))));
  const tbody = el('tbody', {}, rows.map(row => {
    const tr = el('tr', {
      className: onRowClick ? 'is-clickable' : '',
      onClick: onRowClick ? () => onRowClick(row) : null
    }, columns.map(col => {
      const val = col.render ? col.render(row) : (row[col.key] ?? '');
      const td = el('td');
      if (val instanceof Node) td.appendChild(val);
      else td.textContent = String(val);
      return td;
    }));
    return tr;
  }));

  const table = el('table', { className: 'synth-table' }, [thead, tbody]);
  wrap.appendChild(table);
  return wrap;
}

export function createPluginSDK({
  guild,
  channels,
  roles,
  access,
  plugin,
  csrfToken,
  onConfigSaved,
  onEventSubscribe,
  toast
}) {
  let currentConfig = structuredClone(plugin.config || {});

  async function apiRequest(method, subPath, body = null, query = null) {
    const cleanSub = subPath.startsWith('/') ? subPath : `/${subPath}`;
    let qs = '';
    if (query && typeof query === 'object') {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
      }
      const str = params.toString();
      if (str) qs = `?${str}`;
    }

    const headers = {};
    if (csrfToken && method !== 'GET' && method !== 'HEAD') {
      headers['X-Synth-CSRF'] = csrfToken;
    }
    if (body !== null && method !== 'GET' && method !== 'HEAD') {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(
      `/api/dashboard/guilds/${encodeURIComponent(guild.id)}/plugins/${encodeURIComponent(plugin.name)}${cleanSub}${qs}`,
      {
        method,
        credentials: 'same-origin',
        headers,
        body: body !== null && method !== 'GET' && method !== 'HEAD' ? JSON.stringify(body) : undefined
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  const sdk = {
    guild: {
      ...guild,
      channels,
      roles
    },
    actor: {
      ...access
    },
    plugin: {
      name: plugin.name,
      version: plugin.version,
      manifest: plugin,
      getConfig: () => structuredClone(currentConfig),
      saveConfig: async (nextOrPatch) => {
        const merged = { ...currentConfig, ...nextOrPatch };
        const res = await apiRequest('PUT', '/config', { config: merged });
        currentConfig = res.config || merged;
        if (onConfigSaved) onConfigSaved(plugin.name, currentConfig);
        return currentConfig;
      }
    },
    api: {
      get: (p, query) => apiRequest('GET', p, null, query),
      post: (p, body, query) => apiRequest('POST', p, body || {}, query),
      put: (p, body, query) => apiRequest('PUT', p, body || {}, query),
      del: (p, query) => apiRequest('DELETE', p, null, query)
    },
    events: {
      on: (eventName, cb) => onEventSubscribe(plugin.name, eventName, cb)
    },
    toast: toast || {
      success: (m) => console.log('[SUCCESS]', m),
      error: (m) => console.error('[ERROR]', m),
      info: (m) => console.log('[INFO]', m)
    },
    ui: {
      el,
      createCard,
      createBadge,
      createDataTable,
      createChannelPicker: (opts) => createChannelPicker({ channels, ...opts }),
      createRolePicker: (opts) => createRolePicker({ roles, ...opts }),
      renderSettingsForm: (container, opts = {}) => {
        const schema = opts.schema || plugin.web?.settingsSchema || [];
        let draft = structuredClone(opts.config || currentConfig);

        const saveBtn = el('button', {
          type: 'button',
          className: 'btn btn-primary synth-btn-sm',
          textContent: 'Save Configuration'
        });

        const { card, body } = createCard({
          title: opts.title || `${plugin.name} Settings`,
          subtitle: opts.subtitle || plugin.description || 'Declarative plugin configuration persisted in SQLite.',
          badge: createBadge(`v${plugin.version}`, 'cyan'),
          actions: [saveBtn]
        });

        if (!schema.length) {
          body.appendChild(el('p', { className: 'synth-muted', textContent: 'This plugin does not declare any editable settings.' }));
        } else {
          const grid = el('div', { className: 'synth-form-grid' });

          for (const field of schema) {
            const val = getNested(draft, field.key);
            const fieldWrap = el('div', { className: 'synth-field' });
            fieldWrap.appendChild(el('label', { className: 'synth-label', textContent: field.label || field.key }));
            if (field.description) {
              fieldWrap.appendChild(el('p', { className: 'synth-field-help', textContent: field.description }));
            }

            if (field.type === 'discord_channel' || field.type === 'discord_category') {
              const chTypes = field.type === 'discord_category' ? [4] : (field.channelTypes || [0, 5]);
              fieldWrap.appendChild(createChannelPicker({
                channels,
                selectedId: val || '',
                channelTypes: chTypes,
                onChange: (next) => { draft = setNested(draft, field.key, next); }
              }));
            } else if (field.type === 'discord_role' || field.type === 'discord_role_multi') {
              fieldWrap.appendChild(createRolePicker({
                roles,
                selectedIds: val,
                multi: field.type === 'discord_role_multi',
                onChange: (next) => { draft = setNested(draft, field.key, next); }
              }));
            } else if (field.type === 'textarea') {
              const ta = el('textarea', {
                className: 'synth-textarea',
                rows: 3,
                textContent: val || ''
              });
              ta.value = val || '';
              ta.addEventListener('input', () => { draft = setNested(draft, field.key, ta.value); });
              fieldWrap.appendChild(ta);
            } else if (field.type === 'number') {
              const inp = el('input', {
                type: 'number',
                className: 'synth-input',
                value: val !== undefined && val !== null ? String(val) : ''
              });
              inp.addEventListener('input', () => {
                draft = setNested(draft, field.key, inp.value === '' ? null : Number(inp.value));
              });
              fieldWrap.appendChild(inp);
            } else if (field.type === 'boolean') {
              const chk = el('input', { type: 'checkbox', checked: !!val });
              chk.addEventListener('change', () => { draft = setNested(draft, field.key, chk.checked); });
              fieldWrap.appendChild(el('label', { className: 'synth-toggle' }, [
                chk,
                el('span', { textContent: 'Enabled' })
              ]));
            } else {
              const inp = el('input', {
                type: 'text',
                className: 'synth-input',
                value: val !== undefined && val !== null ? String(val) : ''
              });
              inp.addEventListener('input', () => { draft = setNested(draft, field.key, inp.value); });
              fieldWrap.appendChild(inp);
            }

            grid.appendChild(fieldWrap);
          }

          body.appendChild(grid);
        }

        saveBtn.addEventListener('click', async () => {
          saveBtn.disabled = true;
          saveBtn.textContent = 'Saving...';
          try {
            if (opts.onSave) {
              await opts.onSave(draft);
            } else {
              await sdk.plugin.saveConfig(draft);
            }
            sdk.toast.success(`${plugin.name} configuration saved!`);
          } catch (err) {
            sdk.toast.error(err.message);
          } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Configuration';
          }
        });

        container.appendChild(card);
        return card;
      }
    }
  };

  return sdk;
}
