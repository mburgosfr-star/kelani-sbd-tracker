import React, { useRef, useState } from 'react';
import dashboard from './assets/welcome/dashboard.png';
import workout from './assets/welcome/workout.png';
import stats from './assets/welcome/stats.png';
import strength from './assets/welcome/0.jpg';
import equipment from './assets/welcome/1.jpg';
import progress from './assets/welcome/2.jpg';
import './WelcomeCarousel.css';

const slides = [
  [strength, dashboard, 'welcomeStrength'],
  [equipment, workout, 'welcomeWorkout'],
  [progress, stats, 'welcomeProgress'],
];

export default function WelcomeCarousel({ t, account, backup, onStart }) {
  const [index, select] = useState(0);
  const start = useRef(null);
  const move = delta => select(i => Math.max(0, Math.min(slides.length - 1, i + delta)));
  return <main className="welcome" onKeyDown={event => {
    if (event.key === 'ArrowRight') move(1);
    if (event.key === 'ArrowLeft') move(-1);
  }}>
    <div className="welcome-story" onPointerDown={e => {
      if (!e.isPrimary || e.button !== 0) return;
      start.current = [e.clientX, e.clientY];
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }} onPointerCancel={() => { start.current = null; }} onPointerUp={e => {
      if (!start.current || !e.isPrimary) return;
      const [x,y] = start.current;
      start.current = null;
      const dx = e.clientX - x;
      if (Math.abs(dx) > Math.max(38, Math.abs(e.clientY - y))) move(dx < 0 ? 1 : -1);
    }}>
      <div className="welcome-hero" aria-hidden="true">
        {slides.map(([photo, screen, key], i) => <div key={key} className="welcome-frame" data-current={index === i}>
          <img className="welcome-photo" alt="" src={photo} />
          <img className="welcome-screen" alt="" src={screen} />
        </div>)}
        <img className="welcome-logo" alt="" src="/kelani-wordmark.png" />
      </div>
      <div className="welcome-copy" aria-live="polite" aria-atomic="true">
        <h1>{t[slides[index][2]]}</h1>
        <p>{t[slides[index][2] + 'Body']}</p>
      </div>
    </div>
    <div className="welcome-dots">
      {slides.map(([, , key], i) => <button key={key} type="button" data-kelani-button-size="contextual"
        aria-label={t[key]} aria-pressed={i === index} onClick={() => select(i)} />)}
    </div>
    <p className="welcome-offline">{t.welcomeOffline}</p>
    <div className="welcome-actions">
      {account}
      <button type="button" className="welcome-start" onClick={onStart}>{t.welcomeStart}</button>
    </div>
    {backup}
  </main>;
}
