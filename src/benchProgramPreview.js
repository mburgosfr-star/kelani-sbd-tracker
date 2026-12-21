import { getAthleteLevel } from './workoutHistoryStats';
import { getSmartFrequencyScoreTargets } from './smartTrainingConstants';
import { getSmartFrequencyPolicy } from './smartFrequencyPolicy';

import { blocks } from './benchSessions';

// A block boundary never depends on the weekday. Keep the level fixed for
// the block by passing the strength snapshot captured when it began.
export function previewBenchBlock(strengthSnapshot, { completedSessions = 0, weeklyTrainingDays } = {}) {
  const level = getAthleteLevel(strengthSnapshot);
  const sessions = blocks[level];
  if (!Number.isSafeInteger(completedSessions) || completedSessions < 0) throw new RangeError('completedSessions');
  const days = weeklyTrainingDays ?? sessions.length;
  if (!Number.isInteger(days) || days < 1 || days > 7) throw new RangeError('weeklyTrainingDays');
  const cadence = Math.min(days, sessions.length);
  const offset = completedSessions % sessions.length;
  const policy = getSmartFrequencyPolicy(level);
  const targets = getSmartFrequencyScoreTargets(level);
  const exposures = ['Squat', 'Bench', 'Deadlift'].map(lift => ({
    lift,
    sessionsPerBlock: sessions.filter(session => session[lift]).length,
    weeklyTarget: targets[lift].days,
    weeklyLimit: policy[lift].maxTotal,
  }));
  return {
    level, exposures,
    block: Math.floor(completedSessions / sessions.length) + 1,
    nextSession: offset + 1,
    // Nominal spacing for comparison only. Live planning must also apply
    // previous training, missed sessions, recovery and rolling limits.
    sessions: sessions.map((session, index) => ({
      dayOffset: Math.floor((completedSessions - offset + index) * 7 / cadence)
        - Math.floor((completedSessions - offset) * 7 / cadence),
      lifts: Object.entries(session).map(([lift, role]) => ({ lift, role })),
    })),
  };
}
