import { getAthleteLevel } from './workoutHistoryStats';
import { getSmartFrequencyScoreTargets } from './smartTrainingConstants';
import { getSmartFrequencyPolicy } from './smartFrequencyPolicy';

// Design preview only. These are session goals, never prescriptions or PR entries.
// Each session lists a bench role and optional squat/deadlift roles.
const blocks = {
  beginner: [
    { Squat: 'primary', Bench: 'volume' },
    { Deadlift: 'primary', Bench: 'pause' },
    { Bench: 'primary', Squat: 'pause', Deadlift: 'tempo' },
  ],
  intermediate: [
    { Squat: 'primary', Bench: 'volume' },
    { Deadlift: 'primary', Bench: 'technique' },
    { Bench: 'primary', Squat: 'pause' },
    { Squat: 'volume', Bench: 'pause', Deadlift: 'tempo' },
  ],
  advanced: [
    { Squat: 'primary', Bench: 'volume' },
    { Deadlift: 'primary', Bench: 'pause' },
    { Bench: 'technique', Squat: 'pause' },
    { Bench: 'primary' },
    { Squat: 'volume', Deadlift: 'tempo', Bench: 'technique' },
  ],
  elite: [
    { Squat: 'primary', Bench: 'pause' },
    { Bench: 'volume', Deadlift: 'tempo' },
    { Squat: 'pause', Bench: 'technique' },
    { Bench: 'primary', Squat: 'volume' },
    { Deadlift: 'primary', Bench: 'technique' },
  ],
  superhuman: [
    { Squat: 'primary', Bench: 'technique' },
    { Bench: 'volume', Deadlift: 'tempo' },
    { Squat: 'pause', Bench: 'pause' },
    { Deadlift: 'primary', Bench: 'technique' },
    { Squat: 'volume', Bench: 'technique' },
    { Bench: 'primary' },
  ],
};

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
