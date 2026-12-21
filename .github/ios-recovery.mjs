import { buildBackupPayload, validateImportedBackup } from '../src/App';
import { readProfile, replaceProfile } from '../src/workoutPersistence';
import { readVerifiedNativeBackup, writeVerifiedNativeBackup } from '../src/backupHistoryStorage';
import { checkDraft, chooseDraft, currentDraft, installDraft } from '../src/openWorkoutSync';

// Run only on a disposable simulator. Restore into isolated storage, never the active profile.
export async function checkRecovery(restarted, io = {
  write: writeVerifiedNativeBackup, read: readVerifiedNativeBackup,
}) {
  const path = 'KelaniSimulator/recovery.json';
  const profile = readProfile(localStorage);
  const draft = currentDraft(profile);
  if (!draft) throw new Error('Missing workout draft');
  if (!restarted) {
    await io.write(path, JSON.stringify(buildBackupPayload(profile)), { keepPrevious: false });
    localStorage.setItem('simulator-saved-draft', JSON.stringify(draft));
    return;
  }
  const backup = JSON.parse(await io.read(path, validateImportedBackup));
  if (!validateImportedBackup(backup)) throw new Error('Invalid simulator backup');
  const data = new Map();
  const storage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
  replaceProfile(storage, backup.data);
  const restored = readProfile(storage);
  const remote = installDraft(restored, currentDraft(restored));
  checkDraft(remote);
  const empty = installDraft(profile, null);
  const received = chooseDraft(empty, remote, null);
  // On reload the app rebuilds the legacy top-level sets from the first lift.
  // Compare the entire transfer to the original and the actual lifts to the resumed UI state.
  if (!draft.workout.lifts?.[0]?.sets?.[0]?.done ||
      JSON.stringify(received.value?.workout.lifts) !== JSON.stringify(draft.workout.lifts)) {
    throw new Error('Restored lift progress');
  }
  if (JSON.stringify(received.value) !== localStorage.getItem('simulator-saved-draft')) throw new Error('Draft transfer');
  const device = installDraft(empty, received.value);
  checkDraft(device);
  if (chooseDraft(device, remote, remote).conflict) throw new Error('Repeated sync');
}
