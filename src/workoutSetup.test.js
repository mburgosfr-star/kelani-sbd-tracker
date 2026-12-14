import { translations } from "./translations";
import { generateAccessoriesForWorkout } from './accessoryGeneration';
import { generateSmartWorkoutPrepItems } from './warmupAndPrepGeneration';
import {
  ACCESSORY_CATALOG,
  COOLDOWN_CATALOG,
  applyWorkoutPreset,
  getWorkoutAccessories,
  getWorkoutCooldown,
  PREPARATION_CATALOG,
  createWorkoutSetup,
  normalizeWorkoutSetup,
} from './workoutSetup';

describe('user workout setup', () => {
  it('migrates the former choices into an editable starting setup', () => {
    const setup = createWorkoutSetup({ preparationMode: 'basicFirst', accessoryMode: 'standard' });
    expect(setup.preparation.byLift.Bench.map(item => item.key)).toEqual([
      'prepBandPullApart', 'prepBandExternalRotation',
    ]);
    expect(setup.accessories.byLift.Bench.map(item => item.key)).toEqual(['hipThrust', 'row']);
  });

  it('offers the complete exercise catalog for every big lift', () => {
    expect(PREPARATION_CATALOG.Squat.map(item => item.key)).toEqual(
      PREPARATION_CATALOG.Bench.map(item => item.key)
    );
    expect(PREPARATION_CATALOG.Deadlift.map(item => item.key)).toContain('prepBeachStretch');
    expect(ACCESSORY_CATALOG.Squat.map(item => item.key)).toEqual(
      ACCESSORY_CATALOG.Deadlift.map(item => item.key)
    );
    expect(ACCESSORY_CATALOG.Bench.map(item => item.key)).toContain('seatedCalfRaise');
  });

  it('uses only chosen preparation movements once for a combined workout', () => {
    const setup = normalizeWorkoutSetup({
      preparation: { enabled: true, byLift: {
        Squat: [{ key: 'prepHipOpeners', sets: 3, reps: 8 }],
        Bench: [{ key: 'prepBandPullApart', sets: 2, reps: 15 }],
        Deadlift: [],
      } },
      accessories: { enabled: false, byLift: {} },
    });
    expect(generateSmartWorkoutPrepItems(['Squat', 'Bench'], 'basicFirst', setup)).toEqual([
      expect.objectContaining({ labelKey: 'prepHipOpeners', prescription: '3×8' }),
      expect.objectContaining({ labelKey: 'prepBandPullApart', prescription: '2×15' }),
    ]);
  });

  it('uses only the user-selected accessories, including during a taper', () => {
    const setup = normalizeWorkoutSetup({
      preparation: { enabled: false, byLift: {} },
      accessories: { enabled: true, byLift: {
        Squat: [],
        Bench: [{ key: 'lateralRaise', sets: 3, reps: 15 }],
        Deadlift: [],
      } },
    });
    const accessories = generateAccessoriesForWorkout({
      type: 'training', lift: 'Bench', accessoryIntensity: 'light',
    }, { workoutSetup: setup, oneRMs: { Bench: 100 } });
    expect(accessories).toHaveLength(1);
    expect(accessories[0]).toMatchObject({ key: 'lateralRaise', reps: 15 });
    expect(accessories[0].weights).toHaveLength(3);
  });
});

test('core stability keeps bench choices and combines two lifts without duplicates', () => {
  const setup = createWorkoutSetup({ trainingApproach: 'powerbuilding', meetDayEnabled: true });
  const plan = applyWorkoutPreset(setup, 'core');
  expect(plan.preparation.byLift.Bench).toEqual(setup.preparation.byLift.Bench);
  expect(plan.trainingApproach).toBe('powerbuilding');
  expect(plan.meetDayEnabled).toBe(true);
  const lifts = ['Squat', 'Deadlift'];
  expect(generateSmartWorkoutPrepItems(lifts, 'basicFirst', plan).map(item => item.labelKey))
    .toEqual(['catCamel', 'birdDog', 'prepGluteBridges', 'prepBodyweightSquats', 'prepBracingBreaths', 'prepHipHinges']);
  expect(getWorkoutAccessories(plan, lifts).map(item => item.key)).toEqual(['sidePlank', 'modifiedCurl', 'deadBug']);
  const saved = normalizeWorkoutSetup(JSON.parse(JSON.stringify(plan)));
  expect(getWorkoutCooldown(saved).map(item => item.durationSeconds)).toEqual([300, 120]);
});

test.each(['nl', 'en', 'ca'])('every selectable exercise has instructions in %s', language => {
  const keys = new Set([PREPARATION_CATALOG, ACCESSORY_CATALOG, COOLDOWN_CATALOG]
    .flatMap(catalog => Object.values(catalog).flat().map(item => item.labelKey)));
  for (const key of keys) {
    expect(translations[language][key + 'Guide'], key).toMatch(/\S/);
  }
});
