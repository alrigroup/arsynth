/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE PERMISSIVE
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

import React, { useEffect, useState } from 'react';
import { DEFAULT_CATEGORIES, getConsent, saveConsent } from './consent.js';
import { LEGAL_UI_COPY } from './legalData.js';

export function CookiePill({ lang = 'en', forceOpenSignal }) {
  const safeLang = lang === 'pt' ? 'pt' : 'en';
  const copy = LEGAL_UI_COPY[safeLang].pill;

  const [visible, setVisible] = useState(() => !getConsent());
  const [expanded, setExpanded] = useState(false);
  const [choices, setChoices] = useState(() => getConsent()?.categories || DEFAULT_CATEGORIES);

  useEffect(() => {
    if (!forceOpenSignal) return;
    setChoices(getConsent()?.categories || DEFAULT_CATEGORIES);
    setVisible(true);
    setExpanded(true);
  }, [forceOpenSignal]);

  if (!visible) return null;

  const handleAcceptAll = () => {
    const saved = saveConsent({ essential: true, analytics: true, marketing: true });
    setChoices(saved.categories);
    setExpanded(false);
    setVisible(false);
  };

  const handleDeclineAll = () => {
    const saved = saveConsent({ essential: true, analytics: false, marketing: false });
    setChoices(saved.categories);
    setExpanded(false);
    setVisible(false);
  };

  const handleSave = () => {
    saveConsent(choices);
    setExpanded(false);
    setVisible(false);
  };

  return (
    <aside className="alri-cookie-dock" aria-label={copy.title}>
      {expanded && (
        <div className="alri-cookie-popover" role="dialog" aria-label={copy.title}>
          <div className="alri-cookie-pop-head">
            <span className="alri-cookie-pop-title">{copy.title}</span>
            <button
              type="button"
              className="alri-cookie-close"
              aria-label={copy.closeLabel}
              onClick={() => setExpanded(false)}
            >
              ×
            </button>
          </div>

          <div className="alri-cookie-row">
            <div>
              <div className="alri-cookie-row-title">{copy.essentialTitle}</div>
              <div className="alri-cookie-row-desc">{copy.essentialDesc}</div>
            </div>
            <span className="alri-cookie-badge-fixed">{copy.alwaysOn}</span>
          </div>

          <div className="alri-cookie-row">
            <div>
              <div className="alri-cookie-row-title">{copy.analyticsTitle}</div>
              <div className="alri-cookie-row-desc">{copy.analyticsDesc}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={choices.analytics}
              className={`alri-cookie-toggle ${choices.analytics ? 'on' : ''}`}
              onClick={() => setChoices((c) => ({ ...c, analytics: !c.analytics }))}
            >
              {choices.analytics ? copy.on : copy.off}
            </button>
          </div>

          <div className="alri-cookie-row">
            <div>
              <div className="alri-cookie-row-title">{copy.marketingTitle}</div>
              <div className="alri-cookie-row-desc">{copy.marketingDesc}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={choices.marketing}
              className={`alri-cookie-toggle ${choices.marketing ? 'on' : ''}`}
              onClick={() => setChoices((c) => ({ ...c, marketing: !c.marketing }))}
            >
              {choices.marketing ? copy.on : copy.off}
            </button>
          </div>

          <button type="button" className="alri-cookie-save" onClick={handleSave}>
            {copy.save}
          </button>
        </div>
      )}

      <div className="alri-cookie-pill">
        <span className="alri-cookie-dot" aria-hidden="true" />
        <span className="alri-cookie-pill-text">{copy.label}</span>
        <button type="button" className="alri-cookie-btn" onClick={handleDeclineAll}>
          {copy.decline}
        </button>
        <button type="button" className="alri-cookie-btn" onClick={handleAcceptAll}>
          {copy.accept}
        </button>
        <button
          type="button"
          className="alri-cookie-expand"
          aria-expanded={expanded}
          aria-label={copy.expandLabel}
          title={copy.expandLabel}
          onClick={() => setExpanded((e) => !e)}
        >
          {expanded ? '⌄' : '⌃'}
        </button>
      </div>
    </aside>
  );
}
