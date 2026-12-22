import { execFileSync } from 'node:child_process';

test('Capacitor and Electron can read and write XML with their existing plist imports', () => {
  // Use native Node resolution, without the test runner's module interop.
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { createRequire } from 'node:module';
    import plist, { build, parse } from 'plist';
    const require = createRequire(import.meta.url);
    const value = { name: 'A & B', flags: [true, false], count: 3 };
    assert.deepEqual(plist.parse(build(value)), value);
    assert.deepEqual(parse(require('plist').build(value)), value);
    for (const consumer of ['@capacitor/cli', '@electron/packager', 'native-run']) {
      const load = createRequire(require.resolve(consumer));
      assert.equal(load('plist'), plist);
    }
    await import('@electron/packager');
  `]);
});
