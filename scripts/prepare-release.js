#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { checkDependencySecurity } = require('./check-dependency-security');

const {
  root,
  fail,
  output,
  sha256File,
  readJson,
  readVersionInfo,
  getHeadCommit,
  assertCleanSourceTreeExceptRelease,
  assertVerifiedReleaseCommits,
  readReleaseNotes,
  assertReleasePreparationProof,
  assertPackagingOnlyRefresh,
} = require('./release-common');

function argumentValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

function parseVersion(value) {
  if (!/^\d+\.\d+\.\d+$/.test(value || '')) {
    fail('Version must use the form X.Y.Z.');
  }

  return value.split('.').map(Number);
}

function isHigherVersion(next, current) {
  for (let index = 0; index < 3; index += 1) {
    if (next[index] > current[index]) return true;
    if (next[index] < current[index]) return false;
  }

  return false;
}

function localTagExists(tag) {
  return spawnSync(
    'git',
    ['show-ref', '--verify', '--quiet', `refs/tags/${tag}`],
    { cwd: root, stdio: 'ignore', shell: false }
  ).status === 0;
}

function readWhatsNewVersion() {
  const source = fs.readFileSync(
    path.join(root, 'src', 'whatsNew.js'),
    'utf8'
  );
  const match = source.match(
    /LATEST_WHATS_NEW_VERSION\s*=\s*['"]([^'"]+)['"]/
  );

  if (!match) {
    fail('Could not read LATEST_WHATS_NEW_VERSION.');
  }

  return match[1];
}

async function refreshPreparedRelease(version, versionCode, current, commit) {
  if (version !== current.versionName || versionCode !== current.versionCode) {
    fail('The replacement must keep the original version name and code.');
  }
  const tag = `v${version}`;
  const refs = new Map(output('git', [
    'ls-remote', 'origin', 'refs/heads/main', `refs/tags/${tag}`, `refs/tags/${tag}^{}`,
  ]).split('\n').map(line => line.split('\t').reverse()));
  const previousCommit = refs.get('refs/heads/main');
  if (!previousCommit || localTagExists(tag) || refs.has(`refs/tags/${tag}`) || refs.has(`refs/tags/${tag}^{}`)) {
    fail('The previous candidate must be on main and must not have a release tag.');
  }
  const archive = argumentValue('--retest-archive');
  const releaseDir = path.join(root, 'release');
  const preparationProofPath = path.join(releaseDir, 'release-preparation-proof.json');
  const { preparationProof } = assertReleasePreparationProof(root, previousCommit, archive || releaseDir);
  if (!archive || previousCommit !== commit) assertPackagingOnlyRefresh(root, previousCommit, commit);
  const initialReleaseCommit = preparationProof.packagingRefresh?.initialReleaseCommit ?? previousCommit;
  if (initialReleaseCommit !== commit) assertPackagingOnlyRefresh(root, initialReleaseCommit, commit);
  const buildEvidence = [
    path.join(releaseDir, 'build-manifest.json'),
    path.join(releaseDir, `kelani-sbd-tracker-v${version}.apk`),
    path.join(releaseDir, 'play', `kelani-sbd-tracker-v${version}.aab`),
    path.join(root, '.private', `play-receipt-${versionCode}.json`),
  ];
  if (buildEvidence.some(file => fs.existsSync(file))) {
    fail('Packaging recovery is only available before creating or uploading signed release artifacts.');
  }
  readReleaseNotes(version, root);
  checkDependencySecurity({ dependabot: true });
  const { client, serviceToken } = require('./play-api-client.cjs');
  const api = client(await serviceToken(process.env.KELANI_PLAY_CREDENTIALS));
  const app = `/applications/${encodeURIComponent(current.packageName)}`;
  let versionHasGeneratedApks = true;
  try {
    await api.request('GET', `${app}/generatedApks/${versionCode}`);
  } catch (error) {
    if (error.status !== 404) throw error;
    versionHasGeneratedApks = false;
  }
  if (versionHasGeneratedApks) fail('Google Play already knows this version code.');

  const replacement = {
    ...preparationProof,
    ...(initialReleaseCommit !== commit && {
      packagingRefresh: { initialReleaseCommit, commit, confirmedAt: new Date().toISOString() },
    }),
  };
  if (archive) {
    const webPath = path.join(releaseDir, 'web-test-proof.json');
    const web = readJson(webPath);
    if (web.commit !== previousCommit || readWhatsNewVersion() !== version ||
        fs.existsSync(preparationProofPath)) fail('Expected a fresh test on the staged version.');
    replacement.retestedReleaseCommit = previousCommit;
    replacement.webTestCommit = previousCommit;
    replacement.webTestProofSha256 = sha256File(webPath);
    const tmp = fs.mkdtempSync(path.join(releaseDir, 'retest-'));
    try {
      fs.copyFileSync(webPath, path.join(tmp, 'web-test-proof.json'));
      fs.writeFileSync(path.join(tmp, 'release-preparation-proof.json'), JSON.stringify(replacement));
      assertReleasePreparationProof(root, commit, tmp);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  const pending = `${preparationProofPath}.pending`;
  fs.writeFileSync(pending, `${JSON.stringify(replacement, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
  fs.renameSync(pending, preparationProofPath);
  fs.rmSync(path.join(releaseDir, 'release-staging-proof.json'), { force: true });
  console.log(`✅ Unbuilt release refreshed: ${version}/${versionCode} at ${commit}`);
  console.log('✅ Existing web test covers unchanged app files. Fresh CI and build evidence are required.');
}

async function main() {
  if (!process.argv.includes('--confirmed')) {
    fail(
      'Release preparation requires separate explicit permission.\n' +
      'Run: npm run release:prepare -- ' +
      '--version X.Y.Z --version-code N --confirmed'
    );
  }

  const targetVersion = argumentValue('--version');
  const targetVersionCode = Number(
    argumentValue('--version-code')
  );
  const nextVersion = parseVersion(targetVersion);

  if (
    !Number.isInteger(targetVersionCode) ||
    targetVersionCode <= 0
  ) {
    fail('versionCode must be a positive integer.');
  }

  assertCleanSourceTreeExceptRelease(root);
  assertVerifiedReleaseCommits(root);

  const branch = output('git', [
    'rev-parse',
    '--abbrev-ref',
    'HEAD',
  ]);

  if (branch !== 'main') {
    fail(`Release preparation must run from main, not ${branch}.`);
  }

  const current = readVersionInfo(root);
  const currentVersion = parseVersion(current.versionName);
  const sourceCommit = getHeadCommit(root);

  if (process.argv.includes('--refresh-prepared')) {
    await refreshPreparedRelease(targetVersion, targetVersionCode, current, sourceCommit);
    return;
  }

  if (!isHigherVersion(nextVersion, currentVersion)) {
    fail(
      `${targetVersion} must be higher than ${current.versionName}.`
    );
  }

  if (targetVersionCode <= current.versionCode) {
    fail(
      `versionCode ${targetVersionCode} must be higher than ` +
      `${current.versionCode}.`
    );
  }

  const whatsNewVersion = readWhatsNewVersion();
  if (whatsNewVersion !== targetVersion) {
    fail(
      `What’s New is prepared for ${whatsNewVersion}, not ` +
      `${targetVersion}. Update and web-test What’s New before ` +
      'release preparation.'
    );
  }

  const releaseDir = path.join(root, 'release');
  const webProofPath = path.join(
    releaseDir,
    'web-test-proof.json'
  );
  const preparationProofPath = path.join(
    releaseDir,
    'release-preparation-proof.json'
  );
  const notesPath = path.join(
    root,
    'docs',
    'releases',
    `release-notes-v${targetVersion}.md`
  );

  if (!fs.existsSync(webProofPath)) {
    fail(
      'Missing web-test proof. First run:\n' +
      'npm run release:web-tested -- --confirmed'
    );
  }

  const webProof = readJson(webProofPath);

  if (
    webProof.schema !== 1 ||
    webProof.generatedBy !== 'scripts/mark-web-tested.js' ||
    webProof.confirmedByUser !== true ||
    webProof.visibleWebTestPassed !== true ||
    webProof.commit !== sourceCommit ||
    webProof.versionName !== current.versionName ||
    webProof.versionCode !== current.versionCode
  ) {
    fail(
      'Web-test proof does not match current HEAD and version.'
    );
  }

  readReleaseNotes(targetVersion, root);

  const tag = `v${targetVersion}`;

  if (localTagExists(tag)) {
    fail(`Local tag ${tag} already exists.`);
  }

  const remoteRefs = output('git', [
    'ls-remote',
    'origin',
    'refs/heads/main',
    `refs/tags/${tag}`,
    `refs/tags/${tag}^{}`,
  ]).split('\n').map(line => line.split('\t'));
  const remoteMain = remoteRefs.find(([, ref]) => ref === 'refs/heads/main')?.[0];
  if (!remoteMain) fail('Could not verify the current origin/main.');
  if (remoteRefs.some(([, ref]) => ref?.startsWith('refs/tags/'))) {
    fail(`Remote tag ${tag} already exists.`);
  }

  const ancestry = spawnSync('git', ['merge-base', '--is-ancestor', remoteMain, sourceCommit], {
    cwd: root,
    stdio: 'ignore',
  });
  if (ancestry.status !== 0) {
    fail('The candidate does not include current origin/main. Fetch and integrate main before preparing the version.');
  }

  // Verify live security reports before changing version fields or writing proof.
  checkDependencySecurity({ dependabot: true });

  const files = [
    'package.json',
    'package-lock.json',
    'android/app/build.gradle',
  ];

  const originals = Object.fromEntries(
    files.map(file => [
      file,
      fs.readFileSync(path.join(root, file), 'utf8'),
    ])
  );

  try {
    const pkg = JSON.parse(originals['package.json']);
    const lock = JSON.parse(originals['package-lock.json']);

    pkg.version = targetVersion;
    lock.version = targetVersion;

    if (lock.packages?.['']) {
      lock.packages[''].version = targetVersion;
    }

    fs.writeFileSync(
      path.join(root, 'package.json'),
      `${JSON.stringify(pkg, null, 2)}\n`
    );
    fs.writeFileSync(
      path.join(root, 'package-lock.json'),
      `${JSON.stringify(lock, null, 2)}\n`
    );

    let gradle = originals['android/app/build.gradle'];

    const oldName = `versionName "${current.versionName}"`;
    const oldCode = `versionCode ${current.versionCode}`;

    if (
      gradle.split(oldName).length !== 2 ||
      gradle.split(oldCode).length !== 2
    ) {
      fail('Could not identify the current Android version fields.');
    }

    gradle = gradle
      .replace(oldName, `versionName "${targetVersion}"`)
      .replace(oldCode, `versionCode ${targetVersionCode}`);

    fs.writeFileSync(
      path.join(root, 'android/app/build.gradle'),
      gradle
    );

    const prepared = readVersionInfo(root);

    if (
      prepared.versionName !== targetVersion ||
      prepared.versionCode !== targetVersionCode
    ) {
      fail('Prepared version fields do not match the request.');
    }

    fs.mkdirSync(releaseDir, { recursive: true });

    fs.writeFileSync(
      preparationProofPath,
      `${JSON.stringify({
        schema: 1,
        generatedBy: 'scripts/prepare-release.js',
        confirmedByUser: true,
        confirmedAt: new Date().toISOString(),
        sourceCommit,
        sourceVersion: current.versionName,
        sourceVersionCode: current.versionCode,
        targetVersion,
        targetVersionCode,
        webTestCommit: webProof.commit,
        webTestProofSha256: sha256File(webProofPath),
      }, null, 2)}\n`
    );
  } catch (error) {
    for (const [file, text] of Object.entries(originals)) {
      fs.writeFileSync(path.join(root, file), text);
    }

    fs.rmSync(preparationProofPath, { force: true });
    throw error;
  }

  console.log('\n✅ Release preparation explicitly authorized');
  console.log(`✅ Source commit: ${sourceCommit}`);
  console.log(
    `✅ ${current.versionName}/${current.versionCode} → ` +
    `${targetVersion}/${targetVersionCode}`
  );
}

main().catch(error => {
  console.error(`\nERROR: ${error.message}`);
  process.exitCode = 1;
});
