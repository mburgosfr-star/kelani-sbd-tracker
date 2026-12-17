// @vitest-environment jsdom
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { readProfile } from './workoutPersistence';

test('a device nickname survives reopening without entering the training profile', async () => {
  localStorage.clear();
  const view = render(<App />);
  const click = name => fireEvent.click(screen.getByRole('button', { name }));
  const change = (field, value) => fireEvent.change(field, { target: { value } });
  const welcome = await screen.findByText('Get started', {}, {timeout: 5000});
  const input = view.container.querySelector('input[type=file]');
  const picker = vi.spyOn(input, 'click').mockImplementation(() => {});
  click('Import backup');
  expect(picker).toHaveBeenCalledOnce();
  fireEvent.click(welcome);
  change(screen.getByLabelText(/First name or nickname/), 'SampleNickname');
  click('Next');
  change(screen.getByLabelText('Body weight'), '80');
  for (const [lift, weight] of [['Squat','125'], ['Bench','90'], ['Deadlift','165']]) {
    change(screen.getByRole('spinbutton',{name:lift+' Weight'}),weight);
  }
  click('Next');
  click('Next');
  click('Start training');
  await screen.findByText('Your program is ready');
  await screen.findByText('Hello, SampleNickname!');
  await waitFor(() => expect(readProfile(localStorage)?.inProgress).toBeTruthy());
  expect(JSON.stringify(readProfile(localStorage))).not.toContain('SampleNickname');
  view.unmount();
  render(<App />);
  await screen.findByText('Hello, SampleNickname!', {}, {timeout: 5000});
}, 16000);
