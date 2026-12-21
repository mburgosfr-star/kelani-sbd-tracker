// Each session lists a bench role and optional squat/deadlift roles.
export const blocks = {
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
