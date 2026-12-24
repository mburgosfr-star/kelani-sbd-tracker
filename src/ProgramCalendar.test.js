import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { AllWorkouts } from './App';
import { translations } from './translations';

const timeline = [
  { cycle: 1, idx: null, workout: { number: 31, type: 'rest', completed: true, completedDate: '31-12-2026' } },
  { cycle: 2, idx: 0, dateKey: '2027-01-02', workout: { number: 1, type: 'training', completed: true, completedAt: '2027-01-01T12:00:00', lift: 'Squat', sets: [] } },
  { cycle: 2, idx: 1, dateKey: '2027-01-01', workout: { number: 2, type: 'rest' } },
  { cycle: 3, idx: null, projected: true, dateKey: '2027-02-01', workout: { number: 1, type: 'rest' } },
];
function setup(language = 'en', openMonth = true) {
  const t = translations[language];
  const onSelect = vi.fn();
  render(<AllWorkouts timeline={timeline} workouts={timeline.slice(1,3).map(e => e.workout)}
    trainingModel="smart" currentIndex={1} currentCycle={2} scheduleToday="2027-01-01"
    t={t} language={language} onSelect={onSelect} />);
  if (openMonth) fireEvent.click(screen.getByRole('button', { name: t.programCalendar }));
  return onSelect;
}
const click = name => fireEvent.click(screen.getByRole('button', { name }));
test('uses actual dates and offers a choice for multiple entries', () => {
  const select = setup();
  click(/January 1, 2027, Completed, Rest day/);
  expect(select).not.toHaveBeenCalled();
  click(/C2W1 ·/);
  expect(select).toHaveBeenCalledWith(0, timeline[1]);
});
test.each([['Previous month',/December 31, 2026/,0],['Next month',/February 1, 2027/,3]])('opens the same timeline entry via %s', (button,day,i) => {
  const select = setup();
  click(button); click(day);
  expect(select).toHaveBeenCalledWith(null, timeline[i]);
});
test.each(['en','nl','ca'])('dismissal preserves the program in %s', language => {
  const select = setup(language), t = translations[language];
  click(t.close);
  click(t.programCalendar);
  fireEvent.keyDown(window,{key:'Escape'});
  click(t.programCalendar);
  fireEvent(window,new Event('kelani-data-back',{cancelable:true}));
  expect(screen.queryByRole('button',{name:t.close})).toBeNull();
  expect(select).not.toHaveBeenCalled();
});

test('week strip opens an older workout directly across the year boundary', () => {
  const select = setup('en', false);
  click(/December 31, 2026/);
  expect(select).toHaveBeenCalledWith(null, timeline[0]);
});
test('week strip opens a choice for a shared day', () => {
  const select = setup('en', false);
  click(/January 1, 2027, Completed, Rest day/);
  expect(select).not.toHaveBeenCalled();
  click(/C2W2 ·/);
  expect(select).toHaveBeenCalledWith(1, timeline[2]);
});
