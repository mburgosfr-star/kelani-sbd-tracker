// Snapshot readers replay strength by lift identity, independently of completionOnly.
export function finishVariants(workout) {
  if (!workout.variantDrafts && !workout.lifts?.some(b => b.originalBlock)) return workout;
  const { variantDrafts, ...finished } = workout;
  finished.lifts = workout.lifts.map(block => {
    if (!block.originalBlock) return block;
    const { originalBlock, ...performed } = block;
    return { ...performed, lift: block.exerciseId };
  });
  const first = finished.lifts[0];
  return { ...finished, lift: first.lift, sets: first.sets, warmups: first.warmups };
}
