/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

import React, { useState, useEffect } from 'react';
import Landing from './pages/Landing';
import Verify from './pages/Verify';
import Dashboard from './pages/Dashboard';
import { CookiePill } from './legal/CookiePill.jsx';
import { LegalView } from './legal/LegalView.jsx';
import './legal/legal.css';

function extractLegalKey(path, hash) {
  const m = (path || '').match(/^\/legal\/(terms|privacy|cookies)\/?$/) || (hash || '').match(/^#\/legal\/(terms|privacy|cookies)\/?$/);
  return m ? m[1] : null;
}

export default function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [currentHash, setCurrentHash] = useState(window.location.hash);
  const [cookieSignal, setCookieSignal] = useState(0);

  const searchParams = new URLSearchParams(window.location.search);
  const legalKey = extractLegalKey(currentPath, currentHash);
  const isDashboard = !legalKey && currentPath.startsWith('/dashboard');
  const isVerify = !legalKey && !isDashboard && (currentPath.startsWith('/verify') || searchParams.has('session') || searchParams.has('status') || searchParams.has('error'));

  const navigateTo = (path) => {
    if (window.location.pathname !== path || window.location.hash) {
      window.history.pushState({}, '', path);
    }
    setCurrentPath(window.location.pathname);
    setCurrentHash(window.location.hash);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onLocationChange = () => {
      setCurrentPath(window.location.pathname);
      setCurrentHash(window.location.hash);
    };
    window.addEventListener('popstate', onLocationChange);
    window.addEventListener('hashchange', onLocationChange);
    return () => {
      window.removeEventListener('popstate', onLocationChange);
      window.removeEventListener('hashchange', onLocationChange);
    };
  }, []);

  const openCookieManager = () => setCookieSignal((n) => n + 1);

  return (
    <>
      <div className="bg-grid-overlay"></div>
      <div className="atmospheric-aura"></div>
      {legalKey ? (
        <LegalView docKey={legalKey} lang="en" onNavigate={navigateTo} />
      ) : isDashboard ? (
        <Dashboard />
      ) : isVerify ? (
        <Verify onNavigate={navigateTo} onManageCookies={openCookieManager} />
      ) : (
        <Landing onNavigate={navigateTo} onManageCookies={openCookieManager} />
      )}
      <CookiePill lang="en" forceOpenSignal={cookieSignal} />
    </>
  );
}
