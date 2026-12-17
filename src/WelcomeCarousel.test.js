import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import WelcomeCarousel from './WelcomeCarousel';
import { translations } from './translations';

test.each(['en','nl','ca'])('welcome navigation and account choice in %s', language => {
  const t = translations[language];
  const start = vi.fn();
  const signIn = vi.fn();
  render(<WelcomeCarousel t={t} onStart={start} account={<button onClick={signIn}>{t.profileSyncSignIn}</button>} />);
  const heading = screen.getByRole('heading');
  expect(heading).toHaveTextContent(t.welcomeStrength);
  fireEvent.keyDown(heading, {key:'ArrowRight'});
  expect(heading).toHaveTextContent(t.welcomeWorkout);
  fireEvent.click(screen.getByRole('button',{name:t.welcomeProgress}));
  expect(heading).toHaveTextContent(t.welcomeProgress);
  for (const [type,x] of [['pointerdown',30],['pointerup',170]]) {
    const event = new MouseEvent(type,{bubbles:true,clientX:x,clientY:45});
    Object.defineProperty(event,'isPrimary',{value:true});
    fireEvent(heading,event);
  }
  expect(heading).toHaveTextContent(t.welcomeWorkout);
  fireEvent.click(screen.getByText(t.profileSyncSignIn));
  expect(signIn).toHaveBeenCalledOnce();
  expect(start).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText(t.welcomeStart));
  expect(start).toHaveBeenCalledOnce();
});
