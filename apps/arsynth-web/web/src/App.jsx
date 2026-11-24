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

export default function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const searchParams = new URLSearchParams(window.location.search);
  const isVerify = currentPath.startsWith('/verify') || searchParams.has('session') || searchParams.has('status') || searchParams.has('error');

  useEffect(() => {
    const onLocationChange = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', onLocationChange);
    return () => window.removeEventListener('popstate', onLocationChange);
  }, []);

  return (
    <>
      <div className="bg-grid-overlay"></div>
      <div className="atmospheric-aura"></div>
      {isVerify ? <Verify /> : <Landing />}
    </>
  );
}
