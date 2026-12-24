import { updateExtraSets } from './workoutSetActions';
import { positionExtraWarmups } from './extraWarmups';
import { roundingPoliciesEqual } from './weightRounding';
import { getCompletedWorkoutNumbers, getEntryCycle } from './workoutHistoryStats';
import { buildReducedWorkout, buildSmartReturnTraining, SMART_RETURN_TRAINING } from './smartReturnTraining';

export function setHasUserState(set) {
  if (!set) return false;

  return Boolean(
    set.extraWarmup || set.extraWorkSet ||
    set.done ||
    set.failed ||
    set.skipped ||
    set.failedAttempts ||
    set.failedWeight != null ||
    set.adjustedWeight != null ||
    set.adjustedFromFailedSet ||
    set.adjustedFromOriginal ||
    set.plannedReps != null ||
    set.weightLimitDisabled ||
    set.effort ||
    Number(set.weight) !== Number(set.originalWeight ?? set.weight)
  );
}

export function accessoriesHaveUserProgress(accessories = []) {
  return (accessories || []).some(accessory =>
    accessory.originalDose ||
    (accessory.done || []).some(Boolean) ||
    (accessory.completedReps || []).some(value => value != null) ||
    (accessory.failed || []).some(Boolean) ||
    (accessory.skipped || []).some(Boolean) ||
    (accessory.adjustedFromFailedSet || []).some(Boolean) ||
    (accessory.adjustedFromOriginal || []).some(Boolean) ||
    (accessory.weights || []).some((weight, index) =>
      Number(weight) !== Number(accessory.originalWeights?.[index] ?? weight)
    )
  );
}

function prepItemKey(item = {}, index = 0) {
  return item.labelKey || item.key || `${item.prescription || 'prep'}-${index}`;
}

export function mergeWorkoutPrepItems(
  currentWorkout = {},
  generatedWorkout = {},
  defaultDone = false
) {
  const currentItems = [
    ...(currentWorkout.prepItems || []),
    ...(currentWorkout.lifts || []).flatMap(liftBlock => liftBlock?.prepItems || []),
  ];
  const progressByKey = new Map();

  currentItems.forEach((item, index) => {
    const key = prepItemKey(item, index);
    if (!progressByKey.get(key)?.done) progressByKey.set(key, item);
  });

  const generated = generatedWorkout.prepItems || [];
  const keys = new Set(generated.map(prepItemKey));
  const retained = defaultDone ? [] : [...progressByKey.entries()]
    .filter(([key, item]) => item.done && !keys.has(key)).map(([, item]) => item);
  return retained.concat(generated.map((item, index) => {
    const key = prepItemKey(item, index);
    const saved = progressByKey.get(key);
    if (!defaultDone && saved?.done) return saved;
    if (!defaultDone && saved?.originalDose && item.prescription === saved.prescription) {
      return { ...item, originalDose: saved.originalDose };
    }
    return {
      ...item,
      done: saved ? Boolean(saved.done) : (item.done ?? defaultDone),
      ...(saved && (saved.skipped || item.skipped) && { skipped: Boolean(saved.done && saved.skipped) }),
    };
  }));
}

// True if the athlete has actually started this workout (a set marked
// done/failed/skipped/adjusted, or preparation/a warmup checked off) — as opposed to a
// slot that merely exists in the plan but hasn't been touched yet. Used to
// decide whether a not-yet-completed workout's in-progress data must be
// preserved during a merge, or whether it's safe to replace with a freshly
// generated prescription. Handles both the multi-lift shape (`workout.lifts`)
// and the flat single-lift shape (sets/warmups directly on the workout).
// Older saved cycles used a lighter prescription for their fourth period.
export function closingWeekChanged(previous, next) {
  const closingPhase = workout => {
    const phase = workout?.smartIdealRoute?.phase;
    return phase === 'transitionWeek' || phase === 'lightWeek' ? phase : null;
  };
  return closingPhase(previous) !== closingPhase(next);
}

export function workoutHasUserProgress(workout) {
  if (Object.values(workout?.exerciseNotes || {}).some(note => typeof note === 'string' && note.trim())) return true;
  const liftBlocks = (workout?.lifts && workout.lifts.length > 0)
    ? workout.lifts
    : [workout];

  return liftBlocks.some(block =>
    block?.originalBlock || block?.extraSets?.length ||
    (block?.sets || []).some(setHasUserState) ||
    (block?.prepItems || []).some(item => item?.done) ||
    (block?.warmups || []).some(setHasUserState)
  ) ||
    (workout?.prepItems || []).some(item => item?.done) ||
    (workout?.cooldownItems || []).some(item => item?.done || item?.originalDose) ||
    accessoriesHaveUserProgress(workout?.accessories);
}

function returnWorkoutHasLoadProgress(workout) {
  const liftBlocks = workout?.lifts?.length ? workout.lifts : [workout];
  return liftBlocks.some(block =>
    (block?.sets || []).some(setHasUserState) ||
    (block?.warmups || []).some(setHasUserState)
  ) || accessoriesHaveUserProgress(workout?.accessories);
}

function repairPaddedMeetWarmups(workout, generated) {
  if (workout?.type !== 'meet' || generated?.type !== 'meet') return workout;

  const savedLifts = workout.lifts || [];
  const generatedLifts = generated.lifts || [];
  let changed = false;

  const lifts = savedLifts.map((savedLift, liftIndex) => {
    const generatedLift = generatedLifts.find(
      liftBlock => liftBlock?.lift === savedLift?.lift
    ) || generatedLifts[liftIndex];
    const savedWarmups = savedLift?.warmups || [];
    const generatedWarmups = generatedLift?.warmups || [];
    const generatedWeights = new Set(
      generatedWarmups.map(warmup => Number(warmup?.weight) || 0)
    );
    const hasOnlyGeneratedWeights = savedWarmups.every(warmup => (
      generatedWeights.has(Number(warmup?.weight) || 0)
    ));
    const hasDuplicatePadding = Boolean(
      savedWarmups.length > generatedWarmups.length &&
      hasOnlyGeneratedWeights
    );

    if (!hasDuplicatePadding) return savedLift;

    changed = true;
    return {
      ...savedLift,
      warmups: generatedWarmups.map(generatedWarmup => ({
        ...generatedWarmup,
        done: savedWarmups.some(savedWarmup => (
          Number(savedWarmup?.weight) === Number(generatedWarmup?.weight) &&
          savedWarmup?.done
        )),
      })),
    };
  });

  if (!changed) return workout;

  const primaryLift = lifts[0] || {};
  return {
    ...workout,
    lifts,
    warmups: primaryLift.warmups || workout.warmups || [],
  };
}

export function mergeGeneratedWorkoutStructure(workouts, generatedWorkouts, history, cycle) {
  const completedWorkoutNumbers = getCompletedWorkoutNumbers(history, cycle);

  return workouts.map((workout, index) => {
    const completedSnapshot = history.find(entry =>
      Number(entry.workoutNumber) === Number(workout.number) &&
      Number(getEntryCycle(entry)) === Number(cycle) &&
      entry.workoutSnapshot?.completed
    )?.workoutSnapshot;
    if (completedSnapshot) return completedSnapshot;
    if (workout.completed || workout.lifts?.some(block => block.originalBlock)) return workout;
    // Convert draft log entries to pending circles, never to successful lifts.
    if (workout.type === 'training' && workout.lifts?.some(block => block.extraSets?.length)) {
      const blocks = workout.lifts;
      workout = { ...workout, lifts: blocks.map(({ extraSets, ...block }) => block) };
      blocks.forEach((block, li) => {
        for (const entry of block.extraSets || []) {
          if (entry && !entry.failed && !entry.skipped) workout = updateExtraSets(workout, li, entry);
        }
      });
    }
    // Earlier drafts appended manual warm-ups, even when a heavier set was still open.
    if (workout.type === 'training' && workout.lifts?.some(block =>
      block.warmups?.some(set => set.extraWarmup && set.addedOrder == null))) {
      const lifts = workout.lifts.map(block => {
        if (!block.warmups?.some(set => set.extraWarmup && set.addedOrder == null) ||
            block.sets?.some(set => set.done || set.failed || set.skipped)) return block;
        const warmups = block.warmups.map((set, i) => set.extraWarmup && set.addedOrder == null
          ? { ...set, addedOrder: i - block.warmups.length } : set);
        return { ...block, warmups: positionExtraWarmups(warmups) };
      });
      workout = { ...workout, lifts, warmups: lifts[0].warmups };
    }
    const generated = generatedWorkouts[index];
    if (!generated) return workout;
    if (workoutHasUserProgress(workout) &&
        closingWeekChanged(workout, generated)) return workout;
    if (workoutHasUserProgress(workout) && (workout.trainingApproach || 'powerlifting') !== (generated.trainingApproach || 'powerlifting')) return workout;
    if (workoutHasUserProgress(workout) && (workout.type === 'meet' || workout.cycleClosingTaper) &&
        (workout.type !== generated.type || Boolean(workout.cycleClosingTaper) !== Boolean(generated.cycleClosingTaper))) return workout;
    if (workoutHasUserProgress(workout) && !roundingPoliciesEqual(workout.weightRounding, generated.weightRounding)) return workout;
    if (workout.smartReturnTraining && workout.type === generated.type &&
      workout.smartIdealRoute?.workoutNumber === generated.smartIdealRoute?.workoutNumber) {
      if (!roundingPoliciesEqual(workout.weightRounding, generated.weightRounding) && !returnWorkoutHasLoadProgress(workout)) {
        const refreshed = (workout.liftReductions ? buildReducedWorkout(generated, workout.liftReductions, workout.ongoingReduction) : buildSmartReturnTraining(generated));
        return { ...refreshed, prepItems: mergeWorkoutPrepItems(workout, refreshed) };
      }
      if (workout.smartReturnTrainingVersion !== SMART_RETURN_TRAINING.version &&
        workout.smartReturnBaseline && !returnWorkoutHasLoadProgress(workout)) {
        const upgraded = buildSmartReturnTraining(workout.smartReturnBaseline);
        return { ...upgraded, prepItems: mergeWorkoutPrepItems(workout, upgraded) };
      }
      return workout;
    }

    const isCompleted = completedWorkoutNumbers.has(Number(generated.number || workout.number));
    const prepDone = isCompleted;

    if (workout.type === 'meet' || (workout.type === 'training' && (workout.lifts || []).length > 0)) {
      if (!isCompleted) {
        // An untouched slot is stale plan data - adopt the fresh prescription.
        // But if the athlete has already checked off sets/warmups here (this
        // is the workout they're mid-session on), replacing it with a blank
        // generated workout would silently wipe that progress on the next
        // app load. Keep their in-progress data instead.
        if (workoutHasUserProgress(workout)) {
          const repairedWorkout = repairPaddedMeetWarmups(workout, generated);
          return {
            ...repairedWorkout,
            prepItems: mergeWorkoutPrepItems(repairedWorkout, generated),
          };
        }

        if (workout.prepItems?.some(item => item.originalDose)) {
          return { ...generated, prepItems: mergeWorkoutPrepItems(workout, generated) };
        }
        return generated;
      }

      return {
        ...workout,
        prepItems: mergeWorkoutPrepItems(workout, generated, prepDone),
        lifts: (workout.lifts || generated.lifts || []).map((liftBlock, liftIndex) => {
          const generatedLiftBlock = (generated.lifts || [])[liftIndex] || {};

          return {
            ...liftBlock,
            prepItems: (liftBlock.prepItems || generatedLiftBlock.prepItems || []).map(item => ({
              ...item,
              done: item.done ?? prepDone,
            })),
          };
        }),
      };
    }

    if (!isCompleted) {
      if (workoutHasUserProgress(workout)) {
        return workout;
      }

      return {
        ...generated,
        prepItems: (generated.prepItems || []).map((item, itemIndex) => ({
          ...item,
          done: workout.prepItems?.[itemIndex]?.done ?? false,
        })),
      };
    }

    return {
      ...workout,
      prepItems: (workout.prepItems || generated.prepItems || []).map(item => ({
        ...item,
        done: item.done ?? prepDone,
      })),
    };
  });
}

export function hydrateWorkoutsWithHistory(workouts, history, cycle) {
  return workouts.map(workout => {
    const completedSnapshot = history.find(entry =>
      Number(entry.workoutNumber) === Number(workout.number) &&
      Number(getEntryCycle(entry)) === Number(cycle) &&
      entry.workoutSnapshot?.completed
    )?.workoutSnapshot;
    if (completedSnapshot) return completedSnapshot;
    if (workout.completed) return workout;
    const savedSnapshot = history.find(
      entry =>
        entry.workoutNumber === workout.number &&
        entry.workoutSnapshot &&
        getEntryCycle(entry) === cycle &&
        (entry.lift === workout.lift || workout.type === 'meet')
    );

    if (savedSnapshot?.workoutSnapshot) {
      if (workout.type === 'meet') {
        const restoredWorkout = {
          ...savedSnapshot.workoutSnapshot,
          lifts: (savedSnapshot.workoutSnapshot.lifts || workout.lifts || []).map((liftBlock, index) => {
            const generatedLiftBlock = (workout.lifts || [])[index] || {};

            return {
              ...liftBlock,
              prepItems: (liftBlock.prepItems || generatedLiftBlock.prepItems || []).map(item => ({
                ...item,
                done: true,
              })),
            };
          }),
        };

        return {
          ...restoredWorkout,
          prepItems: mergeWorkoutPrepItems(restoredWorkout, workout, true),
        };
      }

      const snapshot = savedSnapshot.workoutSnapshot;

      if (snapshot.type === 'training' && (snapshot.lifts || []).length > 0) {
        const restoredLifts = (snapshot.lifts || workout.lifts || []).map((liftBlock, index) => {
          const generatedLiftBlock = (workout.lifts || [])[index] || {};

          return {
            ...liftBlock,
            prepItems: (liftBlock.prepItems || generatedLiftBlock.prepItems || []).map(item => ({
              ...item,
              done: item.done ?? true,
            })),
            warmups: (liftBlock.warmups || generatedLiftBlock.warmups || []).map(item => ({
              ...item,
              done: item.done ?? true,
            })),
            sets: (liftBlock.sets || generatedLiftBlock.sets || []).map(item => ({
              ...item,
              done: item.done ?? true,
            })),
          };
        });

        const primaryLiftBlock = restoredLifts[0] || {};

        return {
          ...snapshot,
          lifts: restoredLifts,
          lift: primaryLiftBlock.lift || snapshot.lift,
          prepItems: mergeWorkoutPrepItems(snapshot, workout, true),
          warmups: primaryLiftBlock.warmups || snapshot.warmups || [],
          sets: primaryLiftBlock.sets || snapshot.sets || [],
          accessories: (snapshot.accessories || workout.accessories || []).map(accessory => ({
            ...accessory,
            done: accessory.done || [],
          })),
          cooldownItems: (snapshot.cooldownItems || workout.cooldownItems || []).map(item => ({
            ...item,
            done: true,
          })),
        };
      }

      return {
        ...snapshot,
        prepItems: (snapshot.prepItems || workout.prepItems || []).map(item => ({
          ...item,
          done: item.done ?? true,
        })),
        warmups: (snapshot.warmups || workout.warmups || []).map(item => ({
          ...item,
          done: item.done ?? true,
        })),
        sets: (snapshot.sets || workout.sets || []).map(item => ({
          ...item,
          done: item.done ?? true,
        })),
        accessories: (snapshot.accessories || workout.accessories || []).map(accessory => ({
          ...accessory,
          done: accessory.done || [],
        })),
        cooldownItems: (snapshot.cooldownItems || workout.cooldownItems || []).map(item => ({
          ...item,
          done: true,
        })),
      };
    }

    const saved = history.find(
      entry =>
        entry.workoutNumber === workout.number &&
        getEntryCycle(entry) === cycle &&
        (entry.lift === workout.lift || workout.type === 'meet')
    );

    if (saved) {
      if (workout.type === 'meet') {
        return {
          ...workout,
          prepItems: (workout.prepItems || []).map(item => ({ ...item, done: true })),
          lifts: (workout.lifts || []).map(liftBlock => ({
            ...liftBlock,
            prepItems: (liftBlock.prepItems || []).map(item => ({ ...item, done: true })),
            warmups: (liftBlock.warmups || []).map(w => ({ ...w, done: true })),
            sets: (liftBlock.sets || []).map(s => ({ ...s, done: true })),
          })),
        };
      }

      return {
        ...workout,
        prepItems: (workout.prepItems || []).map(item => ({ ...item, done: true })),
        warmups: (workout.warmups || []).map(w => ({ ...w, done: true })),
        sets: (workout.sets || []).map(s => ({ ...s, done: true })),
        accessories: (workout.accessories || []).map(a => ({
          ...a,
          done: (a.done || []).map(() => true),
        })),
      };
    }

    return workout;
  });
}
