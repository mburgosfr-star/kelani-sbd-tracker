const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { assertPackagingOnlyRefresh, assertReleasePreparationProof, sha256File } = require('./release-common.js');

test('a packaging fix preserves the web test but requires proof tied to the exact new commit', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kelani-release-refresh-'));
  const git = (...args) => execFileSync('git', [
    '-c', 'user.name=Release Test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', ...args,
  ], { cwd: root, encoding: 'utf8' }).trim();
  const write = (file, value) => fs.writeFileSync(path.join(root, file), value);
  const version = (name, code) => {
    write('package.json', JSON.stringify({ version: name }));
    write('package-lock.json', JSON.stringify({ version: name, packages: { '': { version: name } } }));
    write('android/app/build.gradle', `versionName "${name}"\nversionCode ${code}\n`);
  };
  const commit = message => {
    git('add', 'android', 'package.json', 'package-lock.json', 'scripts', 'src');
    git('commit', '-qm', message);
    return git('rev-parse', 'HEAD');
  };
  try {
    git('init', '-q');
    for (const dir of ['android/app', 'scripts', 'src', 'release']) {
      fs.mkdirSync(path.join(root, dir), { recursive: true });
    }
    version('2.2.1', 202);
    write('scripts/package-desktop.cjs', '// old packaging');
    write('src/App.js', '// approved web app');
    const sourceCommit = commit('Web-tested source');
    version('2.3.0', 203);
    const initialReleaseCommit = commit('Prepare version');
    const webPath = 'release/web-test-proof.json';
    const prepPath = 'release/release-preparation-proof.json';
    write(webPath, JSON.stringify({ schema: 1, generatedBy: 'scripts/mark-web-tested.js',
      confirmedByUser: true, visibleWebTestPassed: true, commit: sourceCommit, versionName: '2.2.1', versionCode: 202 }));
    const proof = { schema: 1, generatedBy: 'scripts/prepare-release.js', confirmedByUser: true,
      sourceCommit, webTestCommit: sourceCommit, sourceVersion: '2.2.1', sourceVersionCode: 202,
      targetVersion: '2.3.0', targetVersionCode: 203, webTestProofSha256: sha256File(path.join(root, webPath)) };
    write(prepPath, JSON.stringify(proof));
    assertReleasePreparationProof(root);

    write('scripts/package-desktop.cjs', '// fixed packaging');
    const packagingCommit = commit('Fix packaging');
    assert.throws(() => assertReleasePreparationProof(root), /must directly follow/);
    write(prepPath, JSON.stringify({ ...proof, packagingRefresh: { initialReleaseCommit, commit: packagingCommit } }));
    assert.equal(assertReleasePreparationProof(root).webProof.commit, sourceCommit);

    const retest = { schema: 1, generatedBy: 'scripts/mark-web-tested.js', branch: 'main',
      packageName: 'com.kelani.sbdtracker', confirmedAt: '2026-01-02T00:00:00Z',
      confirmedByUser: true, visibleWebTestPassed: true, commit: initialReleaseCommit,
      versionName: '2.3.0', versionCode: 203 };
    const prepareRetest = overrides => {
      write(webPath, JSON.stringify({ ...retest, ...overrides }));
      write(prepPath, JSON.stringify({ ...proof, confirmedAt: '2026-01-01T00:00:00Z',
        retestedReleaseCommit: initialReleaseCommit, webTestCommit: initialReleaseCommit,
        webTestProofSha256: sha256File(path.join(root, webPath)),
        packagingRefresh: { initialReleaseCommit, commit: packagingCommit } }));
    };
    for (const invalid of [{ confirmedAt: '2025-12-31' }, { commit: sourceCommit },
      { versionCode: 202 }, { confirmedByUser: false }, { branch: 'other' }]) {
      prepareRetest(invalid);
      assert.throws(() => assertReleasePreparationProof(root));
    }
    prepareRetest({});
    assert.equal(assertReleasePreparationProof(root).webProof.commit, initialReleaseCommit);
    write('src/App.js', '// changed web app');
    const changedAppCommit = commit('Change app');
    assert.throws(() => assertReleasePreparationProof(root), /does not match the candidate/);
    assert.throws(() => assertPackagingOnlyRefresh(root, initialReleaseCommit, changedAppCommit), /only be reused/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
