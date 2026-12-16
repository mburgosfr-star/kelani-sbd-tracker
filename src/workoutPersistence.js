import LZString from 'lz-string';

// The full record remains a checkpoint. A progress edit atomically replaces only
// the smaller in-progress record. Imports and new checkpoints invalidate old edits.
export const PROFILE_KEY = 'kel-powerlifting-user-data-v1';
const progressKey = PROFILE_KEY + ':progress';
export const PROFILE_SYNC_BASE_KEY = 'kelani-profile-sync-base-v1';

// A multi-lift completion records the same snapshot on several history
// entries. Keep the portable backup format intact. If a local checkpoint
// exceeds the quota, reference only byte-identical snapshots within it.
export function packProfileSnapshots(profile) {
  if (!Array.isArray(profile?.history) || Array.isArray(profile.snapshotLinks)) return profile;
  const originals = new Map();
  const snapshotLinks = [];
  const history = profile.history.map((entry, index) => {
    if (!entry?.workoutSnapshot) return entry;
    const serialized = JSON.stringify(entry.workoutSnapshot);
    if (!originals.has(serialized)) {
      originals.set(serialized, index);
      return entry;
    }
    snapshotLinks.push([index, originals.get(serialized)]);
    const { workoutSnapshot, ...rest } = entry;
    return rest;
  });
  return snapshotLinks.length ? { ...profile, history, snapshotLinks } : profile;
}

export function unpackProfileSnapshots(profile) {
  if (Array.isArray(profile?.snapshotLinks)) {
    for (const [index, source] of profile.snapshotLinks) {
      profile.history[index].workoutSnapshot = profile.history[source].workoutSnapshot;
    }
    delete profile.snapshotLinks;
  }
  return profile;
}

const compressedCheckpointPrefix = 'lz-utf16:';

function parseCheckpoint(raw) {
  if (raw?.startsWith(compressedCheckpointPrefix)) {
    const json = LZString.decompressFromUTF16(raw.slice(compressedCheckpointPrefix.length));
    if (json == null) throw new Error('Invalid compressed profile checkpoint');
    return JSON.parse(json);
  }
  return JSON.parse(raw);
}

function compressCheckpoint(json) {
  const compressed = compressedCheckpointPrefix + LZString.compressToUTF16(json);
  return compressed.length < json.length ? compressed : json;
}

export function compactProfileCheckpoint(raw) {
  return compressCheckpoint(JSON.stringify(packProfileSnapshots(parseCheckpoint(raw))));
}

function writeCheckpoint(storage, profile) {
  // A smaller recovery archive can free space after a one-off quota
  // failure. Do not force all future saves through synchronous compression.
  const preferred = JSON.stringify(profile);
  try {
    storage.setItem(PROFILE_KEY, preferred);
  } catch (error) {
    if (error.name !== 'QuotaExceededError' || !Array.isArray(profile.history)) throw error;
    const packed = JSON.stringify(packProfileSnapshots(profile));
    try {
      storage.setItem(PROFILE_KEY, packed);
    } catch (packedError) {
      if (packedError.name !== 'QuotaExceededError') throw packedError;
      storage.setItem(PROFILE_KEY, compressCheckpoint(packed));
    }
  }
}

// A sync request must detect edits made while awaiting the server. Compare
// the stored strings so repeated checks do not decode the full history.
export function captureProfileStorage(storage) {
  const values = new Map([PROFILE_KEY, progressKey, 'language'].map(key => [key, storage.getItem(key)]));
  let base;
  function effectiveSetup(raw) {
    const delta = JSON.parse(raw);
    if (!base) {
      const checkpoint = parseCheckpoint(values.get(PROFILE_KEY));
      base = { progressRevision: checkpoint?.progressRevision, workoutSetup: checkpoint?.workoutSetup };
    }
    return JSON.stringify(base?.progressRevision && delta?.revision === base.progressRevision &&
      !delta.inProgress?.workouts && delta.workoutSetup ? delta.workoutSetup : base?.workoutSetup);
  }
  return {
    getItem: key => values.get(key),
    acceptCompaction(change) {
      if (change && change.raw === values.get(PROFILE_KEY)) values.set(PROFILE_KEY, change.compact);
    },
    // Only workoutSetup can change the shared projection in a progress delta.
    // Never use this relaxed guard for writes to the local workout.
    isSharedCurrent() {
      if (storage.getItem(PROFILE_KEY) !== values.get(PROFILE_KEY) ||
          storage.getItem('language') !== values.get('language')) return false;
      const progress = storage.getItem(progressKey);
      return progress === values.get(progressKey) ||
        effectiveSetup(progress) === effectiveSetup(values.get(progressKey));
    },
    isCurrent: () => [...values].every(([key, value]) => storage.getItem(key) === value),
  };
}

export function readProfile(storage) {
  const base = unpackProfileSnapshots(parseCheckpoint(storage.getItem(PROFILE_KEY)));
  if (!base || !base.progressRevision) return base;
  const { progressRevision, ...data } = base;
  const progress = JSON.parse(storage.getItem(progressKey));
  if (progress?.revision === progressRevision) {
    // Early progress records stored the complete in-progress calendar.
    if (Array.isArray(progress.inProgress?.workouts)) {
      return { ...data, inProgress: progress.inProgress };
    }
    if (progress.workoutSetup) data.workoutSetup = progress.workoutSetup;
    const workouts = data.inProgress.workouts.slice();
    for (const [index, workout] of progress.changes) workouts[index] = workout;
    data.inProgress = { ...progress.state, workouts };
  }
  return data;
}

export function replaceProfile(storage, data) {
  const { progressRevision, ...profile } = data;
  writeCheckpoint(storage, profile);
  storage.removeItem(progressKey);
}

export function saveProfile(storage, data, previous) {
  if (previous && Object.keys(data).every(key =>
    key === 'inProgress' || (key === 'workoutSetup' && data.workoutSetup) || data[key] === previous.data[key]) &&
      data.inProgress.workouts.length === previous.workouts.length) {
    const { workouts, ...state } = data.inProgress;
    const changes = [];
    workouts.forEach((workout, index) => {
      if (workout !== previous.workouts[index]) changes.push([index, workout]);
    });
    try {
      // Include the current setup on every subsequent delta until the next
      // checkpoint, even if this particular edit only changed a single set.
      storage.setItem(progressKey, JSON.stringify({
        revision: previous.revision, state, changes, workoutSetup: data.workoutSetup,
      }));
      return { ...previous, data };
    } catch (error) {
      if (error.name !== 'QuotaExceededError') throw error;
      // A full replacement can fit even when there is no room for an extra record.
    }
  }
  const revision = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  writeCheckpoint(storage, { ...data, progressRevision: revision });
  storage.removeItem(progressKey);
  return { revision, data, workouts: data.inProgress.workouts };
}

export function clearProfile(storage) {
  storage.removeItem(PROFILE_SYNC_BASE_KEY);
  storage.removeItem(PROFILE_KEY);
  storage.removeItem(progressKey);
}
