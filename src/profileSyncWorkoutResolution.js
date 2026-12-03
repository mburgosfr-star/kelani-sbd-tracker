import { mergeAccessoryPrsFromWorkout } from './completionState';
import { sameValue } from './profileSyncComparison';
import { fingerprintWorkout } from './profileSyncMerge';
import { groupSyncRows, workoutSyncKey } from './profileSyncRecords';
import { LIFT_ORDER, getHistoryMaxCandidates, getSmartLiftSetsFromSnapshot } from './workoutHistoryStats';

const oneRMFields = ['best1RM', 'previousBest1RM'];
const e1RMFields = ['bestE1RM', 'previousBestE1RM'];
const digestPattern = /^[0-9a-f]{64}$/;

export function readWorkoutResolutions(snapshot) {
  const decisions = snapshot.profile.workoutResolutions ?? {};
  if (typeof decisions !== 'object' || Array.isArray(decisions)) throw new Error('Invalid workout resolutions');
  for (const [key, value] of Object.entries(decisions)) {
    if (!/^\d+:\d+$/.test(key) || !digestPattern.test(value?.accepted) ||
        !Array.isArray(value.rejected) || !value.rejected.every(item => digestPattern.test(item))) {
      throw new Error('Invalid workout resolution');
    }
  }
  return decisions;
}

function withoutFields(record, fields) {
  return Object.fromEntries(Object.entries(record).filter(([key]) => !fields.includes(key)));
}

function achieved(row) {
  if (row.completionOnly) return { oneRM: 0, e1rm: 0 };
  if (row.seedMax || row.manualMax) return getHistoryMaxCandidates(row);
  const snapshot = row.workoutSnapshot ?? row;
  const onlyToday = value => withoutFields(value, [...oneRMFields, ...e1RMFields]);
  const summary = snapshot.completedSummary;
  const hasSets = getSmartLiftSetsFromSnapshot(snapshot, row.lift).length > 0;
  return getHistoryMaxCandidates({
    ...onlyToday(row),
    workoutSnapshot: {
      ...snapshot,
      completedSummary: !hasSets && summary && {
        ...onlyToday(summary),
        ...(Array.isArray(summary.results) && { results: summary.results.map(onlyToday) }),
      },
    },
  });
}

function affectedMaxes(history, selections) {
  const stats = new Map();
  const add = (row, rejected) => {
    if (!LIFT_ORDER.includes(row.lift)) return;
    const { oneRM, e1rm } = achieved(row);
    const previous = stats.get(row.lift) ?? {
      rejectedOneRM: new Set(), rejectedE1RM: new Set(), oneRM: 0, e1rm: 0,
    };
    if (rejected) {
      if (oneRM > 0) previous.rejectedOneRM.add(oneRM);
      if (e1rm > 0) previous.rejectedE1RM.add(e1rm);
    } else {
      previous.oneRM = Math.max(previous.oneRM, oneRM);
      previous.e1rm = Math.max(previous.e1rm, e1rm);
    }
    stats.set(row.lift, previous);
  };
  for (const selection of selections) selection.rejected.forEach(row => add(row, true));
  history.forEach(row => {
    if (stats.has(row.lift)) add(row, false);
  });
  return stats;
}

function isRejected(value, lift, stats, estimated) {
  const evidence = stats.get(lift);
  if (!evidence) return false;
  const number = Number(value);
  return estimated
    ? number > evidence.e1rm && evidence.rejectedE1RM.has(number)
    : number > evidence.oneRM && evidence.rejectedOneRM.has(number);
}

function repairSummary(record, stats) {
  const fields = [
    ...oneRMFields.filter(key => isRejected(record[key], record.lift, stats, false)),
    ...e1RMFields.filter(key => isRejected(record[key], record.lift, stats, true)),
  ];
  return fields.length ? withoutFields(record, [...fields, 'is1RMPR', 'isE1RMPR']) : record;
}

function repairHistory(history, stats) {
  return history.map(row => {
    const result = repairSummary(row, stats);
    const snapshot = result.workoutSnapshot;
    const summary = snapshot?.completedSummary;
    if (!summary) return result;

    const primary = repairSummary(summary, stats);
    const results = Array.isArray(summary.results)
      ? summary.results.map(value => repairSummary(value, stats)) : null;
    if (primary === summary && !results?.some((value, index) => value !== summary.results[index])) return result;

    const { milestoneCelebration, ...rest } = snapshot;
    const changedLifts = new Set(results?.filter((value, index) => value !== summary.results[index])
      .map(value => value.lift) ?? []);
    if (primary !== summary) changedLifts.add(summary.lift);
    const achievements = milestoneCelebration?.achievements?.filter(item =>
      ['1RM', 'e1RM'].includes(item.type) && item.lift !== 'Total' && !changedLifts.has(item.lift));
    return { ...result, workoutSnapshot: {
      ...rest,
      completedSummary: { ...primary, ...(results && { results }) },
      ...(achievements?.length && { milestoneCelebration: { ...milestoneCelebration, achievements } }),
    } };
  });
}

async function updateDecisions(previous, selections, before, after) {
  const decisions = { ...previous };
  const original = groupSyncRows(before, workoutSyncKey);
  const repaired = groupSyncRows(after, workoutSyncKey);
  const rejected = new Map(selections.filter(selection => selection.explicit)
    .map(selection => [selection.key, [selection.rejected]]));
  for (const [key, rows] of original) {
    if (!sameValue(rows, repaired.get(key))) {
      rejected.set(key, [...rejected.get(key) ?? [], rows]);
    }
  }
  for (const [key, alternatives] of rejected) {
    const accepted = await fingerprintWorkout(repaired.get(key));
    const hashes = await Promise.all(alternatives.map(fingerprintWorkout));
    decisions[key] = {
      accepted,
      rejected: [...new Set([...decisions[key]?.rejected ?? [], ...hashes])].filter(hash => hash !== accepted),
    };
  }
  return decisions;
}

function repairedMaxes(profile, base, other, stats) {
  const prs = { ...profile.prs };
  const oneRMs = profile.oneRMs ? { ...profile.oneRMs } : undefined;
  for (const [lift, evidence] of stats) {
    const safe = (values, estimated) => values.map(Number).filter(value =>
      value > 0 && !isRejected(value, lift, stats, estimated));
    const estimatedFloors = isRejected(prs[lift], lift, stats, true)
      ? [base.prs?.[lift], other.prs?.[lift]] : [prs[lift]];
    prs[lift] = Math.max(evidence.e1rm, ...safe(estimatedFloors, true));
    if (oneRMs) {
      const actualFloors = isRejected(oneRMs[lift], lift, stats, false)
        ? [base.oneRMs?.[lift], other.oneRMs?.[lift]] : [oneRMs[lift]];
      oneRMs[lift] = Math.max(evidence.oneRM, ...safe(actualFloors, false));
    }
  }
  return { prs, ...(oneRMs && { oneRMs }) };
}

function repairLocalAccessories(local, history, selections) {
  const discarded = selections.filter(selection => selection.side === 'account')
    .flatMap(selection => selection.rejected);
  const rejected = discarded.reduce((prs, row) => mergeAccessoryPrsFromWorkout(prs, row.workoutSnapshot), {});
  const kept = history.reduce((prs, row) => mergeAccessoryPrsFromWorkout(prs, row.workoutSnapshot), {});
  if (!Object.keys(rejected).length && !Object.keys(kept).length) return local.accessoryPRs;
  const result = { ...local.accessoryPRs, ...Object.fromEntries(Object.entries(kept).map(([key, weight]) =>
    [key, Math.max(weight, Number(local.accessoryPRs?.[key]) || 0)])) };
  for (const [key, weight] of Object.entries(rejected)) {
    if (Number(result[key]) !== weight || (kept[key] ?? 0) >= weight) continue;
    if (kept[key]) result[key] = kept[key];
    else delete result[key];
  }
  return result;
}

export async function applyWorkoutResolutions({ base, account, local, history, selections }) {
  const stats = affectedMaxes(history, selections);
  const repairedHistory = repairHistory(history, stats);
  const workoutResolutions = await updateDecisions(account.workoutResolutions, selections, history, repairedHistory);
  const accessoryPRs = repairLocalAccessories(local, repairedHistory, selections);
  const { strengthMax, eStrengthMax, ...levelPolicy } = local.strengthRatioMaxes ?? {};
  const lostStrength = selections.some(selection => selection.side === 'account') &&
    [...stats.keys()].some(lift => isRejected(local.prs?.[lift], lift, stats, true) ||
      isRejected(local.oneRMs?.[lift], lift, stats, false));
  return {
    history: repairedHistory,
    account: { ...repairedMaxes(account, base, local, stats), workoutResolutions },
    local: {
      ...repairedMaxes(local, base, account, stats),
      ...(accessoryPRs && { accessoryPRs }),
      ...(lostStrength && local.strengthRatioMaxes && { strengthRatioMaxes: levelPolicy }),
    },
  };
}
