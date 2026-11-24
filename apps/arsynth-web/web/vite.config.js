/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const licenseHeader = `<!--
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 -->\n`

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'alrigroup-license-header',
      transformIndexHtml(html) {
        const v = Date.now().toString(36)
        return html
          .replace('<!DOCTYPE html>', `<!DOCTYPE html>\n${licenseHeader}`)
          .replace('/main.js', `/main.js?v=${v}`)
          .replace('/main.css', `/main.css?v=${v}`)
      }
    }
  ],
  esbuild: {
    legalComments: 'none'
  },
  build: {
    target: 'es2018',
    cssCodeSplit: false,
    emptyOutDir: true,
    assetsInlineLimit: 65536,
    rollupOptions: {
      output: {
        entryFileNames: 'main.js',
        chunkFileNames: 'main.js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name && assetInfo.name.endsWith('.css')) return 'main.css'
          return 'assets/[name][extname]'
        }
      }
    }
  }
})
