import React from 'react';

// Only the visible record artwork is exported, never the surrounding workout.
export function RepCelebration({ artwork, lift, result, previous, gain }) {
  const id = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return <svg ref={artwork} width="360" height="254" viewBox="0 0 360 254"
    style={{ display: 'block', width: '100%', height: 'auto' }} role="img"
    aria-label={[lift, result, previous, gain].join(' · ')}
    fontFamily="sans-serif" fontWeight="700" textAnchor="middle" fill="#fff6ea">
    <defs>
      <radialGradient id={id} cx="50%" cy="0%" r="74%">
        <stop stopColor="#58401b" /><stop offset="1" stopColor="#211c19" />
      </radialGradient>
    </defs>
    <rect x=".5" y=".5" width="359" height="253" rx="20" fill={`url(#${id})`} stroke="#796035" />
    <g className="rep-trophy" fill="#ffda73">
      <circle cx="180" cy="56" r="34" fill="none" stroke="#ffda73" />
      <path transform="translate(162 38) scale(1.125)" fill="none" stroke="#ffda73" strokeWidth="2.3"
        strokeLinecap="round" strokeLinejoin="round" d="M8 4h16v7a8 8 0 0 1-16 0zM8 6H3q0 10 7 10M24 6h5q0 10-7 10M16 19v7m-6 2h12" />
      <circle cx="108" cy="46" r="2.5" fill="#ff9356"/><circle cx="235" cy="34" r="2.5"/>
      <circle cx="128" cy="81" r="2.5"/><circle cx="270" cy="66" r="2.5" fill="#ff9356"/>
      <circle cx="88" cy="73" r="2.5" fill="#76d9b2"/><circle cx="245" cy="83" r="2.5" fill="#76d9b2"/>
      <circle cx="132" cy="27" r="2.5" fill="#fff3cc"/>
    </g>
    <text x="180" y="119" fontSize="19" fill="#ffda73">{lift}</text>
    <text x="180" y="160" fontSize={Math.min(34, 510 / result.length)}>{result}</text>
    <path d="M16 183H344" stroke="#ffffff" strokeOpacity=".14"/>
    <text x="121" y="219" fontSize={Math.min(16, 334 / previous.length)} fill="#e2d6ca">{previous}</text>
    <rect x="235" y="197" width="109" height="33" rx="16.5" fill="#15362a"/>
    <text x="289.5" y="219" fontSize={Math.min(16, 154 / gain.length)} fill="#80e5b7">{gain}</text>
  </svg>;
}

export async function exportCelebration(svg) {
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 762;
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}
