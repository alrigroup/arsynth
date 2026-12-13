/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE PERMISSIVE
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

import React, { useState } from 'react';
import {
  LEGAL_DOCS,
  LEGAL_HASH,
  LEGAL_UI_COPY,
  LEGAL_UPDATED_AT,
  LEGAL_VERSION,
} from './legalData.js';

export function LegalView({ docKey, lang = 'en', onNavigate }) {
  const safeLang = lang === 'pt' ? 'pt' : 'en';
  const safeKey = LEGAL_DOCS[safeLang][docKey] ? docKey : 'privacy';
  const ui = LEGAL_UI_COPY[safeLang];
  const doc = LEGAL_DOCS[safeLang][safeKey];

  const [openId, setOpenId] = useState(doc.sections[0]?.id || null);

  const handleTab = (nextKey) => {
    const nextDoc = LEGAL_DOCS[safeLang][nextKey];
    setOpenId(nextDoc.sections[0]?.id || null);
    onNavigate(`/legal/${nextKey}`);
  };

  return (
    <main className="alri-legal-page">
      <div className="alri-legal-topbar">
        <button
          type="button"
          className="alri-legal-back"
          onClick={() => onNavigate('/')}
        >
          ← {ui.back}
        </button>

        <nav className="alri-legal-tabs" aria-label="Legal documents">
          {['terms', 'privacy', 'cookies'].map((key) => (
            <button
              key={key}
              type="button"
              className={`alri-legal-tab ${safeKey === key ? 'active' : ''}`}
              onClick={() => handleTab(key)}
            >
              {ui.tabs[key]}
            </button>
          ))}
        </nav>
      </div>

      <div className="alri-legal-eyebrow">{doc.eyebrow}</div>
      <h1 className="alri-legal-title">{doc.title}</h1>
      <p className="alri-legal-subtitle">{doc.subtitle}</p>

      <div className="alri-legal-meta">
        <span className="alri-legal-pill draft">{ui.draftBadge}</span>
        <span className="alri-legal-pill">
          {ui.versionLabel}: {LEGAL_VERSION}
        </span>
        <span className="alri-legal-pill">
          {ui.updatedLabel}: {LEGAL_UPDATED_AT}
        </span>
        <span className="alri-legal-pill">{LEGAL_HASH}</span>
      </div>

      <section className="alri-legal-accordion" aria-label={doc.title}>
        {doc.sections.map((sec) => {
          const isOpen = openId === sec.id;
          return (
            <div key={sec.id} className="alri-legal-item">
              <button
                type="button"
                className="alri-legal-trigger"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : sec.id)}
              >
                <span className="alri-legal-trigger-left">
                  <span className="alri-legal-num">{sec.num}.</span>
                  <span className="alri-legal-sec-title">{sec.title}</span>
                </span>
                <span className="alri-legal-icon" aria-hidden="true">
                  {isOpen ? '−' : '+'}
                </span>
              </button>

              {isOpen && (
                <div className="alri-legal-panel">
                  {sec.paragraphs?.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                  {sec.bullets && (
                    <ul>
                      {sec.bullets.map((b, idx) => (
                        <li key={idx}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </main>
  );
}
