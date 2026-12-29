#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

function read(relativePath) {
  const fullPath = path.join(root, relativePath);

  if (!fs.existsSync(fullPath)) {
    fail(`Missing required file: ${relativePath}`);
  }

  return fs.readFileSync(fullPath, 'utf8');
}

const pkg = JSON.parse(read('package.json'));

const expectedScripts = {
  'ubuntu:release': 'node scripts/ubuntu-release.cjs',
  'security:check': 'node scripts/check-dependency-security.js',
  'privacy:check':
    'node scripts/check-public-repository-boundary.js',
  'release:build': 'node scripts/build-release-apk.js',
  'android:play-bundle': 'node scripts/build-play-bundle.cjs',
  'play:status': 'node scripts/play-publisher.cjs status',
  'play:plan': 'node scripts/play-publisher.cjs plan',
  'play:stage': 'node scripts/play-publisher.cjs stage',
  'play:submit': 'node scripts/play-publisher.cjs submit',
  'play:self-check': 'node scripts/test-play-publisher.cjs',
  'release:install': 'node scripts/install-apk.js',
  'release:web-tested':
    'node scripts/mark-web-tested.js',
  'release:prepare':
    'node scripts/prepare-release.js',
  'release:stage':
    'node scripts/stage-release.js',
  'release:phone-tested':
    'node scripts/mark-phone-tested.js',
  'release:preflight':
    'node scripts/release-preflight.js',
  'release:check':
    'node scripts/guarded-release.js --check',
  'release:publish':
    'node scripts/guarded-release.js --release',
  'release:finish':
    'npm run release:preflight && npm run release:publish',
  'release:self-check':
    'node scripts/check-release-automation.js',
  'distribution:check':
    'node scripts/check-distribution.js',
  'android:izzy-test':
    'node scripts/test-izzy-build.js',
  'android:release-gate':
    'npm run release:preflight && npm run release:check',
  'android:guarded-release':
    'npm run release:finish',
  'github:release':
    'npm run release:publish',
};

for (const [name, expected] of Object.entries(expectedScripts)) {
  const actual = pkg.scripts?.[name];

  if (actual !== expected) {
    fail(
      `Incorrect package script ${name}\n` +
      `Expected: ${expected}\n` +
      `Actual:   ${actual}`
    );
  }
}

const requiredFiles = [
  'scripts/ubuntu-release.cjs',
  'scripts/ensure-desktop-validator.cjs',
  'scripts/test-desktop-validator.cjs',
  'scripts/check-dependency-security.js',
  'scripts/check-public-repository-boundary.js',
  'scripts/release-common.js',
  'scripts/build-release-apk.js',
  'scripts/mark-web-tested.js',
  'scripts/prepare-release.js',
  'scripts/stage-release.js',
  'scripts/test-izzy-build.js',
  'scripts/mark-phone-tested.js',
  'scripts/release-preflight.js',
  'scripts/guarded-release.js',
  'scripts/check-distribution.js',
];

for (const file of requiredFiles) {
  read(file);
}

if (fs.existsSync(path.join(root, 'scripts/create-github-release.js'))) {
  fail('The obsolete direct GitHub release entry point must remain absent.');
}

const webTestMarker = read('scripts/mark-web-tested.js');
const prepareRelease = read('scripts/prepare-release.js');
if (
  !prepareRelease.includes('checkDependencySecurity({ dependabot: true })') ||
  prepareRelease.indexOf('checkDependencySecurity({ dependabot: true })') > prepareRelease.indexOf('const originals =')
) {
  fail('Release preparation must verify dependency security before changing version files.');
}
const stageRelease = read('scripts/stage-release.js');
const buildRelease = read('scripts/build-release-apk.js');
const preflight = read('scripts/release-preflight.js');
const guarded = read('scripts/guarded-release.js');
const ubuntu = read('scripts/ubuntu-release.cjs');
if (!guarded.includes("require('./ubuntu-release.cjs').guard") || !guarded.includes('--confirm-publication')) {
  fail('Canonical publication must dispatch Ubuntu through its approval gate.');
}
for (const signal of ['validatePreflight', 'assertVerifiedReleaseCommits', 'compareApplications', 'ciEvidence', '--no-local', '--prerelease', '--latest=false', 'existing tags are never replaced', 'confirmedByUser', 'checksumSha256', 'sourceHash']) {
  if (!ubuntu.includes(signal)) fail(`Ubuntu release guard is missing: ${signal}`);
}
if (Object.keys(pkg.scripts).some(name => name.includes('ubuntu') && name.includes('publish'))) {
  fail('Ubuntu publication must use the canonical release:publish entry point.');
}
const izzy = read('scripts/test-izzy-build.js');
const installApk = read('scripts/install-apk.js');
const releaseCommon = read('scripts/release-common.js');
const workflow = read(
  '.github/workflows/android-release-sanity.yml'
);
const distributionWorkflow = read(
  '.github/workflows/distribution-integrity.yml'
);
const distributionCheck = read(
  'scripts/check-distribution.js'
);
const androidManifest = read(
  'android/app/src/main/AndroidManifest.xml'
);
const androidFilePaths = read(
  'android/app/src/main/res/xml/file_paths.xml'
);

for (const signal of [
  'LATEST_WHATS_NEW_VERSION',
  'readWhatsNewVersion',
  'What’s New is prepared for',
]) {
  if (!prepareRelease.includes(signal)) {
    fail(`Release preparation is missing What’s New guard: ${signal}`);
  }
}

if (!androidManifest.includes('android:allowBackup="false"')) {
  fail('Android system backup must remain disabled for local training data.');
}

if (
  !androidFilePaths.includes('<cache-path') ||
  androidFilePaths.includes('<external-path') ||
  androidFilePaths.includes('<external-files-path')
) {
  fail('Android FileProvider must expose cache exports only.');
}

for (const signal of [
  'expectedGithubAssets',
  'assertIzzyPage',
  'assertSameMetadata',
  'assertSignedV2',
  'GitHub checksum asset does not match',
  'APK hash differs',
  'certificateSha256',
]) {
  if (!distributionCheck.includes(signal)) {
    fail(`Distribution check is missing required control: ${signal}`);
  }
}

for (const signal of [
  'schedule:',
  'workflow_dispatch:',
  'release:',
  'types: [published]',
  'contents: read',
  'timeout-minutes: 15',
  'actions/checkout@fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09',
  'actions/setup-node@a0853c24544627f65ddf259abe73b1d18a591444',
  'releases/latest',
  '--version "${{ steps.latest-release.outputs.version }}"',
  'npm run distribution:check',
]) {
  if (!distributionWorkflow.includes(signal)) {
    fail(`Distribution workflow is missing required control: ${signal}`);
  }
}

for (const signal of [
  'releaseCertificateSha256',
  'certificate SHA-256 digest',
  'assertVerifiedReleaseCommits',
  "['log', '-1', '--format=%G?', commit]",
]) {
  if (!releaseCommon.includes(signal)) {
    fail(`Release signer pinning is missing required check: ${signal}`);
  }
}

for (const releaseEntryPoint of [
  webTestMarker,
  prepareRelease,
  stageRelease,
  buildRelease,
  preflight,
  guarded,
]) {
  if (!releaseEntryPoint.includes('assertVerifiedReleaseCommits')) {
    fail('A release entry point is missing the commit-signature guard.');
  }
}

for (const signal of [
  'phone-test-proof.json',
  'preflight-proof.json',
  'assertSignedV2',
  'assertUnsigned',
  'publicAssetManifest',
  'publicAssetsByteIdentical',
  'releaseScriptHashes',
]) {
  if (!preflight.includes(signal)) {
    fail(`Preflight is missing required check: ${signal}`);
  }
}

if (!prepareRelease.includes('readReleaseNotes(targetVersion, root)')) {
  fail('Release notes must be committed before release preparation.');
}

for (const [source, label] of [
  [buildRelease, 'signed release build'],
  [izzy, 'isolated unsigned build'],
]) {
  for (const signal of ['runLogged', 'logName']) {
    if (!source.includes(signal)) {
      fail(`${label} is missing compact logging: ${signal}`);
    }
  }
}

for (const signal of [
  '--confirmed',
  'assertReleasePreparationProof',
  'assertVerifiedReleaseCommits',
  'readReleaseNotes',
  "entry.headSha === commit",
  "entry.event === 'push'",
  'refusing ambiguous CI evidence',
  'fetchCiPublicAssetsSha256',
  "run('git', ['push', 'origin', 'main'])",
  'No tag or GitHub Release was created',
  'release-staging-proof.json',
]) {
  if (!stageRelease.includes(signal)) {
    fail(`Release staging is missing required control: ${signal}`);
  }
}

if (guarded.includes("run('git', ['push', 'origin', 'main'])")) {
  fail('Publication must not push main; release staging owns that step.');
}

for (const signal of [
  'HEAD has not been staged on origin/main',
  'main is staged at exact HEAD',
]) {
  if (!guarded.includes(signal)) {
    fail(`Publication is missing staged-main control: ${signal}`);
  }
}

for (const releaseEntryPoint of [
  buildRelease,
  preflight,
  guarded,
]) {
  if (!releaseEntryPoint.includes('assertReleaseStagingProof')) {
    fail('A post-staging release step is missing the staging-proof guard.');
  }
}

for (const signal of [
  'releaseStagingProof',
  'releaseStaging',
  'publicAssetsSha256',
  'Verified CI evidence does not match the release-staging proof.',
]) {
  if (!preflight.includes(signal)) {
    fail(`Preflight is missing staging evidence: ${signal}`);
  }
}

if (!guarded.includes('Release staging proof changed after preflight.')) {
  fail('Publication does not bind the staging proof to preflight.');
}

for (const signal of [
  '--confirmed',
  'web-test-proof.json',
  'confirmedByUser: true',
  'visibleWebTestPassed: true',
  'getHeadCommit',
]) {
  if (!webTestMarker.includes(signal)) {
    fail(`Web-test marker is missing required check: ${signal}`);
  }
}

for (const signal of [
  '--confirmed',
  '--version',
  '--version-code',
  'web-test-proof.json',
  'release-preparation-proof.json',
  'sourceCommit',
  'targetVersion',
  'targetVersionCode',
]) {
  if (!prepareRelease.includes(signal)) {
    fail(`Release preparation is missing required check: ${signal}`);
  }
}

const branchCheckPosition = guarded.indexOf(
  "if (branch !== 'main')"
);
const releaseNotesPosition = guarded.indexOf(
  'const notes = readReleaseNotes'
);

if (
  branchCheckPosition < 0 ||
  releaseNotesPosition < 0 ||
  branchCheckPosition > releaseNotesPosition
) {
  fail(
    'Publication must reject non-main branches before reading release notes.'
  );
}

for (const signal of [
  'preflight-proof.json',
  'Release APK changed after preflight.',
  'Release notes changed after preflight.',
  'Release automation changed after preflight.',
  'must never be overwritten',
]) {
  if (!guarded.includes(signal)) {
    fail(`Release guard is missing required check: ${signal}`);
  }
}

for (const signal of [
  '--no-local',
  'npm',
  'ci',
  '--no-build-cache',
  '--no-configuration-cache',
  'assertUnsigned',
  'assertApkHygiene',
]) {
  if (!izzy.includes(signal)) {
    fail(`Izzy build is missing required check: ${signal}`);
  }
}

if (/scripts\/(?:package-ubuntu|check-ubuntu-package|ensure-desktop-validator)\.cjs|package-desktop\.cjs\s+linux/.test(workflow)) {
  fail('Android CI must not build Ubuntu packages.');
}

for (const signal of [
  'npm run release:self-check',
  'npm run security:check',
  './gradlew :app:testReleaseUnitTest --no-daemon',
  'npm test -- --runInBand',
  'npm run build',
  'npm run android:izzy-test',
  'git status --porcelain --untracked-files=no',
  'needs: [validation, isolated-build]',
  'if: ${{ always() }}',
  'VALIDATION_RESULT: ${{ needs.validation.result }}',
  'ISOLATED_BUILD_RESULT: ${{ needs.isolated-build.result }}',
]) {
  if (!workflow.includes(signal)) {
    fail(`GitHub workflow is missing required step: ${signal}`);
  }
}

for (const signal of ['check-release-build-manifest.js', 'play.candidate',
  'Google Play', 'release:phone-tested', 'Do not uninstall']) {
  if (!installApk.includes(signal)) fail(`Play delivery guidance is missing: ${signal}`);
}
if (/adb|install", "-r|install', '-r/.test(installApk)) fail('Primary release delivery must never sideload.');

const playProof = read('scripts/play-release-proof.cjs');
const phoneMarker = read('scripts/mark-phone-tested.js');
for (const signal of ['play.candidate', 'play.capture', "delivery: 'google-play'", 'schema: 2']) {
  if (!phoneMarker.includes(signal)) fail(`Phone proof is missing Play evidence: ${signal}`);
}
if (phoneMarker.includes('copyFileSync')) fail('Phone proof must capture the actual installed APKs.');
for (const signal of ['com.android.vending', 'assertSignedV2', 'assertApkMetadata',
  'assertInstalledPayload', 'Captured Play APK changed', 'assertReleaseStagingProof']) {
  if (!playProof.includes(signal)) fail(`Play evidence guard is missing: ${signal}`);
}
for (const entryPoint of [preflight, guarded]) {
  if (!entryPoint.includes('play.verifyPhoneProof') || !entryPoint.includes('play.candidate')) {
    fail('Preflight and publication must both revalidate Play evidence.');
  }
}

for (const requiredPath of [
  "package.json",
  "package-lock.json",
  "index.html",
  "vite.config.mjs",
  "android/app/build.gradle",
  "scripts/run-tests.js",
  "scripts/check-public-repository-boundary.js",
  "scripts/check-dependency-security.js",
  "scripts/mark-web-tested.js",
  "scripts/prepare-release.js",
  "scripts/stage-release.js",
  "scripts/install-apk.js",
  "scripts/play-release-proof.cjs",
  "scripts/play-api-client.cjs",
  "scripts/play-publisher.cjs",
  "scripts/test-play-publisher.cjs",
  "scripts/check-release-automation.js",
  "scripts/ensure-desktop-validator.cjs",
  "scripts/test-desktop-validator.cjs",
  ".github/workflows/android-release-sanity.yml",
  ".github/workflows/distribution-integrity.yml",
]) {
  if (!releaseCommon.includes(requiredPath)) {
    fail(
      `Preflight script hashes do not include: ${requiredPath}`
    );
  }
}

for (const signal of [
  'backup',
  'original',
  'copy',
  'temp',
  'source',
  'raw',
  'broken',
  'scope',
  'before-current',
  '.map',
]) {
  if (!releaseCommon.includes(signal)) {
    fail(`Asset hygiene is missing blocked signal: ${signal}`);
  }
}

for (const signal of [
  `const requiredOpening = "## What's new";`,
  'must not repeat the GitHub release title',
]) {
  if (!releaseCommon.includes(signal)) {
    fail(`Release-notes format guard is missing: ${signal}`);
  }
}

require('node:child_process').execFileSync(process.execPath, ['scripts/test-play-publisher.cjs'], { cwd: root, stdio: 'inherit' });
require('node:child_process').execFileSync(process.execPath, ['scripts/test-release-refresh.cjs'], { cwd: root, stdio: 'inherit' });

console.log('✅ Release safeguards are enforced by automation');
console.log('✅ Release automation wiring is complete');
console.log('✅ Direct publication remains blocked');
console.log('✅ Commit-bound preflight proof is required');
console.log('✅ Isolated unsigned Android build is required');
