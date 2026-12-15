#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const {
  root,
  fail,
  run,
  sha256File,
  readJson,
  readVersionInfo,
  getHeadCommit,
  assertCleanSourceTreeExceptRelease,
  findAndroidSdk,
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
  assertReleaseStagingProof,
  assertVerifiedReleaseCommits,
} = require('./release-common');

const play = require('./play-release-proof.cjs');

function sameJson(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function main() {
  assertCleanSourceTreeExceptRelease(root);
  assertVerifiedReleaseCommits(root);

  const expected = readVersionInfo(root);
  const commit = getHeadCommit(root);
  const releasePreparation =
    assertReleasePreparationProof(root);
  const releaseStaging = assertReleaseStagingProof(root);
  const notes = readReleaseNotes(
    expected.versionName,
    root
  );

  run('node', [
    'scripts/check-release-build-manifest.js',
  ]);

  const manifest = readJson(
    path.join(root, 'release/build-manifest.json')
  );
  const publicApk = path.join(root, manifest.apk.path);
  const publicSha = path.join(
    root,
    `release/kelani-sbd-tracker-v` +
    `${expected.versionName}.apk.sha256`
  );
  const phoneProofPath = path.join(
    root,
    'release/phone-test-proof.json'
  );
  const izzyReportPath = path.join(
    root,
    'release/izzy-report.json'
  );
  const proofPath = path.join(
    root,
    'release/preflight-proof.json'
  );

  if (!fs.existsSync(phoneProofPath)) {
    fail(
      'Missing phone-test proof. Run:\n' +
      'npm run release:phone-tested -- --confirmed'
    );
  }

  const playCandidate = play.candidate(root, require('./release-common'));
  const verifiedPhone = play.verifyPhoneProof(root, require('./release-common'), playCandidate);
  const phoneProof = verifiedPhone.proof;
  const publicHash = sha256File(publicApk);

  const shaText = fs.readFileSync(publicSha, 'utf8');
  if (!shaText.includes(publicHash)) {
    fail('Public SHA file does not match the release APK.');
  }

  fs.rmSync(izzyReportPath, { force: true });
  fs.rmSync(proofPath, { force: true });

  const sdkDir = findAndroidSdk(root);
  const localAssets = publicAssetManifest(publicApk);

  assertApkMetadata(publicApk, expected, sdkDir);
  assertSignedV2(publicApk, sdkDir);
  assertApkHygiene(publicApk);

  // Optional fast path: if a workflow run already built and verified this
  // exact commit cleanly on CI, reuse its result instead of repeating the
  // ~2 minute isolated clean-clone rebuild locally. Safety over speed: any
  // ambiguity at all (missing or ambiguous CI evidence) falls back to the full local
  // rebuild below, no exceptions. A real hash mismatch is NOT treated as
  // ambiguous — it fails loudly, the same way a local rebuild mismatch
  // always has.
  const ciRun = findMatchingCiRun(commit);
  const ciAssetsSha256 = ciRun
    ? fetchCiPublicAssetsSha256(ciRun)
    : null;

  let cleanBuild;

  if (ciRun && ciAssetsSha256) {
    if (
      ciRun.databaseId !== releaseStaging.proof.ci.runId ||
      ciAssetsSha256 !==
        releaseStaging.proof.ci.publicAssetsSha256
    ) {
      fail(
        'Verified CI evidence does not match the release-staging proof.'
      );
    }

    if (ciAssetsSha256 !== localAssets.sha256) {
      fail(
        'Public assets differ from the verified CI build for this ' +
        `commit (workflow run ${ciRun.databaseId}).`
      );
    }

    console.log(
      `\n✅ Reusing verified CI build for commit ${commit} ` +
      `(workflow run ${ciRun.databaseId}) — skipping local clean-clone rebuild`
    );

    cleanBuild = {
      source: 'ci',
      workflowRunId: ciRun.databaseId,
      workflowRunUrl: ciRun.url,
      ciRunCompletedAt: ciRun.updatedAt,
      verifiedAt: new Date().toISOString(),
      publicAssetsSha256: ciAssetsSha256,
    };
  } else {
    if (
      localAssets.text.includes('  assets/public/profile-sync-origin.json\n') &&
      (!process.env.VITE_KELANI_SYNC_URL || !process.env.VITE_KELANI_SYNC_PUBLIC_KEY)
    ) {
      fail(
        'The candidate includes profile sync. Set the same public ' +
        'VITE_KELANI_SYNC_URL and VITE_KELANI_SYNC_PUBLIC_KEY as CI ' +
        'before running the isolated build.'
      );
    }

    run('node', [
      'scripts/test-izzy-build.js',
    ], {
      env: {
        ...process.env,
        KELANI_IZZY_REPORT_PATH:
          path.relative(root, izzyReportPath),
        KELANI_IZZY_KEEP_WORKDIR: '1',
        KELANI_IZZY_EXPECTED_PUBLIC_APK: publicApk,
      },
    });

    const izzy = readJson(izzyReportPath);
    const cleanApk = izzy.cleanApk?.path;

    if (
      izzy.commit !== commit ||
      izzy.versionName !== expected.versionName ||
      izzy.versionCode !== expected.versionCode ||
      !cleanApk ||
      !fs.existsSync(cleanApk)
    ) {
      fail('Izzy report does not match this release.');
    }

    assertApkMetadata(cleanApk, expected, sdkDir);
    assertUnsigned(cleanApk, sdkDir);
    assertApkHygiene(cleanApk);

    const cleanAssets = publicAssetManifest(cleanApk);

    if (
      localAssets.sha256 !== cleanAssets.sha256 ||
      localAssets.text !== cleanAssets.text
    ) {
      fail(
        'Signed and clean unsigned APK public assets differ.'
      );
    }

    cleanBuild = {
      source: 'local',
      reportPath: path.relative(root, izzyReportPath),
      cleanApkSha256: izzy.cleanApk.sha256,
      publicAssetsSha256: cleanAssets.sha256,
      checks: izzy.checks,
    };

    fs.rmSync(izzy.workDir, { recursive: true, force: true });
  }

  const scripts = releaseScriptHashes(root);

  const proof = {
    schema: 1,
    generatedBy: 'scripts/release-preflight.js',
    createdAt: new Date().toISOString(),
    commit,
    packageName: expected.packageName,
    versionName: expected.versionName,
    versionCode: expected.versionCode,
    releasePreparation: {
      sourceCommit:
        releasePreparation.preparationProof.sourceCommit,
      webTestCommit:
        releasePreparation.webProof.commit,
      preparationProofSha256:
        sha256File(
          releasePreparation.preparationProofPath
        ),
      webTestProofSha256:
        sha256File(releasePreparation.webProofPath),
    },
    releaseStaging: {
      proofSha256: sha256File(releaseStaging.proofPath),
      ciRunId: releaseStaging.proof.ci.runId,
      publicAssetsSha256:
        releaseStaging.proof.ci.publicAssetsSha256,
    },
    releaseNotes: {
      path: notes.relativePath,
      sha256: notes.sha256,
    },
    apk: {
      publicPath: path.relative(root, publicApk),
      sha256: publicHash,
      sizeBytes: fs.statSync(publicApk).size,
      signedV2: true,
    },
    phoneTest: {
      proofPath: path.relative(root, phoneProofPath),
      proofSha256: verifiedPhone.sha256,
      delivery: 'google-play',
      bundle: playCandidate.bundle,
      confirmedAt: phoneProof.confirmedAt,
      deviceSerial: phoneProof.deviceSerial,
      valid: true,
    },
    cleanBuild,
    scripts,
    checks: {
      sourceClean: true,
      webTestProof: true,
      releasePreparationProof: true,
      releaseStagingProof: true,
      buildManifest: true,
      phoneTestProof: true,
      playPayloadMatches: true,
      playInstaller: true,
      packageMetadata: true,
      localV2Signing: true,
      cleanUnsignedBuild: true,
      publicAssetsByteIdentical: true,
      assetHygiene: true,
      releaseNotesSafe: true,
    },
  };

  if (!sameJson(scripts, releaseScriptHashes(root))) {
    fail('Release scripts changed during preflight.');
  }

  fs.writeFileSync(
    proofPath,
    `${JSON.stringify(proof, null, 2)}\n`
  );

  console.log(
    '\n✅ PLAY-FIRST RELEASE-PREFLIGHT VOLLEDIG GESLAAGD'
  );
  console.log(`✅ Commit: ${commit}`);
  console.log(`✅ APK SHA-256: ${publicHash}`);
  console.log(`✅ Proof: ${path.relative(root, proofPath)}`);
}

try {
  main();
} catch (error) {
  console.error(`\nERROR: ${error.message}`);
  process.exitCode = 1;
}
