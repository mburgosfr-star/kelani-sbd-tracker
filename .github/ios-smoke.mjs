const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const marker = 'simulator-expected-set';

async function waitFor(name, probe) {
  for (let attempt = 0; attempt < 80; attempt++) {
    const result = probe();
    if (result) return result;
    await delay(100);
  }
  throw new Error(name);
}

async function press(text) {
  const button = await waitFor(text, () => [...document.querySelectorAll('button:enabled')]
    .find(el => el.textContent.trim().startsWith(text)));
  button.click();
  await delay(150);
}

function circles() {
  return [...document.querySelectorAll('[data-testid="workout-lift-Squat"] [data-workout-circle-item] button[title]')]
    .filter(button => button.querySelector('[data-testid="workout-circle-reps"]'));
}

export async function exercise() {
  const expected = localStorage.getItem(marker);
  if (expected) {
    await waitFor('Workout or dashboard', () => circles().length || document.querySelector('.dashboard-resume'));
    if (!circles().length) await press('Resume workout');
    await waitFor('Restored set', () => circles().some(button =>
      button.title === expected && button.textContent.includes('✓')));
    return 'Progress restored';
  }

  await press('Get started');
  await press('Skip');
  for (const [field, value] of [['Body',55], ['Squat',45], ['Bench',35], ['Deadlift',62.5]]) {
    const selector = field === 'Body' ? '#onboarding-bodyweight' : 'input[aria-label="' + field + ' Weight"]';
    const input = await waitFor(field, () => document.querySelector(selector));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await delay(100);
  }
  await press('Next');
  await press('Practical SBD Route');
  await press('Next');
  await press('Start training');
  await press('Start workout');
  const next = () => circles().find(el => !el.disabled && !el.textContent.includes("✓"));
  const workSet = el => el.closest('[data-testid^="workout-set-group-item-"]');
  for (let i = 0; i < 12; i++) {
    const current = await waitFor("Next circle", next);
    if (workSet(current)) break;
    current.click();
    await waitFor("Advance", () => next() !== current);
  }
  const first = await waitFor("First work set", () => next() && workSet(next()) && next());
  if (!first.title || first.textContent.includes('✓')) throw new Error('Invalid first set');
  const label = first.title;
  first.click();
  await waitFor('Completed set', () => circles().some(el => el.title === label && el.textContent.includes('✓')));
  await delay(1000);
  localStorage.setItem(marker, label);
  return 'Workout started';
}
