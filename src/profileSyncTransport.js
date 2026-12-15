import {
  compareSyncWeighings, compareSyncWorkouts, groupSyncRows, sameValue, weighingSyncKey, workoutSyncKey,
} from './profileSyncRecords.js';

function packWorkout(rows) {
  const snapshot = rows[0].workoutSnapshot;
  if (snapshot && rows.every(row => sameValue(row.workoutSnapshot, snapshot))) {
    return { snapshot, rows: rows.map(({ workoutSnapshot, ...row }) => row) };
  }
  return { rows };
}

function splitSnapshot(snapshot) {
  const { history, bodyWeights, workoutResolutions, ...profile } = snapshot.profile;
  return new Map([
    ['profile', profile],
    ...Array.from(groupSyncRows(history, workoutSyncKey), ([key, rows]) => [
      `workout:${key}`, {
        ...packWorkout(rows),
        ...(workoutResolutions?.[key] && { resolution: workoutResolutions[key] }),
      },
    ]),
    ...Array.from(groupSyncRows(bodyWeights, weighingSyncKey), ([key, rows]) => [`weighing:${key}`, rows]),
  ]);
}

function assembleProfile(records) {
  const metadata = records.get('profile');
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw new Error('Invalid profile metadata');
  }
  const history = [];
  const bodyWeights = [];
  const workoutResolutions = {};
  for (const [key, value] of records) {
    if (key === 'profile') continue;
    if (key.startsWith('workout:') && Array.isArray(value?.rows) && value.rows.length) {
      for (const row of value.rows) {
        if (`workout:${workoutSyncKey(row)}` !== key) throw new Error('Invalid workout record');
        history.push(value.snapshot ? { ...row, workoutSnapshot: value.snapshot } : row);
      }
      if (value.resolution) workoutResolutions[key.slice('workout:'.length)] = value.resolution;
    } else if (key.startsWith('weighing:') && Array.isArray(value) && value.length) {
      for (const row of value) {
        if (`weighing:${weighingSyncKey(row)}` !== key) throw new Error('Invalid weighing record');
        bodyWeights.push(row);
      }
    } else throw new Error('Invalid profile record');
  }
  return {
    ...metadata, history: history.sort(compareSyncWorkouts), bodyWeights: bodyWeights.sort(compareSyncWeighings),
    ...(Object.keys(workoutResolutions).length && { workoutResolutions }),
  };
}

function changedRecords(previous, next) {
  const changes = [];
  for (const [key, value] of next) {
    if (!previous.has(key) || !sameValue(value, previous.get(key))) changes.push({ key, value });
  }
  for (const key of previous.keys()) {
    if (!next.has(key)) changes.push({ key, value: null });
  }
  return changes;
}

function* splitBatch(changes) {
  const encode = new TextEncoder();
  let batch = [];
  let bytes = 0;
  for (const change of changes) {
    const size = encode.encode(JSON.stringify(change)).length + 2;
    if (size > 128 * 1024) throw new Error('Profile record exceeds the upload limit');
    if (batch.length === 24 || bytes + size > 192 * 1024) {
      yield batch;
      batch = [];
      bytes = 0;
    }
    batch.push(change);
    bytes += size;
  }
  if (batch.length) yield batch;
}

export function openProfileRecords(call, auth) {
  const cache = new Map();
  const path = '/rest/v1/rpc/kelani_pilot_profile_records';

  function rpc(session, action, args = {}) {
    if (!session?.account || !session.token) throw new Error('Sign-in required');
    return call(path, {
      p_protocol: 2, p_account: session.account, p_action: action,
      p_revision: null, p_since: 0, p_after: '', p_upload: null,
      p_offset: null, p_total: null, p_records: null, ...args,
    }, session.token);
  }

  function snapshot(profile, revision, mode) {
    return { formatVersion: 1, profile, revision, mode };
  }

  async function readPages(session) {
    const prior = cache.get(session.account);
    const since = prior?.revision ?? 0;
    let items;
    let after = '';
    let revision = null;
    do {
      const page = await rpc(session, 'read', { p_revision: revision, p_since: since, p_after: after });
      if (!Number.isSafeInteger(page?.revision) || page.revision < since ||
          (revision !== null && revision !== page.revision)) throw new Error('Invalid profile revision');
      if (page.mode === 'empty' && page.revision === 0) return null;
      if (page.mode === 'legacy' && revision === null && page.snapshot?.formatVersion === 1) {
        return snapshot(assembleProfile(splitSnapshot(page.snapshot)), page.revision, 'legacy');
      }
      if (page.mode !== 'records' || page.revision < 1 || !Array.isArray(page.items)) {
        throw new Error('Invalid profile page');
      }
      if (prior && revision === null && page.revision === since &&
          page.items.length === 0 && page.next === null) return prior.snapshot;
      items ??= new Map(prior?.items);
      let lastKey = after;
      for (const record of page.items) {
        if (typeof record?.key !== 'string' || record.key <= lastKey || !Object.hasOwn(record, 'value')) {
          throw new Error('Invalid record order');
        }
        lastKey = record.key;
        if (record.value === null) items.delete(record.key);
        else items.set(record.key, record.value);
      }
      if (page.next !== null && (page.next !== lastKey || page.next <= after)) {
        throw new Error('Invalid profile page cursor');
      }
      after = page.next;
      revision = page.revision;
    } while (after !== null);

    const result = snapshot(assembleProfile(items), revision, 'records');
    cache.set(session.account, { items, revision, snapshot: result });
    return result;
  }

  async function readInitialProfile(session) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await readPages(session);
      } catch (error) {
        if (error.code !== '40001' || attempt === 2) throw error;
      }
    }
  }

  async function write(session, expected, replacement, isLocalCurrent = () => true) {
    const revision = expected?.revision ?? 0;
    const next = splitSnapshot(replacement);
    const previous = expected?.mode === 'records' ? splitSnapshot(expected) : new Map();
    const changes = changedRecords(previous, next);
    const rejected = async () => ({ applied: false, snapshot: await readInitialProfile(session) });
    if (!isLocalCurrent()) return rejected();
    if (!changes.length) {
      const remote = await readInitialProfile(session);
      return { applied: remote?.revision === revision, snapshot: remote };
    }

    const upload = crypto.randomUUID();
    const args = { p_revision: revision, p_upload: upload, p_total: changes.length };
    try {
      let offset = 0;
      for (const records of splitBatch(changes)) {
        if (!isLocalCurrent()) return rejected();
        const reply = await rpc(session, 'stage', { ...args, p_offset: offset, p_records: records });
        offset += records.length;
        if (reply?.received !== offset) throw new Error('Invalid staged record count');
      }
      if (!isLocalCurrent()) return rejected();
      const result = await rpc(session, 'commit', args);
      if (result?.revision !== revision + 1) throw new Error('Invalid committed profile revision');
      const updated = snapshot(assembleProfile(next), result.revision, 'records');
      cache.set(session.account, { items: next, revision: result.revision, snapshot: updated });
      return { applied: true, snapshot: updated };
    } catch (error) {
      if (error.code !== '40001') throw error;
      return rejected();
    }
  }

  return {
    ...auth,
    readInitialProfile,
    async seedInitialProfile(session, replacement) {
      return (await write(session, null, replacement)).snapshot;
    },
    replaceInitialProfile(session, { expected, replacement, isLocalCurrent }) {
      if (!Number.isSafeInteger(expected?.revision) || expected.revision < 1 ||
          !['legacy', 'records'].includes(expected.mode)) throw new Error('Invalid expected profile revision');
      return write(session, expected, replacement, isLocalCurrent);
    },
  };
}
