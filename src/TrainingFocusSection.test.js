import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { TrainingFocusSection } from './App';
import { normalizeWorkoutSetup } from './workoutSetup';
import { translations } from './translations';

function Settings({ t }) {
  const [focus, setFocus] = React.useState('standard');
  const [setup, setSetup] = React.useState(() => normalizeWorkoutSetup({}));
  const update = patch => setSetup(old => normalizeWorkoutSetup({ ...old, ...patch }));
  return <TrainingFocusSection {...setup} t={t} athleteLevel="intermediate" activeProgram="off"
    trainingFocus={focus} onChange={setFocus}
    onProgression={progression => update({ progression })}
    onWeeklyTrainingDays={weeklyTrainingDays => update({ weeklyTrainingDays })}
    onChangeApproach={trainingApproach => update({ trainingApproach })} />;
}

test.each(['nl', 'ca', 'en'])('route choices survive closing and reopening (%s)', language => {
  const t = translations[language];
  render(<Settings t={t} />);
  const button = name => screen.getByRole('button', { name });
  const click = name => fireEvent.click(button(name));
  const select = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
  click(t.trainingFocus);
  click(t.trainingFocusPractical);
  click(t.priorityBench);
  select(t.trainingApproach, 'powerbuilding');
  select(t.onboardingPlannedDays, '2');
  click(t.close);
  expect(screen.queryByRole('dialog')).toBeNull();
  click(t.trainingFocus);
  expect(button(t.trainingFocusPractical)).toHaveAttribute('aria-pressed', 'true');
  expect(button(t.priorityBench)).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByLabelText(t.trainingApproach)).toHaveValue('powerbuilding');
  click(t.progressiveSbd);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  click(t.trainingFocus);
  expect(button(t.progressiveSbd)).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByLabelText(t.trainingApproach)).toBeNull();
  expect(screen.getByLabelText(t.onboardingPlannedDays)).toHaveValue('2');
  click(t.trainingFocusBalanced);
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
  click(t.trainingFocus);
  expect(button(t.trainingFocusBalanced)).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByLabelText(t.trainingApproach)).toHaveValue('powerbuilding');
  expect(screen.getByLabelText(t.onboardingPlannedDays)).toHaveValue('2');
});
