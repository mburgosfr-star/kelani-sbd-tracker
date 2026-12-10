import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { defineConfig, transformWithOxc } from 'vite';
import react from '@vitejs/plugin-react';
import { configDefaults } from 'vitest/config';

function transformSourceJsAsJsx() {
  return {
    name: 'kelani-jsx-in-js',
    enforce: 'pre',
    async transform(code, id) {
      if (!/\/src\/.*\.js$/.test(id)) return null;

      return transformWithOxc(code, id, {
        lang: 'jsx',
        jsx: {
          runtime: 'automatic',
        },
        sourcemap: true,
      });
    },
  };
}

function desktopSyncOrigin() {
  let origin;
  return {
    name: 'kelani-desktop-sync-origin',
    configResolved(config) {
      const env = config.env;
      origin = env.VITE_KELANI_SYNC_URL;
      if (config.command === 'build' && config.mode === 'production') {
        const pinned = parseEnv(readFileSync(resolve(config.envDir, '.env.production'), 'utf8'));
        if (origin !== pinned.VITE_KELANI_SYNC_URL ||
            env.VITE_KELANI_SYNC_PUBLIC_KEY !== pinned.VITE_KELANI_SYNC_PUBLIC_KEY) {
          throw new Error('Production sync settings must match .env.production');
        }
      } else if (!origin && !env.VITE_KELANI_SYNC_PUBLIC_KEY) {
        return;
      }
      if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(origin) ||
          !/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.VITE_KELANI_SYNC_PUBLIC_KEY ?? '')) {
        throw new Error('Invalid Kelani sync project URL or publishable key');
      }
    },
    generateBundle() {
      if (origin) this.emitFile({ type: 'asset', fileName: 'profile-sync-origin.json', source: JSON.stringify(origin) });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'kelani-webtest-cache',
      config(config, { command, mode }) {
        // A diagnostic middleware server or test run can rebuild Vite's default
        // dependency cache while an open browser still requests the old files.
        if (command === 'serve' && mode === 'development' && !config.server?.middlewareMode && !config.cacheDir) {
          return { cacheDir: `.vite/web-${config.server?.port ?? 3000}` };
        }
      },
    },
    desktopSyncOrigin(), transformSourceJsAsJsx(), react(),
  ],
  server: {
    port: 3000,
    strictPort: true,
  },
  optimizeDeps: {
    entries: ['index.html'],
    rolldownOptions: {
      moduleTypes: {
        '.js': 'jsx',
      },
      transform: {
        jsx: {
          runtime: 'automatic',
        },
      },
    },
  },
  build: {
    outDir: 'build',
    sourcemap: false,
  },
  test: {
    exclude: [...configDefaults.exclude, '.private/**', 'desktop/**', 'desktop-out/**'],
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.js',
  },
});
