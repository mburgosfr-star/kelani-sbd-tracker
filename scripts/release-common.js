const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, spawnSync, execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const packageName = 'com.kelani.sbdtracker';
const releaseCertificateSha256 = '15d23f2e5ee95ebc2a530b48be6f27dad7a568f722bc819f4571b3470a2ff39d';
const fallbackJavaHome = '/usr/lib/jvm/java-21-openjdk-amd64';

async function runLiveLogged(label, command, args, options, logPath) {
  const relativeLogPath = path.relative(root, logPath);
  const startedAt = Date.now();
  const log = fs.openSync(logPath, 'w');
  const commandLine = '$ ' + [command, ...args].join(' ') + '\n';
  process.stdout.write(commandLine);
  try {
    fs.writeFileSync(log, commandLine);
    await new Promise((resolve, reject) => {
      const child = spawn(command, args, {
        cwd: options.cwd || root,
        env: options.env || process.env,
        stdio: ['ignore', 'pipe', 'pipe'],
        shell: false,
      });

      for (const [source, destination] of [
        [child.stdout, process.stdout],
        [child.stderr, process.stderr],
      ]) {
        source.on('data', chunk => {
          try {
            fs.writeFileSync(log, chunk);
          } catch (error) {
            child.kill();
            reject(error);
          }
          if (!destination.write(chunk)) {
            source.pause();
            destination.once('drain', () => source.resume());
          }
        });
      }
      child.once('error', reject);
      child.once('close', (code, signal) => {
        if (code === 0) resolve();
        else reject(new Error(signal ? `Signal: ${signal}` : `Exit code: ${code}`));
      });
    });
  } catch (error) {
    fail(`${label} failed. ${error.message}\nFull log: ${relativeLogPath}`);
  } finally {
    fs.closeSync(log);
  }

  const elapsed = Math.round((Date.now() - startedAt) / 1000);
  console.log(`✅ ${label} passed in ${elapsed}s (log: ${relativeLogPath})`);
}

function fail(message) {
  const error = new Error(message);
  error.name = 'ReleaseError';
  throw error;
}

function run(command, args = [], options = {}) {
  const capture = Boolean(options.capture);
  const result = spawnSync(command, args, {
    cwd: options.cwd || root,
    env: options.env || process.env,
    encoding: capture ? 'utf8' : undefined,
    stdio: capture ? 'pipe' : 'inherit',
    shell: false,
  });

  if (result.status !== 0) {
    const stdout = capture ? String(result.stdout || '').trim() : '';
    const stderr = capture ? String(result.stderr || '').trim() : '';

    fail([
      `Command failed: ${command} ${args.join(' ')}`,
      stdout,
      stderr,
    ].filter(Boolean).join('\n'));
  }

  return capture ? String(result.stdout || '').trim() : '';
}

function runLogged(label, command, args = [], options = {}) {
  const logDir = options.logDir || path.join(root, 'release', 'logs');
  const logName = options.logName ||
    `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.log`;
  const logPath = path.join(logDir, logName);

  fs.mkdirSync(logDir, { recursive: true });
  console.log(`\n> ${label}`);

  if (options.live) {
    return runLiveLogged(label, command, args, options, logPath);
  }

  const result = spawnSync(command, args, {
    cwd: options.cwd || root,
    env: options.env || process.env,
    encoding: 'utf8',
    stdio: 'pipe',
    shell: false,
    maxBuffer: options.maxBuffer || 64 * 1024 * 1024,
  });
  const combined = [result.stdout, result.stderr]
    .filter(Boolean)
    .join(result.stdout && result.stderr ? '\n' : '');

  fs.writeFileSync(logPath, combined);

  if (result.error || result.signal || result.status !== 0) {
    const tail = combined
      .trim()
      .split(/\r?\n/)
      .slice(-80)
      .join('\n');

    fail([
      `${label} failed.`,
      result.error?.message,
      result.signal ? `Signal: ${result.signal}` : '',
      Number.isInteger(result.status) ? `Exit code: ${result.status}` : '',
      tail,
      `Full log: ${path.relative(root, logPath)}`,
    ].filter(Boolean).join('\n'));
  }

  console.log(
    `✅ ${label} passed (log: ${path.relative(root, logPath)})`
  );

  return combined;
}

function output(command, args = [], options = {}) {
  return run(command, args, {
    ...options,
    capture: true,
  });
}

function sha256Buffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function sha256File(filePath) {
  if (!fs.existsSync(filePath)) fail(`Missing file: ${filePath}`);
  return sha256Buffer(fs.readFileSync(filePath));
}

function readJson(filePath) {
  if (!fs.existsSync(filePath)) fail(`Missing file: ${filePath}`);
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function readVersionInfo(base = root) {
  const pkg = readJson(path.join(base, 'package.json'));
  const lock = readJson(path.join(base, 'package-lock.json'));
  const gradle = fs.readFileSync(
    path.join(base, 'android/app/build.gradle'),
    'utf8'
  );

  const versionName = pkg.version;
  const versionNameMatch = gradle.match(/versionName\s+"([^"]+)"/);
  const versionCodeMatch = gradle.match(/versionCode\s+(\d+)/);

  if (!versionName) fail('package.json version is missing.');
  if (!versionNameMatch) fail('Android versionName is missing.');
  if (!versionCodeMatch) fail('Android versionCode is missing.');

  if (versionNameMatch[1] !== versionName) {
    fail(
      `Android versionName mismatch: ` +
      `${versionNameMatch[1]} !== ${versionName}`
    );
  }

  if (lock.version && lock.version !== versionName) {
    fail(
      `package-lock.json version mismatch: ` +
      `${lock.version} !== ${versionName}`
    );
  }

  if (
    lock.packages?.['']?.version &&
    lock.packages[''].version !== versionName
  ) {
    fail(
      `package-lock root version mismatch: ` +
      `${lock.packages[''].version} !== ${versionName}`
    );
  }

  return {
    versionName,
    versionCode: Number(versionCodeMatch[1]),
    packageName,
  };
}

function getHeadCommit(base = root) {
  return output('git', ['rev-parse', 'HEAD'], { cwd: base });
}

function getStatusLines(base = root) {
  const status = output('git', ['status', '--porcelain'], {
    cwd: base,
  });

  return status
    .split('\n')
    .map(line => line.trimEnd())
    .filter(Boolean);
}

function assertCleanSourceTreeExceptRelease(base = root) {
  const bad = getStatusLines(base).filter(line => {
    const file = line.slice(3);
    return !file.startsWith('release/');
  });

  if (bad.length > 0) {
    fail(
      `Source tree has non-release changes:\n` +
      bad.map(line => `  ${line}`).join('\n')
    );
  }
}

// android/app/src/main/assets/capacitor.config.json is generated by
// `npx cap sync android` and is gitignored - it does not exist in a
// pristine checkout before sync runs. Callers must only invoke this after
// their own `cap sync` step, not from the unit test suite (which runs
// before sync in every pipeline: CI, test-izzy-build.js, build-release-apk.js).
function assertCapacitorConfigSynced(base = root) {
  const synced = readJson(
    path.join(base, 'android/app/src/main/assets/capacitor.config.json')
  );

  if (synced.appId !== packageName) {
    fail(
      `Synced Capacitor config appId is ${synced.appId}, ` +
      `expected ${packageName}. Run npx cap sync android.`
    );
  }
}

function assertValidCommitSignatures(signatures) {
  const invalid = signatures.filter(({ status }) => status !== 'G');

  if (invalid.length > 0) {
    fail(
      'Release commits must have valid cryptographic signatures before ' +
      'web testing or building:\n' +
      invalid.map(({ commit, status }) =>
        `  ${commit} (signature status: ${status || 'missing'})`
      ).join('\n')
    );
  }
}

function assertVerifiedReleaseCommits(base = root) {
  const head = getHeadCommit(base);
  const commits = new Set([head]);
  const originMain = spawnSync(
    'git',
    ['rev-parse', '--verify', '--quiet', 'origin/main'],
    {
      cwd: base,
      encoding: 'utf8',
      stdio: 'pipe',
      shell: false,
    }
  );

  if (originMain.status === 0) {
    const unpublished = output(
      'git',
      ['rev-list', 'origin/main..HEAD'],
      { cwd: base }
    );

    for (const commit of unpublished.split('\n').filter(Boolean)) {
      commits.add(commit);
    }
  }

  const signatures = [...commits].map(commit => ({
    commit,
    status: output(
      'git',
      ['log', '-1', '--format=%G?', commit],
      { cwd: base }
    ),
  }));

  assertValidCommitSignatures(signatures);
}

function findAndroidSdk(base = root) {
  const localProperties = path.join(
    base,
    'android/local.properties'
  );

  if (fs.existsSync(localProperties)) {
    const match = fs
      .readFileSync(localProperties, 'utf8')
      .match(/^sdk\.dir=(.+)$/m);

    if (match && fs.existsSync(match[1].trim())) {
      return match[1].trim();
    }
  }

  for (const candidate of [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    path.join(os.homedir(), 'Android/Sdk'),
  ]) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }

  fail('Could not determine Android SDK location.');
}

function findBuildTool(toolName, sdkDir) {
  const buildToolsDir = path.join(sdkDir, 'build-tools');

  if (!fs.existsSync(buildToolsDir)) {
    fail(`Android build-tools directory is missing: ${buildToolsDir}`);
  }

  const versions = fs.readdirSync(buildToolsDir)
    .sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    )
    .reverse();

  for (const version of versions) {
    const tool = path.join(buildToolsDir, version, toolName);
    if (fs.existsSync(tool)) return tool;
  }

  fail(`Could not find Android build tool: ${toolName}`);
}

function getApkMetadata(apkPath, sdkDir) {
  const aapt = findBuildTool('aapt', sdkDir);
  const badging = output(aapt, ['dump', 'badging', apkPath]);
  const line = badging
    .split('\n')
    .find(value => value.startsWith('package: '));

  if (!line) fail(`Package metadata missing in APK: ${apkPath}`);

  const name = line.match(/name='([^']+)'/)?.[1];
  const versionCode = line.match(/versionCode='([^']+)'/)?.[1];
  const versionName = line.match(/versionName='([^']+)'/)?.[1];

  if (!name || !versionCode || !versionName) {
    fail(`Could not parse APK metadata: ${apkPath}`);
  }

  return {
    name,
    versionCode,
    versionName,
  };
}

function assertApkMetadata(apkPath, expected, sdkDir) {
  const actual = getApkMetadata(apkPath, sdkDir);

  if (actual.name !== expected.packageName) {
    fail(
      `${apkPath} package is ${actual.name}, ` +
      `expected ${expected.packageName}`
    );
  }

  if (actual.versionCode !== String(expected.versionCode)) {
    fail(
      `${apkPath} versionCode is ${actual.versionCode}, ` +
      `expected ${expected.versionCode}`
    );
  }

  if (actual.versionName !== expected.versionName) {
    fail(
      `${apkPath} versionName is ${actual.versionName}, ` +
      `expected ${expected.versionName}`
    );
  }

  return actual;
}

function assertSignedV2(apkPath, sdkDir) {
  const apksigner = findBuildTool('apksigner', sdkDir);
  const result = spawnSync(
    apksigner,
    ['verify', '--verbose', '--print-certs', apkPath],
    {
      encoding: 'utf8',
      stdio: 'pipe',
    }
  );

  if (result.status !== 0) {
    fail(
      `Signed APK verification failed: ${apkPath}\n` +
      String(result.stdout || '') +
      String(result.stderr || '')
    );
  }

  const text =
    String(result.stdout || '') +
    String(result.stderr || '');

  if (
    !text.includes(
      'Verified using v2 scheme ' +
      '(APK Signature Scheme v2): true'
    )
  ) {
    fail(`APK does not have valid v2 signing: ${apkPath}`);
  }

  const certificateSha256 = text.match(
    /certificate SHA-256 digest:\s*([0-9a-f]+)/i
  )?.[1]?.toLowerCase();

  if (certificateSha256 !== releaseCertificateSha256) {
    fail(
      `APK signer certificate is ${certificateSha256 || 'missing'}, ` +
      `expected ${releaseCertificateSha256}: ${apkPath}`
    );
  }

  return text;
}

function assertUnsigned(apkPath, sdkDir) {
  const apksigner = findBuildTool('apksigner', sdkDir);
  const result = spawnSync(apksigner, ['verify', apkPath], {
    encoding: 'utf8',
    stdio: 'pipe',
  });

  if (result.status === 0) {
    fail(`APK is unexpectedly signed: ${apkPath}`);
  }
}

function listApkEntries(apkPath) {
  return output('unzip', ['-Z1', apkPath])
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);
}

function assertApkHygiene(apkPath) {
  const entries = listApkEntries(apkPath);

  const allowedKelaniPublicAssets = new Set([
    "assets/public/kelani-banner.png",
    "assets/public/kelani-wordmark.png",
  ]);

  const blockedFragments = [
    "backup",
    "original",
    "broken",
    "scope",
    "before-current",
    "copy",
    "tmp",
    "temp",
    "source",
    "raw",
  ];

  const suspicious = entries.filter(entry => {
    const normalized = entry.replace(/\\/g, "/");

    if (!normalized.startsWith("assets/public/")) {
      return false;
    }

    const base = path.posix.basename(normalized).toLowerCase();

    if (
      base.endsWith(".map") ||
      base.endsWith(".orig") ||
      base.endsWith(".bak") ||
      blockedFragments.some(fragment => base.includes(fragment)) ||
      /20\d{6}[-_]\d{6}/.test(base)
    ) {
      return true;
    }

    return (
      base.includes("kelani") &&
      !allowedKelaniPublicAssets.has(normalized)
    );
  });

  if (suspicious.length > 0) {
    fail(
      `Blocked public APK assets in ${apkPath}:\n` +
      suspicious.map(entry => `  ${entry}`).join("\n")
    );
  }
}

function publicAssetManifest(apkPath) {
  const entries = listApkEntries(apkPath)
    .filter(entry =>
      entry.startsWith('assets/public/') &&
      !entry.endsWith('/')
    )
    .sort();

  const lines = entries.map(entry => {
    const content = execFileSync(
      'unzip',
      ['-p', apkPath, entry],
      {
        encoding: null,
        // Production bundles and exercise videos can exceed Node's default
        // 1 MiB child-process buffer. Keep the APK asset manifest check
        // bounded while allowing legitimate public assets to be hashed.
        maxBuffer: 64 * 1024 * 1024,
      }
    );

    return `${sha256Buffer(content)}  ${entry}`;
  });

  const text = `${lines.join('\n')}\n`;

  return {
    count: lines.length,
    text,
    sha256: sha256Buffer(Buffer.from(text)),
  };
}

// Looks for exactly one successful `workflow` run on `branch` whose headSha
// is an exact match for `commit`. Never throws: any deviation from a clean,
// unambiguous result (gh missing/unauthenticated, non-zero exit, timeout,
// unparsable output, zero or multiple matches) returns null so the caller
// always has a safe, explicit "no evidence" signal to fall back on.
function findMatchingCiRun(commit, {
  workflow = 'android-release-sanity.yml',
  branch = 'main',
  timeoutMs = 20000,
} = {}) {
  const result = spawnSync('gh', [
    'run', 'list',
    '--workflow', workflow,
    '--branch', branch,
    '--commit', commit,
    '--status', 'success',
    '--json', 'databaseId,headSha,status,conclusion,createdAt,updatedAt,url,event',
    '--limit', '20',
  ], {
    cwd: root,
    encoding: 'utf8',
    timeout: timeoutMs,
  });

  if (result.error || result.signal || result.status !== 0 || !result.stdout) {
    return null;
  }

  let runs;

  try {
    runs = JSON.parse(result.stdout);
  } catch {
    return null;
  }

  if (!Array.isArray(runs)) return null;

  // Never trust --commit filtering alone: confirm the exact SHA ourselves.
  const matches = runs.filter(entry =>
    entry &&
    entry.headSha === commit &&
    entry.event === 'push' &&
    entry.status === 'completed' &&
    entry.conclusion === 'success'
  );

  return matches.length === 1 ? matches[0] : null;
}

// Read canonical evidence from the exact successful workflow attempt.
function readCiPublicAssetsArtifact(ciRun, timeoutMs) {
  let directory;
  try {
    const metadata = spawnSync('gh', [
      'api', `repos/{owner}/{repo}/actions/runs/${ciRun.databaseId}`,
    ], { cwd: root, encoding: 'utf8', timeout: timeoutMs });
    if (metadata.error || metadata.signal || metadata.status !== 0) return null;

    const run = JSON.parse(metadata.stdout);
    const attempt = run.run_attempt;
    if (
      run.id !== ciRun.databaseId ||
      run.head_sha !== ciRun.headSha ||
      run.event !== 'push' ||
      run.status !== 'completed' ||
      run.conclusion !== 'success' ||
      !Number.isSafeInteger(attempt) || attempt < 1
    ) return null;

    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'kelani-ci-assets-'));
    const result = spawnSync('gh', [
      'run', 'download', String(ciRun.databaseId),
      '--name', `kelani-public-assets-${attempt}`,
      '--dir', directory,
    ], { cwd: root, stdio: 'ignore', timeout: timeoutMs });
    if (result.error || result.signal || result.status !== 0) return null;

    const proofPath = path.join(directory, 'public-assets-proof.json');
    const info = fs.lstatSync(proofPath);
    if (!info.isFile() || info.size > 4096) return null;

    const proof = JSON.parse(fs.readFileSync(proofPath, 'utf8'));
    if (
      proof?.schema !== 1 ||
      proof.commit !== ciRun.headSha ||
      proof.runId !== ciRun.databaseId ||
      proof.runAttempt !== attempt ||
      typeof proof.publicAssetsSha256 !== 'string' ||
      !/^[0-9a-f]{64}$/.test(proof.publicAssetsSha256)
    ) return null;

    return proof.publicAssetsSha256;
  } catch {
    return null;
  } finally {
    if (directory) fs.rmSync(directory, { recursive: true, force: true });
  }
}

// Older runs and unavailable artifacts retain the existing log fallback.
function fetchCiPublicAssetsSha256(ciRun, { timeoutMs = 30000 } = {}) {
  const artifactHash = readCiPublicAssetsArtifact(ciRun, timeoutMs);
  if (artifactHash) return artifactHash;

  const runId = ciRun.databaseId;
  const result = spawnSync('gh', [
    'run', 'view', String(runId), '--log',
  ], {
    cwd: root,
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 1024 * 1024 * 64,
  });

  if (result.error || result.signal || result.status !== 0 || !result.stdout) {
    return null;
  }

  const hashes = [...result.stdout.matchAll(
    /Public assets manifest:\s*([0-9a-f]{64})/g
  )].map(match => match[1]);

  const distinct = [...new Set(hashes)];

  return distinct.length === 1 ? distinct[0] : null;
}

function readReleaseNotes(version, base = root) {
  const relativePath = `docs/releases/release-notes-v${version}.md`;
  const fullPath = path.join(base, relativePath);

  if (!fs.existsSync(fullPath)) {
    fail(
      `Missing committed public release notes: ${relativePath}`
    );
  }

  const text = fs.readFileSync(fullPath, 'utf8').trim();

  if (!text) fail(`Release notes are empty: ${relativePath}`);

  const requiredOpening = "## What's new";
  const firstLine = text.split(/\r?\n/, 1)[0];

  if (firstLine !== requiredOpening) {
    fail(
      `Release notes must start with "${requiredOpening}" and ` +
      `must not repeat the GitHub release title: ${relativePath}`
    );
  }

  const forbidden = [
    /izzy(?!ondroid\b)/i,
    /neostore/i,
    /neo\s*store/i,
    /preflight/i,
    /clean clone/i,
    /reproduc/i,
    /internal release/i,
  ];

  const hit = forbidden.find(pattern => pattern.test(text));
  if (hit) {
    fail(
      `Public release notes contain internal wording: ${hit}`
    );
  }

  return {
    relativePath,
    fullPath,
    text,
    sha256: sha256File(fullPath),
  };
}

function releaseScriptHashes(base = root) {
  const paths = [
    "scripts/ubuntu-release.cjs",
    "scripts/package-ubuntu.cjs",
    "scripts/package-desktop.cjs",
    "scripts/check-ubuntu-package.cjs",
    "scripts/ensure-desktop-validator.cjs",
    "scripts/test-desktop-validator.cjs",
    "scripts/check-desktop-package.cjs",
    "desktop/ubuntu/package.json",
    "package.json",
    "package-lock.json",
    "index.html",
    "vite.config.mjs",
    ".env.production",
    "android/app/build.gradle",
    "scripts/run-tests.js",
    "scripts/check-public-repository-boundary.js",
    "scripts/check-dependency-security.js",
    "scripts/build-release-apk.js",
    "scripts/build-play-bundle.cjs",
    "scripts/play-release-proof.cjs",
    "scripts/play-api-client.cjs",
    "scripts/play-publisher.cjs",
    "scripts/test-play-publisher.cjs",
    "scripts/mark-web-tested.js",
    "scripts/prepare-release.js",
    "scripts/stage-release.js",
    "scripts/install-apk.js",
    "scripts/test-izzy-build.js",
    "scripts/mark-phone-tested.js",
    "scripts/release-preflight.js",
    "scripts/guarded-release.js",
    "scripts/release-common.js",
    "scripts/check-release-build-manifest.js",
    "scripts/check-release-apk-metadata.js",
    "scripts/check-release-apk-hygiene.js",
    "scripts/check-distribution.js",
    "scripts/check-release-automation.js",
    "scripts/test-release-refresh.cjs",
    ".github/workflows/android-release-sanity.yml",
    ".github/workflows/distribution-integrity.yml",
  ];

  return Object.fromEntries(
    paths.map(relativePath => [
      relativePath,
      sha256File(path.join(base, relativePath)),
    ])
  );
}

function assertPackagingOnlyRefresh(base, initialReleaseCommit, refreshedCommit) {
  const allowed = new Set([
    'scripts/package-desktop.cjs',
    'scripts/check-desktop-package.cjs',
    'scripts/package-ubuntu.cjs',
    'scripts/check-ubuntu-package.cjs',
    'scripts/prepare-release.js',
    'scripts/release-common.js',
    'scripts/check-release-automation.js',
    'scripts/test-release-refresh.cjs',
  ]);
  if (!/^[0-9a-f]{40}$/.test(initialReleaseCommit) || !/^[0-9a-f]{40}$/.test(refreshedCommit) ||
    initialReleaseCommit === refreshedCommit || spawnSync('git', [
      'merge-base', '--is-ancestor', initialReleaseCommit, refreshedCommit,
    ], { cwd: base, stdio: 'ignore' }).status !== 0) {
    fail('The replacement must descend from the original prepared release commit.');
  }
  const changedPaths = output('git', [
    'diff', '--name-only', initialReleaseCommit, refreshedCommit,
  ], { cwd: base }).split('\n').filter(Boolean);
  if (!changedPaths.length || changedPaths.some(file => !allowed.has(file))) {
    fail('The existing web test can only be reused for packaging and preparation changes.');
  }
}

function assertReleasePreparationProof(base = root, releaseCommit = getHeadCommit(base), proofDir = path.join(base, "release")) {
  const current = readVersionInfo(base);
  const releaseDir = proofDir;

  const webProofPath = path.join(
    releaseDir,
    'web-test-proof.json'
  );
  const preparationProofPath = path.join(
    releaseDir,
    'release-preparation-proof.json'
  );

  if (!fs.existsSync(webProofPath)) {
    fail(
      'Missing web-test proof. Run:\n' +
      'npm run release:web-tested -- --confirmed'
    );
  }

  if (!fs.existsSync(preparationProofPath)) {
    fail(
      'Missing release-preparation proof. Explicit permission is required:\n' +
      'npm run release:prepare -- ' +
      '--version X.Y.Z --version-code N --confirmed'
    );
  }

  const webProof = readJson(webProofPath);
  const preparationProof = readJson(preparationProofPath);

  if (
    webProof.schema !== 1 ||
    webProof.generatedBy !== 'scripts/mark-web-tested.js' ||
    webProof.confirmedByUser !== true ||
    webProof.visibleWebTestPassed !== true
  ) {
    fail('Web-test proof is invalid or was not explicitly confirmed.');
  }

  if (
    preparationProof.schema !== 1 ||
    preparationProof.generatedBy !==
      'scripts/prepare-release.js' ||
    preparationProof.confirmedByUser !== true
  ) {
    fail(
      'Release preparation is invalid or was not explicitly confirmed.'
    );
  }

  const retest = preparationProof.retestedReleaseCommit;
  if (retest && preparationProof.packagingRefresh && preparationProof.packagingRefresh.commit !== releaseCommit) {
    fail("Packaging refresh proof does not match the candidate commit.");
  }
  if (retest) {
    const initial = preparationProof.packagingRefresh?.initialReleaseCommit ?? releaseCommit;
    if (retest !== initial) assertPackagingOnlyRefresh(base, initial, retest);
    if (retest !== releaseCommit) assertPackagingOnlyRefresh(base, retest, releaseCommit);
    if (webProof.branch !== 'main' || webProof.packageName !== current.packageName ||
        !(Date.parse(webProof.confirmedAt) > Date.parse(preparationProof.confirmedAt))) {
      fail('A new confirmed web test after preparation is required.');
    }
  }
  if (
    preparationProof.webTestProofSha256 !==
      sha256File(webProofPath) ||
    (retest || preparationProof.sourceCommit) !== webProof.commit ||
    preparationProof.webTestCommit !== webProof.commit ||
    (retest ? current.versionName : preparationProof.sourceVersion) !== webProof.versionName ||
    (retest ? current.versionCode : preparationProof.sourceVersionCode) !== webProof.versionCode
  ) {
    fail(
      'Release preparation does not match the confirmed visible web test.'
    );
  }

  if (
    current.versionName !== preparationProof.targetVersion ||
    current.versionCode !== preparationProof.targetVersionCode
  ) {
    fail(
      'Current version fields do not match the explicitly approved release.'
    );
  }

  const refresh = preparationProof.packagingRefresh;
  const initialReleaseCommit = refresh ? refresh.initialReleaseCommit : releaseCommit;
  if (refresh) {
    if (refresh.commit !== releaseCommit) fail('Packaging refresh proof does not match the candidate commit.');
    assertPackagingOnlyRefresh(base, initialReleaseCommit, releaseCommit);
  }

  const parentCommit = output(
    'git',
    ['rev-parse', `${initialReleaseCommit}^`],
    { cwd: base }
  );

  if (parentCommit !== preparationProof.sourceCommit) {
    fail(
      'The release commit must directly follow the web-tested feature commit.'
    );
  }

  const expectedPaths = [
    'android/app/build.gradle',
    'package-lock.json',
    'package.json',
  ].sort();

  const changedPaths = output(
    'git',
    [
      'diff',
      '--name-only',
      preparationProof.sourceCommit,
      initialReleaseCommit,
    ],
    { cwd: base }
  )
    .split('\n')
    .filter(Boolean)
    .sort();

  if (
    JSON.stringify(changedPaths) !==
    JSON.stringify(expectedPaths)
  ) {
    fail(
      'Release commit contains unexpected or missing files.\n' +
      `Expected exactly:\n  ${expectedPaths.join('\n  ')}\n` +
      `Found:\n  ${changedPaths.join('\n  ')}`
    );
  }

  return {
    webProof,
    webProofPath,
    preparationProof,
    preparationProofPath,
  };
}

function assertReleaseStagingProof(base = root, options = {}) {
  const current = readVersionInfo(base);
  const commit = options.expectedCommit || getHeadCommit(base);
  const proofPath = path.join(
    base,
    'release',
    'release-staging-proof.json'
  );

  if (!fs.existsSync(proofPath)) {
    fail(
      'Missing release-staging proof. Run:\n' +
      'npm run release:stage -- --confirmed'
    );
  }

  const proof = readJson(proofPath);

  if (
    proof.schema !== 1 ||
    proof.generatedBy !== 'scripts/stage-release.js' ||
    proof.confirmedByUser !== true ||
    proof.commit !== commit ||
    proof.versionName !== current.versionName ||
    proof.versionCode !== current.versionCode ||
    proof.ci?.workflow !== 'android-release-sanity.yml' ||
    proof.ci?.event !== 'push' ||
    proof.ci?.status !== 'completed' ||
    proof.ci?.conclusion !== 'success' ||
    !Number.isInteger(proof.ci?.runId) ||
    !/^https:\/\//.test(proof.ci?.url || '') ||
    !/^[0-9a-f]{64}$/.test(proof.ci?.publicAssetsSha256 || '')
  ) {
    fail('Release-staging proof is invalid or does not match HEAD.');
  }

  return { proof, proofPath };
}

function sanitizedBuildEnv(extra = {}) {
  const env = { ...process.env };

  for (const name of Object.keys(env)) {
    if (
      name.startsWith('VITE_KELANI_SYNC_') ||
      name.startsWith('KELANI_RELEASE_') ||
      name.startsWith('ORG_GRADLE_PROJECT_KELANI_')
    ) {
      delete env[name];
    }
  }

  return {
    ...env,
    ...extra,
  };
}

module.exports = {
  root,
  packageName,
  releaseCertificateSha256,
  fallbackJavaHome,
  fail,
  run,
  runLogged,
  output,
  sha256File,
  readJson,
  readVersionInfo,
  getHeadCommit,
  getStatusLines,
  assertCleanSourceTreeExceptRelease,
  assertCapacitorConfigSynced,
  assertValidCommitSignatures,
  assertVerifiedReleaseCommits,
  findAndroidSdk,
  findBuildTool,
  getApkMetadata,
  assertApkMetadata,
  assertSignedV2,
  assertUnsigned,
  assertApkHygiene,
  publicAssetManifest,
  findMatchingCiRun,
  fetchCiPublicAssetsSha256,
  readReleaseNotes,
  releaseScriptHashes,
  assertReleasePreparationProof,
  assertPackagingOnlyRefresh,
  assertReleaseStagingProof,
  sanitizedBuildEnv,
};
