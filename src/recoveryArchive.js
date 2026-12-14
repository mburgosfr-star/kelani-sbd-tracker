import LZString from 'lz-string';
import { packProfileSnapshots, unpackProfileSnapshots } from './workoutPersistence';
import { sameValue } from './profileSyncRecords';

const prefix = 'lz-utf16:';

export function processArchive({ saved, account, record }) {
  const json = saved?.startsWith(prefix) ? LZString.decompressFromUTF16(saved.slice(prefix.length)) : saved;
  const records = saved == null ? [] : JSON.parse(json);
  if (!Array.isArray(records)) throw new Error('Invalid recovery archive');
  if (!record) return records.filter(item => item.account === account)
    .map(item => ({ ...item, profile: unpackProfileSnapshots(item.profile) }));
  if (records.some(item => item.account === record.account && item.side === record.side &&
      sameValue(unpackProfileSnapshots(item.profile), record.profile))) return null;
  const data = JSON.stringify([record, ...records].map(item => ({
    ...item, profile: packProfileSnapshots(item.profile),
  })));
  const compressed = prefix + LZString.compressToUTF16(data);
  return compressed.length < data.length ? compressed : data;
}
