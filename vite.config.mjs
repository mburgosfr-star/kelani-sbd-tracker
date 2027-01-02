import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { defineConfig, loadEnv, transformWithOxc } from 'vite';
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

// A separate release workspace can supply the display label during development.
// Only the version string is exposed to the client.
function previewVersion() {
  let manifest;
  return {
    name: 'kelani-preview-version',
    apply: (_, env) => env.command === 'serve' && env.mode === 'development',
    config(config, { mode }) {
      const root = resolve(config.root || '.');
      const { KELANI_RELEASE_MANIFEST: file } = loadEnv(mode, root, 'KELANI_RELEASE_MANIFEST');
      if (!file) return;
      manifest = resolve(root, file);
      try {
        const { version } = JSON.parse(readFileSync(manifest, 'utf8'));
        if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Invalid release version');
        return { define: { 'import.meta.env.VITE_RELEASE_VERSION': JSON.stringify(version) } };
      } catch {
        console.warn('Release version unavailable. Using the local preview version.');
      }
    },
    configureServer(server) {
      if (!manifest) return;
      server.watcher.add(manifest);
      server.watcher.on('all', (event, path) => {
        if (path === manifest && event === 'change') void server.restart();
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [
    previewVersion(),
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
    // Keep reusable modules cacheable across UI updates without deferring offline features.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules\/(react|react-dom|scheduler)\// },
            { name: 'language', test: /src\/translations\.js$/ },
            { name: 'training', test: /src\/smartTrainingEngine\.js$/ },
            { name: 'profile', test: /src\/ProfileSyncSection\.js$/ },
          ],
        },
      },
    },
    sourcemap: false,
  },
  test: {
    exclude: [...configDefaults.exclude, '.private/**', 'desktop/**', 'desktop-out/**'],
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.js',
  },
});
