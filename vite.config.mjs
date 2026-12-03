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
      const env = loadEnv(config.mode, config.envDir, 'VITE_KELANI_SYNC_');
      origin = env.VITE_KELANI_SYNC_URL;
      if (!origin && !env.VITE_KELANI_SYNC_PUBLIC_KEY) return;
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
  plugins: [desktopSyncOrigin(), transformSourceJsAsJsx(), react()],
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
