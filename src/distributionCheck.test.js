import { onTestFinished } from 'vitest';

const {
  parseArguments,
  expectedGithubAssets,
  assertIzzyIdentity,
  izzyListsVersion,
  isWithinIzzyPropagationGrace,
  assertIzzyPage,
  izzyTarget,
  verifyIzzyMatch,
  assertSameMetadata,
  parseItchDownloads,
  assertItchExternalRelease,
  fetchItchDownload,
  fetchWithRetry,
} = require('../scripts/check-distribution');

const repository = 'mburgosfr-star/kelani-sbd-tracker';

test('resolves one Android APK and its checksum from the itch.io download page', () => {
  const apk = 'kelani-sbd-tracker-v2.0.80.apk';
  const upload = (id, name) => `
    <div class="upload">
      <a class="button download_btn" data-upload_id="${id}" href="javascript:void(0);">Download</a>
      <div class="info_column"><div class="upload_name"><strong class="name" title="${name}">${name}</strong></div></div>
    </div>`;
  const packageUpload = upload(24, apk);
  const checksumUpload = upload(25, `${apk}.sha256`);
  expect(parseItchDownloads(packageUpload + checksumUpload)).toEqual({
    version: '2.0.80', apkId: '24', checksumId: '25',
  });
  for (const html of [
    packageUpload,
    packageUpload + upload(25, 'kelani-sbd-tracker-v2.0.79.apk.sha256'),
    packageUpload + upload(24, `${apk}.sha256`),
    packageUpload + checksumUpload + upload(26, 'other.apk'),
  ]) {
    expect(() => parseItchDownloads(html)).toThrow(/matching Kelani APK and checksum pair/);
  }
});

test('accepts the single itch.io download only when it points to the official latest release', () => {
  const html = '<a data-upload_id="24">Download</a><div class="info_column"><div class="upload_name">' +
    '<strong title="Latest Android APK and checksum">';
  const url = `https://github.com/${repository}/releases/latest`;
  expect(parseItchDownloads(html)).toEqual({ externalId: '24' });
  expect(() => parseItchDownloads(html + html)).toThrow();
  expect(assertItchExternalRelease({ external: true, url })).toBe(url);
  expect(() => assertItchExternalRelease({ url })).toThrow();
  for (const suffix of ['/../tag/v2.0.82', '?unexpected=1']) {
    expect(() => assertItchExternalRelease({ external: true, url: url + suffix })).toThrow();
  }
});

test('uses the trusted repository for every local version', () => {
  expect(parseArguments([], { localVersion: '2.0.0' })).toEqual({
    version: '2.0.0',
    githubRepository: repository,
  });
});

test('current and explicit future releases default to the trusted repository', () => {
  expect(parseArguments([], { localVersion: '2.0.1' })).toEqual({
    version: '2.0.1',
    githubRepository: repository,
  });
  expect(parseArguments(
    ['--version', '2.0.1'],
    { localVersion: '2.0.0' }
  )).toEqual({
    version: '2.0.1',
    githubRepository: repository,
  });
});

test('requires exactly the expected immutable GitHub release assets', () => {
  const apk = {
    name: 'kelani-sbd-tracker-v2.0.1.apk',
    browser_download_url: 'https://example.test/app.apk',
  };
  const checksum = {
    name: 'kelani-sbd-tracker-v2.0.1.apk.sha256',
    browser_download_url: 'https://example.test/app.apk.sha256',
  };

  expect(expectedGithubAssets({ assets: [apk, checksum] }, '2.0.1')).toEqual({
    apk,
    checksum,
  });
  expect(() => expectedGithubAssets({ assets: [apk] }, '2.0.1')).toThrow();
  expect(() => expectedGithubAssets({ assets: [apk, checksum, { name: 'extra' }] }, '2.0.1')).toThrow();
});

test('requires Izzy version, package and links to the trusted repository', () => {
  const html = [
    '<tr><td><b>AppID:</b></td><td>com.kelani.sbdtracker</td></tr>',
    '<h4>Version 2.0.1 (2026-08-07)</h4>',
    `<a href='https://github.com/${repository}'>Source</a>`,
    `<a href='https://github.com/${repository}/issues'>Issues</a>`,
    `<a href='https://github.com/${repository}/releases'>ChangeLog</a>`,
    "<a href='/fdroid/repo/com.kelani.sbdtracker_101.apk'>Download</a>",
  ].join('\n');

  expect(assertIzzyPage(html, '2.0.1', repository)).toBe(
    'https://apt.izzysoft.de/fdroid/repo/com.kelani.sbdtracker_101.apk'
  );
  expect(izzyTarget(html, '2.0.1', repository).version).toBe('2.0.1');
  expect(izzyTarget(html, '2.0.10', repository).version).toBe('2.0.1');
  expect(() => izzyTarget(html, '2.0.0', repository)).toThrow();
  expect(() => izzyTarget(html.replace('Version', 'Unknown'), '2.0.2', repository)).toThrow();
  expect(() => izzyTarget(html.replace('/fdroid/', 'https://example.org/fdroid/'), '2.0.2', repository)).toThrow();
  expect(() => assertIzzyPage(html, '2.0.2', repository)).toThrow();
  expect(() => assertIzzyPage(html, '2.0.1', 'attacker/repository')).toThrow();
});

test('keeps Izzy identity failures hard during propagation', () => {
  const html = [
    '<tr><td><b>AppID:</b></td><td>com.kelani.sbdtracker</td></tr>',
    `<a href='https://github.com/${repository}'>Source</a>`,
    `<a href='https://github.com/${repository}/issues'>Issues</a>`,
    `<a href='https://github.com/${repository}/releases'>ChangeLog</a>`,
  ].join('\n');

  expect(() => assertIzzyIdentity(html, repository)).not.toThrow();
  expect(() => assertIzzyIdentity(
    html.replace('com.kelani.sbdtracker', 'com.fake.kelani'),
    repository
  )).toThrow();
  expect(() => assertIzzyIdentity(html, 'attacker/repository')).toThrow();
});

test('allows only a 24-hour grace period for a missing Izzy version', () => {
  const publishedAt = '2026-08-29T10:00:00.000Z';
  const release = { published_at: publishedAt };
  const publishedAtMs = Date.parse(publishedAt);
  const hour = 60 * 60 * 1000;

  expect(izzyListsVersion(
    '<h4>Version 2.0.22 (2026-08-29)</h4>',
    '2.0.22'
  )).toBe(true);
  expect(izzyListsVersion(
    '<h4>Version 2.0.21 (2026-08-26)</h4>',
    '2.0.22'
  )).toBe(false);
  expect(isWithinIzzyPropagationGrace(
    release,
    publishedAtMs + (23 * hour)
  )).toBe(true);
  expect(isWithinIzzyPropagationGrace(
    release,
    publishedAtMs + (24 * hour)
  )).toBe(false);
  expect(() => isWithinIzzyPropagationGrace(
    { published_at: 'invalid' },
    publishedAtMs
  )).toThrow();
  expect(() => isWithinIzzyPropagationGrace(
    release,
    publishedAtMs - 1
  )).toThrow();
});

test('requires matching package, versionName and versionCode in both APKs', () => {
  const metadata = {
    name: 'com.kelani.sbdtracker',
    versionName: '2.0.1',
    versionCode: '101',
  };

  expect(() => assertSameMetadata(metadata, metadata, '2.0.1')).not.toThrow();
  expect(() => assertSameMetadata(
    metadata,
    { ...metadata, versionCode: '102' },
    '2.0.1'
  )).toThrow();
  expect(() => assertSameMetadata(
    metadata,
    { ...metadata, name: 'com.kel.powerlifting' },
    '2.0.1'
  )).toThrow();
});

function expectRetries(host, seconds) {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  onTestFinished(() => {
    const calls = warn.mock.calls;
    warn.mockRestore();
    expect(calls).toEqual(seconds.map(delay => [
      expect.stringContaining(host),
    ]));
    calls.forEach(([message], index) => {
      expect(message).toContain(`Retrying after ${seconds[index]} seconds.`);
    });
  });
}

test('retries an itch.io rate limit only after Retry-After and returns the verified response path', async () => {
  expectRetries('itch.io', [60]);
  const ready = new Response('download');
  const limited = new Response(null, { status: 429, headers: { 'Retry-After': '60' } });
  const send = vi.fn().mockResolvedValueOnce(limited).mockResolvedValueOnce(ready);
  const wait = vi.fn().mockResolvedValue(undefined);

  await expect(fetchItchDownload(send, '/download_url', { wait })).resolves.toBe(ready);
  expect(wait).toHaveBeenCalledExactlyOnceWith(60000);
  expect(send).toHaveBeenCalledTimes(2);
});

test.each([
  [429, null, [15000, 45000], 3],
  [429, '300', [], 1],
  [403, null, [], 1],
])('fails closed on HTTP %s with Retry-After %s', async (status, retryAfter, waits, requests) => {
  expectRetries('itch.io', waits.map(ms => ms / 1000));
  const send = vi.fn(async () => new Response(null, {
    status,
    headers: retryAfter ? { 'Retry-After': retryAfter } : undefined,
  }));
  const wait = vi.fn().mockResolvedValue(undefined);
  await expect(fetchItchDownload(send, '/download_url', { wait })).rejects.toThrow(`HTTP ${status}`);
  expect(wait.mock.calls.flat()).toEqual(waits);
  expect(send).toHaveBeenCalledTimes(requests);
});

test('recovers from refusal and a temporary upstream failure within three requests', async () => {
  expectRetries('apt.izzysoft.de', [15, 50]);
  const wait = vi.fn();
  const ready = new Response('ready');
  const send = vi.fn()
    .mockRejectedValueOnce(new TypeError('fetch failed', { cause: { code: 'ECONNREFUSED' } }))
    .mockResolvedValueOnce(new Response(null, { status: 503, headers: { 'Retry-After': '50' } }))
    .mockResolvedValueOnce(ready);
  await expect(fetchWithRetry(send, 'apt.izzysoft.de', { wait })).resolves.toBe(ready);
  expect(wait.mock.calls.flat()).toEqual([15000, 50000]);
});

test('persistent refusal reports the host and fails after three attempts', async () => {
  expectRetries('apt.izzysoft.de', [15, 45]);
  const send = vi.fn().mockRejectedValue(new TypeError('fetch failed', { cause: { code: 'ECONNREFUSED' } }));
  const wait = vi.fn();
  await expect(fetchWithRetry(send, 'apt.izzysoft.de', { wait }))
    .rejects.toThrow('apt.izzysoft.de: ECONNREFUSED on attempt 3');
  expect(wait.mock.calls.flat()).toEqual([15000, 45000]);
  expect(send).toHaveBeenCalledTimes(3);
});

test('restarts an interrupted APK transfer before returning bytes', async () => {
  expectRetries('github.com', [15]);
  const send = vi.fn(async () => new Response('complete'));
  const consume = vi.fn(response => response.text())
    .mockRejectedValueOnce(new TypeError('terminated', { cause: { code: 'UND_ERR_SOCKET' } }));
  await expect(fetchWithRetry(send, 'github.com', { wait: vi.fn(), consume })).resolves.toBe('complete');
  expect(send).toHaveBeenCalledTimes(2);
});

test.each(['CERT_HAS_EXPIRED', 'ERR_TLS_CERT_ALTNAME_INVALID', 'ENOTFOUND'])(
  'does not retry %s', async code => {
    const error = new TypeError('fetch failed', { cause: { code } });
    const send = vi.fn().mockRejectedValue(error);
    await expect(fetchWithRetry(send, 'github.com', { wait: vi.fn() })).rejects.toBe(error);
    expect(send).toHaveBeenCalledTimes(1);
  }
);

test('never replays an ambiguous itch.io POST on a network failure', async () => {
  const send = vi.fn().mockRejectedValue(new TypeError('fetch failed', { cause: { code: 'ECONNRESET' } }));
  await expect(fetchItchDownload(send, '/download_url', { wait: vi.fn() })).rejects.toThrow('fetch failed');
  expect(send).toHaveBeenCalledTimes(1);
});

test.each(['github', 'izzy', 'all'])('selects the requested distribution scope %s', channel => {
  expect(parseArguments(['--channel', channel, '--version', '2.0.96'])).toEqual({
    channel, version: '2.0.96', githubRepository: repository,
  });
});

test('rejects unknown and incomplete distribution scopes', () => {
  expect(() => parseArguments(['--channel', 'other'])).toThrow(/Unknown/);
  expect(() => parseArguments(['--channel'])).toThrow(/incomplete/);
});

test('only the weekly job adds IzzyOnDroid, never itch.io', () => {
  const workflow = require('node:fs').readFileSync('.github/workflows/distribution-integrity.yml', 'utf8');
  expect(workflow.match(/- cron: .*/g)).toEqual(["- cron: '23 6 * * *'", "- cron: '41 8 * * 1'"]);
  expect(workflow).toContain("CHANNEL: ${{ github.event.schedule == '41 8 * * 1' && 'izzy' || 'github' }}");
  expect(workflow).toContain('npm run distribution:check -- --channel "$CHANNEL"');
  expect(workflow).not.toContain('itch.io');
});

test('a lagging mirror must match its exact release and have a lower build number', () => {
  const latest = { version: '2.6.0', versionCode: '206' };
  const old = { packageName: 'com.kelani.sbdtracker', version: '2.0.96', versionCode: '196', apkSha256: 'abc' };
  const apk = { name: old.packageName, versionName: old.version, versionCode: old.versionCode };
  expect(() => verifyIzzyMatch(latest, old, apk, 'abc')).not.toThrow();
  expect(() => verifyIzzyMatch(latest, old, apk, 'other')).toThrow();
  expect(() => verifyIzzyMatch(latest, old, { ...apk, versionCode: '195' }, 'abc')).toThrow();
  expect(() => verifyIzzyMatch({ ...latest, versionCode: '196' }, old, apk, 'abc')).toThrow();
});
