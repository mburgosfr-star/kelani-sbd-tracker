import LZString from 'lz-string';
import { compactProfileCheckpoint, packProfileSnapshots, unpackProfileSnapshots } from './workoutPersistence';
import { sameValue } from './profileSyncRecords';

const prefix = 'lz-utf16:';

// Keep every recovery point, but store byte-identical history rows only once
// per account. A preference edit should not multiply years of training data.
function packArchive(records) {
  const rows = [];
  const accounts = new Map();
  const packed = records.map(item => {
    const profile = packProfileSnapshots(item.profile);
    if (!Array.isArray(profile.history)) return item;
    if (!accounts.has(item.account)) accounts.set(item.account, new Map());
    const indices = accounts.get(item.account);
    const { history, ...metadata } = profile;
    const refs = history.map(row => {
      const key = JSON.stringify(row);
      if (!indices.has(key)) {
        indices.set(key, rows.length);
        rows.push({ account: item.account, row });
      }
      return indices.get(key);
    });
    return { ...item, profile: metadata, refs };
  });
  return { version: 2, rows, records: packed };
}

function readArchive(saved, listOnly) {
  if (saved == null) return [];
  const json = saved.startsWith(prefix) ? LZString.decompressFromUTF16(saved.slice(prefix.length)) : saved;
  const archive = JSON.parse(json);
  if (Array.isArray(archive)) return archive;
  if (archive?.version !== 2 || !Array.isArray(archive.rows) || !Array.isArray(archive.records)) {
    throw new Error('Invalid recovery archive');
  }
  if (listOnly) return archive.records;
  return archive.records.map(({ refs, ...item }) => {
    if (refs === undefined) return item;
    const history = refs.map(index => {
      const entry = archive.rows[index];
      if (!Number.isSafeInteger(index) || !entry || entry.account !== item.account) {
        throw new Error('Invalid recovery history reference');
      }
      // Snapshot links are expanded in place, independently for each copy.
      return entry.row && typeof entry.row === 'object' ? { ...entry.row } : entry.row;
    });
    return { ...item, profile: { ...item.profile, history } };
  });
}

export function processArchive({ saved, account, record, listOnly, selection, checkpoint }) {
  if (checkpoint != null) return compactProfileCheckpoint(checkpoint);
  const records = readArchive(saved, listOnly);
  if (listOnly) return records.filter(item => item.account === account)
    .map(({ side, savedAt }) => ({ side, savedAt }));
  if (selection) {
    const matches = records.filter(item => item.account === account &&
      item.side === selection.side && item.savedAt === selection.savedAt);
    if (matches.length !== 1) throw new Error('Recovery selection changed');
    return unpackProfileSnapshots(matches[0].profile);
  }
  if (!record) return records.filter(item => item.account === account)
    .map(item => ({ ...item, profile: unpackProfileSnapshots(item.profile) }));
  if (records.some(item => item.account === record.account && item.side === record.side &&
      sameValue(unpackProfileSnapshots(item.profile), record.profile))) return null;
  const data = JSON.stringify(packArchive([record, ...records]));
  const compressed = prefix + LZString.compressToUTF16(data);
  return compressed.length < data.length ? compressed : data;
}
