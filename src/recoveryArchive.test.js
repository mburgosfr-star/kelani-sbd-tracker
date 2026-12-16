import LZString from 'lz-string';
import { processArchive } from './recoveryArchive';

test('legacy copies share unchanged rows without losing independent workout snapshots or crossing accounts', () => {
  function copy(account, work, reps) {
    const workoutSnapshot = { reps };
    return { account, side: 'account', profile: { restDurations: { work }, history: [
      { lift: 'Squat', workoutSnapshot }, { lift: 'Bench', workoutSnapshot },
    ] } };
  }
  const old = copy('a', 60, 3);
  const other = copy('b', 60, 3);
  const edited = copy('a', 120, 3);
  const changed = copy('a', 120, 5);
  let saved = 'lz-utf16:' + LZString.compressToUTF16(JSON.stringify([old, other]));
  for (const record of [edited, changed]) saved = processArchive({ saved, record });
  expect(processArchive({ saved, account: 'a' })).toEqual([changed, edited, old]);
  expect(processArchive({ saved, account: 'b' })).toEqual([other]);
  expect(processArchive({ saved, record: edited })).toBeNull();
  const raw = JSON.parse(saved.startsWith('lz-utf16:') ? LZString.decompressFromUTF16(saved.slice(9)) : saved);
  expect(raw.rows).toHaveLength(5);
  raw.records[0].refs[0] = raw.records.at(-1).refs[0];
  expect(() => processArchive({ saved: JSON.stringify(raw), account: 'a' })).toThrow();
});
