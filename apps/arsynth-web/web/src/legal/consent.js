/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE PERMISSIVE
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

import { LEGAL_VERSION } from './legalData.js';

const STORAGE_KEY = 'alri_consent_v1';

export const DEFAULT_CATEGORIES = {
  essential: true,
  analytics: false,
  marketing: false,
};

export function getConsent() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== LEGAL_VERSION || !parsed.categories) {
      return null;
    }
    return {
      version: parsed.version,
      timestamp: parsed.timestamp,
      categories: {
        essential: true,
        analytics: Boolean(parsed.categories.analytics),
        marketing: Boolean(parsed.categories.marketing),
      },
    };
  } catch {
    return null;
  }
}

export function hasConsent(category) {
  if (category === 'essential') return true;
  const current = getConsent();
  if (!current) return false;
  return Boolean(current.categories[category]);
}

export function saveConsent(categories) {
  const record = {
    version: LEGAL_VERSION,
    timestamp: new Date().toISOString(),
    categories: {
      essential: true,
      analytics: Boolean(categories?.analytics),
      marketing: Boolean(categories?.marketing),
    },
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
      window.dispatchEvent(new CustomEvent('alri:consent-changed', { detail: record }));
    } catch {
      // Ignore storage quota / private mode failures gracefully
    }
  }
  return record;
}
