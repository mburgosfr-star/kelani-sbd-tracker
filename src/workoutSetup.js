import { validProgression } from './progressiveSbd';
import { optionalAccessories, optionalPreparation } from './exerciseLibrary';

// User-owned workout structure.  Loads and percentages remain Kelani's job;
// this file only describes which optional movements the lifter wants to do.

export const BIG_LIFTS = ['Squat', 'Bench', 'Deadlift'];

const mobility = [
  { key: 'catCamel', sets: 1, reps: 8 },
  { key: 'walk', sets: 1, durationSeconds: 300 },
  { key: 'bellyBreathing', sets: 1, durationSeconds: 120 },
];
const core = [
  { key: 'birdDog', sets: 2, reps: 5, perSide: true },
  { key: 'modifiedCurl', sets: 2, reps: 5 },
  { key: 'sidePlank', sets: 1, durationSeconds: 15, perSide: true },
  { key: 'deadBug', sets: 2, reps: 5, perSide: true },
];
const labeled = item => ({ ...item, labelKey: item.key });
export const COOLDOWN_CATALOG = { All: [
  ...mobility,
  { key: 'cooldownRhomboidStretch', sets: 4, durationSeconds: 10, perSide: true },
  { key: 'cooldownMassage', sets: 1, durationSeconds: 120 },
].map(labeled) };

const PREPARATION_CATALOG_BY_LIFT = {
  Squat: [
    ...[...mobility, ...core].map(labeled),
    { key: 'prepHipOpeners', labelKey: 'prepHipOpeners', sets: 2, reps: 10, perSide: true },
    { key: 'prepBodyweightSquats', labelKey: 'prepBodyweightSquats', sets: 2, reps: 10 },
    { key: 'prepGluteBridges', labelKey: 'prepGluteBridges', sets: 2, reps: 12 },
    { key: 'prepBracingBreaths', labelKey: 'prepBracingBreaths', sets: 2, reps: 5 },
  ],
  Bench: [
    { key: 'prepBandPullApart', labelKey: 'prepBandPullApart', sets: 2, reps: 20 },
    { key: 'prepBandExternalRotation', labelKey: 'prepBandExternalRotation', sets: 2, reps: 15, perSide: true },
    { key: 'prepLightRows', labelKey: 'prepLightRows', sets: 2, reps: 15 },
    { key: 'prepScapPushups', labelKey: 'prepScapPushups', sets: 2, reps: 10 },
    { key: 'prepBeachStretch', labelKey: 'prepBeachStretch', sets: 2, reps: 8, perSide: true },
    { key: 'prepThoracicFoamRoller', labelKey: 'prepThoracicFoamRoller', sets: 2, reps: 8 },
    { key: 'prepWallRollsExternalRotation', labelKey: 'prepWallRollsExternalRotation', sets: 3, reps: 8 },
    { key: 'prepClosedChainScapulaWall', labelKey: 'prepClosedChainScapulaWall', sets: 2, reps: 8 },
    { key: 'prepScapPushupPosition', labelKey: 'prepScapPushupPosition', sets: 2, reps: 10 },
  ],
  Deadlift: [
    { key: 'prepHipHinges', labelKey: 'prepHipHinges', sets: 2, reps: 10 },
    { key: 'prepLatPulldowns', labelKey: 'prepLatPulldowns', sets: 2, reps: 15 },
    { key: 'prepHamstringSweeps', labelKey: 'prepHamstringSweeps', sets: 2, reps: 10, perSide: true },
    { key: 'prepEmptyBarRows', labelKey: 'prepEmptyBarRows', sets: 2, reps: 10 },
  ],
};

const ACCESSORY_CATALOG_BY_LIFT = {
  Squat: [
    ...core.map(item => ({
      ...labeled(item), source: 'bodyweight', sets: 2,
      ...(item.durationSeconds ? { durationSeconds: 20 } : { reps: item.key === 'modifiedCurl' ? 5 : 8 }),
    })),
    { key: 'pulldown', labelKey: 'accessoryPulldown', sets: 4, reps: 10, source: 'deadlift', pct: 0.25 },
    { key: 'legCurl', labelKey: 'accessoryLegCurl', sets: 4, reps: 12, source: 'squat', pct: 0.35 },
    { key: 'hipAbduction', labelKey: 'accessoryHipAbduction', sets: 4, reps: 12, source: 'squat', pct: 0.45 },
    { key: 'plank', labelKey: 'accessoryPlank', sets: 4, durationSeconds: 30, source: 'bodyweight' },
  ],
  Bench: [
    { key: 'hipThrust', labelKey: 'accessoryHipThrust', sets: 4, reps: 8, source: 'deadlift', pct: 0.60 },
    { key: 'row', labelKey: 'accessoryRow', sets: 4, reps: 10, source: 'deadlift', pct: 0.25 },
    { key: 'lateralRaise', labelKey: 'accessoryLateralRaise', sets: 4, reps: 12, source: 'fixed', weight: 5, perSide: true },
    { key: 'legExtension', labelKey: 'accessoryLegExtension', sets: 4, reps: 12, source: 'squat', pct: 0.35 },
  ],
  Deadlift: [
    { key: 'legExtension', labelKey: 'accessoryLegExtension', sets: 4, reps: 12, source: 'squat', pct: 0.35 },
    { key: 'plank', labelKey: 'accessoryPlank', sets: 4, durationSeconds: 30, source: 'bodyweight' },
    { key: 'legCurl', labelKey: 'accessoryLegCurl', sets: 4, reps: 12, source: 'squat', pct: 0.35 },
    { key: 'seatedCalfRaise', labelKey: 'accessorySeatedCalfRaise', sets: 4, reps: 12, source: 'squat', pct: 0.55 },
  ],
};

function allUniqueExercises(catalog) {
  const seen = new Set();
  return BIG_LIFTS.flatMap(lift => catalog[lift] || []).filter(item => {
    if (seen.has(item.key)) return false;
    seen.add(item.key);
    return true;
  });
}

const ALL_PREPARATION_EXERCISES = [...allUniqueExercises(PREPARATION_CATALOG_BY_LIFT), ...optionalPreparation];
const ALL_ACCESSORY_EXERCISES = [...allUniqueExercises(ACCESSORY_CATALOG_BY_LIFT), ...optionalAccessories];

// Every exercise is deliberately available for every big lift. The lift
// grouping describes when it is shown in a workout, not who is allowed to use
// the exercise.
export const PREPARATION_CATALOG = Object.fromEntries(
  BIG_LIFTS.map(lift => [lift, ALL_PREPARATION_EXERCISES])
);
export const ACCESSORY_CATALOG = Object.fromEntries(
  BIG_LIFTS.map(lift => [lift, ALL_ACCESSORY_EXERCISES])
);

function entriesFor(catalog, keys) {
  return (keys || []).map(key => {
    const template = Object.values(catalog).flat().find(item => item.key === key);
    return template ? { key: template.key, sets: template.sets, reps: template.reps, durationSeconds: template.durationSeconds } : null;
  }).filter(Boolean);
}

function frequencyPreference(days) {
  return Number.isInteger(days) && days >= 1 && days <= 5 ? { weeklyTrainingDays: days } : {};
}

export function createWorkoutSetup({ progression, weeklyTrainingDays, preparationMode = 'basicFirst', accessoryMode = 'off', trainingApproach = 'powerlifting', meetDayEnabled = false } = {}) {
  const prep = preparationMode === 'off' ? {} : {
    Squat: entriesFor(PREPARATION_CATALOG, ['prepHipOpeners', 'prepBodyweightSquats']),
    Bench: entriesFor(PREPARATION_CATALOG, ['prepBandPullApart', 'prepBandExternalRotation']),
    Deadlift: entriesFor(PREPARATION_CATALOG, ['prepHipHinges', 'prepLatPulldowns']),
  };
  const accessories = accessoryMode === 'off' ? {} : {
    Squat: entriesFor(ACCESSORY_CATALOG, accessoryMode === 'standard' ? ['pulldown', 'legCurl'] : ['hipAbduction', 'legCurl']),
    Bench: entriesFor(ACCESSORY_CATALOG, accessoryMode === 'standard' ? ['hipThrust', 'row'] : ['lateralRaise', 'row']),
    Deadlift: entriesFor(ACCESSORY_CATALOG, accessoryMode === 'lowerBodyFriendly' ? ['legCurl', 'seatedCalfRaise'] : ['legExtension', 'plank']),
  };
  return { version: 1, ...(validProgression(progression) && { progression }), ...frequencyPreference(weeklyTrainingDays), trainingApproach: trainingApproach === 'powerbuilding' ? 'powerbuilding' : 'powerlifting', meetDayEnabled: meetDayEnabled !== false, preparation: { enabled: preparationMode !== 'off', byLift: prep }, accessories: { enabled: accessoryMode !== 'off', byLift: accessories } };
}

function normalizeEntry(entry, template) {
  const sets = Math.max(1, Math.min(12, Number(entry?.sets) || template.sets));
  const durationSeconds = template.durationSeconds
    ? Math.max(5, Math.min(600, Number(entry?.durationSeconds) || template.durationSeconds))
    : undefined;
  const reps = template.durationSeconds ? undefined : Math.max(1, Math.min(100, Number(entry?.reps) || template.reps));
  return { key: template.key, sets, reps, durationSeconds };
}

export const liftCombinations = [
  ['Squat', 'Bench'], ['Squat', 'Deadlift'], ['Bench', 'Deadlift'], BIG_LIFTS,
];

export function combinationKey(lifts) {
  return BIG_LIFTS.filter(lift => lifts.includes(lift)).join('+');
}

function normalizeCombinations(value, sections) {
  const result = {};
  for (const lifts of liftCombinations) {
    const id = combinationKey(lifts);
    const saved = value?.[id];
    if (!saved) continue;
    const plan = {};
    for (const section of ['preparation', 'accessories']) {
      const byLift = sections[section].byLift;
      const choices = Object.entries(saved[section] || {}).filter(([key, lift]) =>
        lifts.includes(lift) && byLift[lift].some(item => item.key === key) &&
        lifts.some(other => other !== lift && byLift[other].some(item => item.key === key)));
      if (choices.length) plan[section] = Object.fromEntries(choices);
    }
    if (Array.isArray(saved.order)) {
      const keys = new Set(lifts.flatMap(lift => sections.accessories.byLift[lift].map(item => item.key)));
      const order = [...new Set(saved.order.filter(key => keys.has(key)))];
      if (order.length) plan.order = order;
    }
    if (Object.keys(plan).length) result[id] = plan;
  }
  return result;
}

export function doseSource(setup, section, lifts, key) {
  const preferred = setup?.combinations?.[combinationKey(lifts)]?.[section]?.[key];
  const has = lift => setup?.[section]?.byLift?.[lift]?.some(item => item.key === key);
  return lifts.includes(preferred) && has(preferred) ? preferred : lifts.find(has);
}

export function normalizeWorkoutSetup(value, legacy = {}) {
  const fallback = createWorkoutSetup({ ...legacy, meetDayEnabled: legacy.meetDayEnabled !== false });
  if (!value || typeof value !== 'object') return fallback;
  const normalizeSection = (section, catalog, fallbackSection) => ({
    enabled: Boolean(section?.enabled),
    byLift: Object.fromEntries(Object.keys(catalog).map(lift => {
      const requested = Array.isArray(section?.byLift?.[lift]) ? section.byLift[lift] : fallbackSection.byLift[lift] || [];
      const templates = new Map((catalog[lift] || []).map(item => [item.key, item]));
      const seen = new Set();
      return [lift, requested.map(item => {
        const template = templates.get(item?.key);
        if (!template || seen.has(template.key)) return null;
        seen.add(template.key);
        return normalizeEntry(item, template);
      }).filter(Boolean)];
    })),
  });
  const setup = {
    version: 1,
    ...frequencyPreference(value.weeklyTrainingDays),
    ...(validProgression(value.progression) && { progression: value.progression }),
    trainingApproach: value.trainingApproach === 'powerbuilding' ? 'powerbuilding' : 'powerlifting',
    meetDayEnabled: value.meetDayEnabled !== false,
    ...(value.cooldown && { cooldown: normalizeSection(value.cooldown, COOLDOWN_CATALOG, { byLift: {} }) }),
    preparation: normalizeSection(value.preparation, PREPARATION_CATALOG, fallback.preparation),
    accessories: normalizeSection(value.accessories, ACCESSORY_CATALOG, fallback.accessories),
  };
  if (value.combinations) {
    const combinations = normalizeCombinations(value.combinations, setup);
    if (Object.keys(combinations).length) setup.combinations = combinations;
  }
  return setup;
}

function resolveItems(setup, section, catalog, lifts) {
  const normalized = normalizeWorkoutSetup(setup);
  if (!normalized[section]?.enabled) return [];
  const plan = normalized.combinations?.[combinationKey(lifts || [])];
  const seen = new Set();
  const items = (lifts || []).flatMap(lift => (normalized[section].byLift[lift] || []).map(entry => {
    if (seen.has(entry.key)) return null;
    const source = plan?.[section]?.[entry.key];
    const target = source ? normalized[section].byLift[source].find(item => item.key === entry.key) : entry;
    seen.add(entry.key);
    const template = (catalog[lift] || []).find(item => item.key === entry.key);
    return template ? { ...template, ...target } : null;
  }).filter(Boolean));
  const order = section === 'accessories' && plan?.order;
  if (!order) return items;
  const rank = new Map(order.map((key, index) => [key, index]));
  return items.sort((a, b) => (rank.get(a.key) ?? Infinity) - (rank.get(b.key) ?? Infinity));
}

export function getWorkoutPreparation(setup, lifts) {
  return resolveItems(setup, 'preparation', PREPARATION_CATALOG, lifts);
}

export function getWorkoutAccessories(setup, lifts) {
  return resolveItems(setup, 'accessories', ACCESSORY_CATALOG, lifts);
}


export function applyWorkoutPreset(setup, preset) {
  const defaults = createWorkoutSetup(setup);
  if (preset === 'standard') return { ...defaults, cooldown: { enabled: false, byLift: { All: [] } } };
  const plan = normalizeWorkoutSetup(setup);
  delete plan.combinations;
  plan.preparation.enabled = true;
  plan.accessories.enabled = true;
  if (preset === 'fullBack') {
    for (const lift of BIG_LIFTS) {
      plan.preparation.byLift[lift] = entriesFor(PREPARATION_CATALOG, [
        'catCamel', 'birdDog', 'prepThoracicFoamRoller', 'prepClosedChainScapulaWall',
      ]);
    }
    plan.accessories.byLift = {
      Squat: entriesFor(ACCESSORY_CATALOG, ['sidePlank', 'modifiedCurl']),
      Bench: entriesFor(ACCESSORY_CATALOG, ['sidePlank', 'row']),
      Deadlift: entriesFor(ACCESSORY_CATALOG, ['sidePlank', 'deadBug']),
    };
    plan.cooldown = { enabled: true, byLift: { All: entriesFor(COOLDOWN_CATALOG, ['cooldownRhomboidStretch', 'bellyBreathing']) } };
    return plan;
  }
  if (preset === 'upperBackFriendly') {
    for (const lift of BIG_LIFTS) {
      plan.preparation.byLift[lift] = entriesFor(PREPARATION_CATALOG, [
        'prepBeachStretch', 'prepThoracicFoamRoller', 'prepWallRollsExternalRotation',
        'prepClosedChainScapulaWall', 'prepScapPushupPosition',
      ]);
    }
    plan.accessories.byLift = {
      Squat: entriesFor(ACCESSORY_CATALOG, ['hipAbduction', 'legCurl']),
      Bench: entriesFor(ACCESSORY_CATALOG, ['lateralRaise', 'row']),
      Deadlift: entriesFor(ACCESSORY_CATALOG, ['plank', 'seatedCalfRaise']),
    };
    plan.cooldown = { enabled: true, byLift: { All: entriesFor(COOLDOWN_CATALOG, ['cooldownRhomboidStretch', 'cooldownMassage']) } };
    return plan;
  }
  plan.preparation.byLift.Squat = entriesFor(PREPARATION_CATALOG,
    ['catCamel', 'birdDog', 'prepGluteBridges', 'prepBodyweightSquats']);
  plan.preparation.byLift.Deadlift = entriesFor(PREPARATION_CATALOG,
    ['catCamel', 'birdDog', 'prepBracingBreaths', 'prepHipHinges']);
  plan.accessories.byLift.Squat = entriesFor(ACCESSORY_CATALOG, ['sidePlank', 'modifiedCurl']);
  plan.accessories.byLift.Deadlift = entriesFor(ACCESSORY_CATALOG, ['sidePlank', 'deadBug']);
  plan.cooldown = { enabled: true, byLift: { All: entriesFor(COOLDOWN_CATALOG, ['walk', 'bellyBreathing']) } };
  return plan;
}

export function identifyWorkoutPreset(setup) {
  const plan = normalizeWorkoutSetup(setup);
  if (plan.combinations) return 'custom';
  const signature = value => JSON.stringify([value.preparation, value.accessories,
    value.cooldown ?? { enabled: false, byLift: { All: [] } }]);
  return ['fullBack', 'upperBackFriendly', 'core', 'standard'].find(key =>
    signature(normalizeWorkoutSetup(applyWorkoutPreset(plan, key))) === signature(plan)
  ) ?? 'custom';
}

export function getWorkoutCooldown(setup) {
  return resolveItems(setup, 'cooldown', COOLDOWN_CATALOG, ['All']).map(checklistItem);
}

// Older preparation items store repetitions only in the prescription.
export function checklistDose(item) {
  const match = /^(\d+)×(\d+)/.exec(item.prescription || '');
  const sets = item.sets ?? (match && Number(match[1]));
  return item.durationSeconds
    ? { sets, durationSeconds: item.durationSeconds }
    : { sets, reps: item.reps ?? (match && Number(match[2])) };
}

export function checklistItem(item) {
  return {
    labelKey: item.labelKey,
    prescription: item.durationSeconds ? `${item.sets}×${item.durationSeconds} s` : `${item.sets}×${item.reps}`,
    ...(item.durationSeconds && { durationSeconds: item.durationSeconds, sets: item.sets }),
    perSide: !!item.perSide,
    done: false,
  };
}
