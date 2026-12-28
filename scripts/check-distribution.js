#!/usr/bin/env node

const fs = require('fs');
const os = require('os');
const path = require('path');
const { setTimeout: delay } = require('node:timers/promises');

const {
  packageName,
  releaseCertificateSha256,
  fail,
  sha256File,
  findAndroidSdk,
  getApkMetadata,
  assertSignedV2,
} = require('./release-common');

const defaultRepository = 'mburgosfr-star/kelani-sbd-tracker';
const trustedSourceRepository = 'mburgosfr-star/kelani-sbd-tracker';
const izzyBaseUrl = 'https://apt.izzysoft.de';
const itchPageUrl = new URL('https://kelburgos.itch.io/kelani-sbd-tracker-android');
const izzyPropagationGraceMs = 24 * 60 * 60 * 1000;

function parseArguments(argv, { localVersion } = {}) {
  const resolvedLocalVersion = localVersion || JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')
  ).version;
  const options = {
    version: resolvedLocalVersion,
    githubRepository: defaultRepository,
  };
  let repositoryWasExplicit = false;

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    const value = argv[index + 1];

    if (argument === '--version' && value) {
      options.version = value;
      index += 1;
    } else if (argument === '--channel' && ['github', 'izzy', 'all'].includes(value)) {
      options.channel = value;
      index += 1;
    } else if (argument === '--github-repo' && value) {
      options.githubRepository = value;
      repositoryWasExplicit = true;
      index += 1;
    } else {
      fail(`Unknown or incomplete argument: ${argument}`);
    }
  }

  if (!options.version || !/^\d+\.\d+\.\d+$/.test(options.version)) {
    fail('Release version must have the form X.Y.Z.');
  }

  if (!repositoryWasExplicit && options.version !== resolvedLocalVersion) {
    options.githubRepository = defaultRepository;
  }

  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(options.githubRepository)) {
    fail(`Invalid GitHub repository: ${options.githubRepository}`);
  }

  return options;
}

function fetchResponse(url, options = {}) {
  const headers = {
    'User-Agent': 'kelani-distribution-integrity-check',
    Accept: options.accept || '*/*',
  };

  const parsedUrl = new URL(url);
  const githubToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;

  if (parsedUrl.hostname === 'api.github.com' && githubToken) {
    headers.Authorization = `Bearer ${githubToken}`;
    headers['X-GitHub-Api-Version'] = '2022-11-28';
  }

  return fetchWithRetry(() => fetch(url, {
    redirect: 'follow', headers, signal: AbortSignal.timeout(60000),
  }), parsedUrl.hostname, { consume: options.consume });
}

async function download(url, destination) {
  const content = await fetchResponse(url, { consume: response => response.arrayBuffer() });
  fs.writeFileSync(destination, Buffer.from(content));
}

function expectedGithubAssets(release, version) {
  const apkName = `kelani-sbd-tracker-v${version}.apk`;
  const checksumName = `${apkName}.sha256`;
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const apk = assets.filter(asset => asset?.name === apkName);
  const checksum = assets.filter(asset => asset?.name === checksumName);

  if (apk.length !== 1 || checksum.length !== 1 || assets.length !== 2) {
    fail(
      `GitHub release v${version} must contain exactly ${apkName} and ${checksumName}.`
    );
  }

  return { apk: apk[0], checksum: checksum[0] };
}

function assertIzzyIdentity(html, repository) {
  const sourceUrl = `https://github.com/${repository}`;

  if (!html.includes(`AppID:</b></td><td>${packageName}</td>`)) {
    fail(`IzzyOnDroid page does not identify ${packageName}.`);
  }

  for (const expectedUrl of [
    sourceUrl,
    `${sourceUrl}/issues`,
    `${sourceUrl}/releases`,
  ]) {
    if (!html.includes(`href='${expectedUrl}'`)) {
      fail(`IzzyOnDroid is missing expected link: ${expectedUrl}`);
    }
  }
}

function izzyListsVersion(html, version) {
  const escapedVersion = version.replace(/\./g, '\\.');
  return new RegExp(`Version ${escapedVersion} \\(`).test(html);
}

function isWithinIzzyPropagationGrace(release, nowMs = Date.now()) {
  const publishedAtMs = Date.parse(release?.published_at || '');

  if (!Number.isFinite(publishedAtMs)) {
    fail('GitHub release published_at is missing or invalid.');
  }

  const ageMs = nowMs - publishedAtMs;

  if (ageMs < 0) {
    fail('GitHub release publication time is in the future.');
  }

  return ageMs < izzyPropagationGraceMs;
}

function assertIzzyPage(html, version, repository) {
  assertIzzyIdentity(html, repository);

  if (!izzyListsVersion(html, version)) {
    fail(`IzzyOnDroid does not list version ${version}.`);
  }

  const apkPath = html.match(/href=['"](\/fdroid\/repo\/com\.kelani\.sbdtracker_\d+\.apk)['"]/)?.[1];
  if (!apkPath) fail('Could not find the IzzyOnDroid APK download link.');
  return new URL(apkPath, izzyBaseUrl).toString();
}

function izzyTarget(html, latest, repository) {
  const version = html.match(/<h4\b[^>]*>\s*Version (\d+\.\d+\.\d+) \(/)?.[1];
  if (!version) fail('Cannot identify the current IzzyOnDroid version.');
  const url = assertIzzyPage(html, version, repository);
  if (version !== latest) {
    const target = latest.split('.').map(Number);
    const difference = version.split('.').map((part, i) => Number(part) - target[i]).find(n => n !== 0);
    if (!(difference < 0) || izzyListsVersion(html, latest)) {
      fail('Unexpected IzzyOnDroid version or download order.');
    }
  }
  return { version, url };
}

function verifyIzzyMatch(latest, reference, metadata, hash) {
  assertSameMetadata({ name: reference.packageName, versionName: reference.version,
    versionCode: reference.versionCode }, metadata, reference.version);
  if (reference.apkSha256 !== hash) fail('APK hash differs between IzzyOnDroid and its GitHub release.');
  if (reference.version !== latest.version && Number(reference.versionCode) >= Number(latest.versionCode)) {
    fail('Older IzzyOnDroid release must have a lower versionCode.');
  }
}

function assertApkMetadata(metadata, version, label) {
  if (metadata.name !== packageName || metadata.versionName !== version ||
      !/^\d+$/.test(metadata.versionCode)) {
    fail(`${label} APK metadata does not match ${packageName} v${version}.`);
  }
}

function assertSameMetadata(githubMetadata, mirrorMetadata, version, mirror = 'IzzyOnDroid') {
  assertApkMetadata(githubMetadata, version, 'GitHub');
  assertApkMetadata(mirrorMetadata, version, mirror);

  if (githubMetadata.versionCode !== mirrorMetadata.versionCode) {
    fail(
      `versionCode differs: GitHub ${githubMetadata.versionCode}, ` +
      `${mirror} ${mirrorMetadata.versionCode}.`
    );
  }
}

function parseItchDownloads(html) {
  const files = [...html.matchAll(/<a\b[^>]*\bdata-upload_id="(\d+)"[^>]*>[^<]*<\/a>\s*<div class="info_column">\s*<div class="upload_name">\s*<strong\b[^>]*\btitle="([^"]+)"/g)];
  if (files.length === 1 && files[0][2] === 'Latest Android APK and checksum') {
    return { externalId: files[0][1] };
  }
  const apk = files.filter(file => file[2].endsWith('.apk'));
  const checksum = files.filter(file => file[2].endsWith('.apk.sha256'));
  const version = apk[0]?.[2].match(/^kelani-sbd-tracker-v(\d+\.\d+\.\d+)\.apk$/)?.[1];
  if (!version || apk.length !== 1 || checksum.length !== 1 || checksum[0][2] !== `${apk[0][2]}.sha256` ||
      apk[0][1] === checksum[0][1]) {
    fail('itch.io must offer exactly one matching Kelani APK and checksum pair.');
  }
  return { version, apkId: apk[0][1], checksumId: checksum[0][1] };
}

const transientCodes = new Set([
  'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN', 'EHOSTUNREACH',
  'ENETUNREACH', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT', 'UND_ERR_SOCKET',
]);

async function fetchWithRetry(send, host, {
  wait = delay, now = Date.now, readOnly = true, allowRedirect = false,
  consume = response => response,
} = {}) {
  const fallbackDelaysMs = [15000, 45000];
  const maxDelayMs = 120000;
  for (let attempt = 0; ; attempt += 1) {
    let response;
    let failure;
    try {
      response = await send();
      if (response.ok || (allowRedirect && [301, 302, 303, 307, 308].includes(response.status))) {
        return await consume(response);
      }
    } catch (error) {
      const code = error.cause?.code || error.code;
      const timeout = error.name === 'TimeoutError';
      if (!readOnly || (!timeout && !transientCodes.has(code))) throw error;
      failure = `${host}: ${timeout ? 'timeout' : code} on attempt ${attempt + 1}.`;
    }
    if (!failure) {
      failure = `${host} returned HTTP ${response.status}.`;
      if (response.status !== 429 &&
          !(readOnly && [408, 500, 502, 503, 504].includes(response.status))) fail(failure);
    }
    if (attempt >= fallbackDelaysMs.length) fail(failure);
    const retryAfter = response?.headers.get('retry-after')?.trim();
    let waitMs = fallbackDelaysMs[attempt];
    if (retryAfter) {
      const requestedDelayMs = /^\d+$/.test(retryAfter)
        ? Number(retryAfter) * 1000
        : Date.parse(retryAfter) - now();
      if (requestedDelayMs > maxDelayMs) fail(`${failure} Retry-After exceeds 120 seconds.`);
      if (Number.isFinite(requestedDelayMs)) waitMs = Math.max(waitMs, requestedDelayMs);
    }
    if (!response?.bodyUsed) await response?.body?.cancel();
    console.warn(`${failure} Retrying after ${waitMs / 1000} seconds.`);
    await wait(waitMs);
  }
}

function fetchItchDownload(send, endpoint, options = {}) {
  // A session POST may already have reached itch.io. Only replay explicit rate limits.
  return fetchWithRetry(send, `itch.io download flow at ${endpoint}`, { readOnly: false, ...options });
}

async function getItchDownloads() {
  const cookies = new Map();
  let csrf;
  async function request(url, page) {
    const headers = { 'User-Agent': 'kelani-distribution-integrity-check' };
    if (cookies.size) headers.Cookie = [...cookies.values()].join('; ');
    if (page) {
      headers.Origin = itchPageUrl.origin;
      headers.Referer = page.href;
      headers['X-Requested-With'] = 'XMLHttpRequest';
    }
    const response = await fetchItchDownload(() => fetch(url, {
      headers, redirect: 'error', signal: AbortSignal.timeout(30000),
      ...(page && { method: 'POST', body: new URLSearchParams({ csrf_token: csrf }) }),
    }), url.pathname, { readOnly: !page });
    for (const value of response.headers.getSetCookie()) {
      const cookie = value.split(';', 1)[0];
      cookies.set(cookie.split('=', 1)[0], cookie);
    }
    if (page) return response.json();
    const html = await response.text();
    csrf = html.match(/<meta name="csrf_token" value="([^"]+)"/)?.[1];
    if (!csrf) fail('itch.io download flow is missing its CSRF token.');
    return html;
  }

  await request(itchPageUrl);
  const session = await request(new URL(`${itchPageUrl.href}/download_url`), itchPageUrl);
  if (typeof session.url !== 'string') fail('itch.io did not offer a free download page.');
  const page = new URL(session.url, itchPageUrl);
  if (page.origin !== itchPageUrl.origin || !page.pathname.startsWith(`${itchPageUrl.pathname}/download/`)) {
    fail('itch.io returned an unexpected download page.');
  }
  const files = parseItchDownloads(await request(page));

  const requestUpload = id =>
    request(new URL(`${itchPageUrl.href}/file/${id}?source=game_download&as_props=1`), page);
  if (files.externalId) {
    const response = await requestUpload(files.externalId);
    return { latestUrl: assertItchExternalRelease(response) };
  }

  async function resolveUpload(id) {
    const response = await requestUpload(id);
    if (!response.url || response.external || response.lightbox || response.errors) {
      fail('itch.io did not offer a direct public file download.');
    }
    const url = new URL(response.url);
    if (url.protocol !== 'https:' || !/^itchio-mirror\.[a-f0-9]+\.r2\.cloudflarestorage\.com$/.test(url.hostname)) {
      fail('itch.io returned an unexpected file storage host.');
    }
    return url;
  }

  const [apk, checksum] = await Promise.all([resolveUpload(files.apkId), resolveUpload(files.checksumId)]);
  return { version: files.version, apk, checksum };
}

function assertItchExternalRelease(response) {
  const expected = `https://github.com/${trustedSourceRepository}/releases/latest`;
  if (response.external !== true || response.url !== expected || response.lightbox || response.errors) {
    fail('itch.io did not link to the latest official GitHub release.');
  }
  return expected;
}

async function checkItchExternalRelease(latestUrl, workDir) {
  const api = `https://api.github.com/repos/${trustedSourceRepository}/releases/latest`;
  const [official, redirect] = await Promise.all([
    fetchResponse(api, { consume: r => r.json() }),
    fetchWithRetry(() => fetch(latestUrl, { redirect: 'manual', signal: AbortSignal.timeout(30000) }),
      'github.com', { allowRedirect: true }),
  ]);
  const version = official.tag_name?.match(/^v(\d+\.\d+\.\d+)$/)?.[1];
  const target = redirect.headers.get('location');
  if (!version || official.draft || official.prerelease || ![301, 302, 303, 307, 308].includes(redirect.status) ||
      !target || new URL(target, latestUrl).href !== `https://github.com/${trustedSourceRepository}/releases/tag/v${version}`) {
    fail('itch.io download did not resolve to the final public GitHub release.');
  }

  const assets = expectedGithubAssets(official, version);
  const apk = path.join(workDir, 'github.apk');
  const checksum = `${apk}.sha256`;
  await Promise.all([
    download(assets.apk.browser_download_url, apk),
    download(assets.checksum.browser_download_url, checksum),
  ]);

  const hash = sha256File(apk);
  if (fs.readFileSync(checksum, 'utf8').match(/^([a-f0-9]{64})\s+/i)?.[1]?.toLowerCase() !== hash) {
    fail('The GitHub APK linked from itch.io does not match its checksum.');
  }
  const sdkDir = findAndroidSdk();
  const metadata = getApkMetadata(apk, sdkDir);
  if (metadata.name !== packageName || metadata.versionName !== version || !/^\d+$/.test(metadata.versionCode)) {
    fail(`The GitHub APK linked from itch.io has unexpected metadata for v${version}.`);
  }
  assertSignedV2(apk, sdkDir);
  console.log(`✅ itch.io: official GitHub link to ${version} (${metadata.versionCode}), checksum and release certificate verified`);
  return { version, versionCode: metadata.versionCode, apkSha256: hash };
}

async function checkItchDistribution({ workDir, version, release, githubRepository }) {
  const itch = await getItchDownloads();
  if (itch.latestUrl) return checkItchExternalRelease(itch.latestUrl, workDir);
  const itchTag = `v${itch.version}`;
  const official = itch.version === version ? release : await (
    await fetchResponse(`https://api.github.com/repos/${githubRepository}/releases/tags/${itchTag}`)
  ).json();
  if (official.tag_name !== itchTag || official.draft || official.prerelease) {
    fail(`itch.io version ${itch.version} does not have a final public GitHub release.`);
  }
  const assets = expectedGithubAssets(official, itch.version);
  const referenceName = itch.version === version ? 'github.apk' : 'itch-reference.apk';
  const githubApk = path.join(workDir, referenceName);
  const githubChecksum = path.join(workDir, `${referenceName}.sha256`);
  const itchApk = path.join(workDir, 'itch.apk');
  const itchChecksum = path.join(workDir, 'itch.apk.sha256');

  async function downloadItch(url, destination) {
    const bytes = await fetchWithRetry(
      () => fetch(url, { redirect: 'error', signal: AbortSignal.timeout(60000) }),
      new URL(url).hostname, { consume: response => response.arrayBuffer() }
    );
    fs.writeFileSync(destination, Buffer.from(bytes));
  }

  await Promise.all([
    download(assets.apk.browser_download_url, githubApk),
    download(assets.checksum.browser_download_url, githubChecksum),
    downloadItch(itch.apk, itchApk),
    downloadItch(itch.checksum, itchChecksum),
  ]);
  const githubHash = sha256File(githubApk);
  const referenceChecksum = fs.readFileSync(githubChecksum);
  if (referenceChecksum.toString().match(/^([a-f0-9]{64})\s+/i)?.[1]?.toLowerCase() !== githubHash ||
      !referenceChecksum.equals(fs.readFileSync(itchChecksum)) || sha256File(itchApk) !== githubHash) {
    fail('itch.io APK or checksum differs from the official GitHub release.');
  }
  const sdkDir = findAndroidSdk();
  const metadata = getApkMetadata(itchApk, sdkDir);
  assertSameMetadata(getApkMetadata(githubApk, sdkDir), metadata, itch.version, 'itch.io');
  assertSignedV2(itchApk, sdkDir);
  console.log(`✅ itch.io: ${itch.version} (${metadata.versionCode}), checksum and release certificate verified`);
  if (itch.version !== version) {
    console.warn(`⚠️ itch.io offers ${itch.version}; this run targets ${version}.`);
  }
  return { version: itch.version, versionCode: metadata.versionCode, apkSha256: githubHash };
}

async function checkDistribution({
  version,
  githubRepository,
  channel = 'all',
  nowMs = Date.now(),
}) {
  const tag = `v${version}`;
  const releaseApi =
    `https://api.github.com/repos/${githubRepository}/releases/tags/${tag}`;
  const izzyPageUrl = `${izzyBaseUrl}/packages/${packageName}/`;
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kelani-distribution-'));

  try {
    const release = await fetchResponse(releaseApi, {
      accept: 'application/vnd.github+json', consume: r => r.json(),
    });

    if (release.tag_name !== tag || release.draft || release.prerelease) {
      fail(`GitHub release ${tag} is missing or is not a final public release.`);
    }

    const assets = expectedGithubAssets(release, version);
    const githubApkPath = path.join(workDir, 'github.apk');
    const githubChecksumPath = path.join(workDir, 'github.apk.sha256');
    await Promise.all([
      download(assets.apk.browser_download_url, githubApkPath),
      download(assets.checksum.browser_download_url, githubChecksumPath),
    ]);
    const githubHash = sha256File(githubApkPath);
    const checksumText = fs.readFileSync(githubChecksumPath, 'utf8').trim();
    if (checksumText.match(/^([0-9a-f]{64})\s+/i)?.[1]?.toLowerCase() !== githubHash) {
      fail('GitHub checksum asset does not match the GitHub APK.');
    }
    const sdkDir = findAndroidSdk();
    const githubMetadata = getApkMetadata(githubApkPath, sdkDir);
    assertApkMetadata(githubMetadata, version, 'GitHub');
    assertSignedV2(githubApkPath, sdkDir);
    const verified = {
      version, versionCode: githubMetadata.versionCode, packageName,
      apkSha256: githubHash, certificateSha256: releaseCertificateSha256,
    };
    console.log(`✅ GitHub v${version} (${verified.versionCode}) verified, SHA-256: ${githubHash}`);
    if (channel === 'github') return verified;

    if (channel === 'all') fs.mkdirSync(path.join(workDir, 'itch'));
    const itch = channel === 'all'
      ? await checkItchDistribution({ workDir: path.join(workDir, 'itch'), version, release, githubRepository })
      : undefined;
    const izzyHtml = await fetchResponse(izzyPageUrl, { accept: 'text/html', consume: r => r.text() });
    const target = izzyTarget(izzyHtml, version, trustedSourceRepository);
    const behind = target.version !== version;
    // The GitHub-only branch verifies the exact public tag, APK, checksum and signer.
    const reference = behind
      ? await checkDistribution({ channel: 'github', githubRepository, version: target.version })
      : verified;
    const izzyApkPath = path.join(workDir, 'izzy.apk');
    await download(target.url, izzyApkPath);
    const metadata = getApkMetadata(izzyApkPath, sdkDir);
    verifyIzzyMatch(verified, reference, metadata, sha256File(izzyApkPath));
    assertSignedV2(izzyApkPath, sdkDir);
    if (behind) {
      const status = isWithinIzzyPropagationGrace(release, nowMs) ? 'pending-izzy-propagation' : 'verified-older-release';
      console.warn(`::warning::IzzyOnDroid v${target.version} matches its official GitHub APK. Latest GitHub release is v${version}.`);
      return { ...verified, izzy: reference, status, itch };
    }
    console.log(`✅ IzzyOnDroid matches GitHub: ${izzyPageUrl}`);
    return { ...verified, itch };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  await checkDistribution(options);
}

if (require.main === module) {
  main().catch(error => {
    console.error(`\nERROR: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = {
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
  checkDistribution,
  fetchItchDownload,
  fetchWithRetry,
};
