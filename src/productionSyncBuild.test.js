// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { build } from 'vite';
import { sanitizedBuildEnv } from '../scripts/release-common';

const publicSettings = readFileSync(new URL('../.env.production', import.meta.url), 'utf8');
const { VITE_KELANI_SYNC_URL: url, VITE_KELANI_SYNC_PUBLIC_KEY: key } = parseEnv(publicSettings);
let root;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'kelani-sync-build-'));
  vi.stubEnv('VITE_KELANI_SYNC_URL', undefined);
  vi.stubEnv('VITE_KELANI_SYNC_PUBLIC_KEY', undefined);
  writeFileSync(join(root, '.env.production'), publicSettings);
  writeFileSync(join(root, 'entry.js'), 'console.log(import.meta.env.VITE_KELANI_SYNC_PUBLIC_KEY)');
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true });
});

function buildFixture() {
  return build({
    root,
    configFile: resolve('vite.config.mjs'),
    mode: 'production',
    logLevel: 'silent',
    build: { write: false, rolldownOptions: { input: join(root, 'entry.js') } },
  });
}

test('a checkout with just the tracked settings builds the client key and desktop origin', async () => {
  const { output } = await buildFixture();
  const origin = output.find(asset => asset.fileName === 'profile-sync-origin.json');
  expect(JSON.parse(origin.source)).toBe(url);
  expect(output.find(file => file.type === 'chunk').code).toContain(key);
});

test('missing production settings stop the build even when the shell has both values', async () => {
  rmSync(join(root, '.env.production'));
  vi.stubEnv('VITE_KELANI_SYNC_URL', url);
  vi.stubEnv('VITE_KELANI_SYNC_PUBLIC_KEY', key);
  await expect(buildFixture()).rejects.toThrow('.env.production');
});

test('an empty production configuration cannot silently disable sync', async () => {
  writeFileSync(join(root, '.env.production'), '');
  await expect(buildFixture()).rejects.toThrow('Invalid Kelani sync project URL or publishable key');
});

test('a different key from a local file stops the build', async () => {
  writeFileSync(join(root, '.env.production.local'), 'VITE_KELANI_SYNC_PUBLIC_KEY=sb_publishable_test');
  await expect(buildFixture()).rejects.toThrow('Production sync settings must match .env.production');
});

test('the isolated Android build discards sync settings inherited from the shell', () => {
  vi.stubEnv('VITE_KELANI_SYNC_URL', 'https://other.supabase.co');
  vi.stubEnv('VITE_KELANI_SYNC_PUBLIC_KEY', 'sb_publishable_test');
  expect(sanitizedBuildEnv()).not.toHaveProperty('VITE_KELANI_SYNC_URL');
  expect(sanitizedBuildEnv()).not.toHaveProperty('VITE_KELANI_SYNC_PUBLIC_KEY');
});
