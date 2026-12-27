import React, { useId } from 'react';

/** Gold coin drawn in SVG (no image file needed): rim, face, star and a soft shine. */
export const CoinIcon: React.FC<{ className?: string }> = ({ className }) => {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--ui-arcade-g1)' }} />
          <stop offset="0.5" style={{ stopColor: 'var(--ui-arcade-g2)' }} />
          <stop offset="1" style={{ stopColor: 'var(--ui-arcade-g4)' }} />
        </linearGradient>
        <linearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--ui-arcade-g2)' }} />
          <stop offset="1" style={{ stopColor: 'var(--ui-arcade-g3)' }} />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="15" fill={`url(#${id}-rim)`} />
      <circle cx="16" cy="16" r="11.5" fill={`url(#${id}-face)`} stroke="var(--ui-arcade-g4)" strokeWidth="1" />
      <path d="M16 9.5l2 4.2 4.6.6-3.4 3.1.9 4.6-4.1-2.3-4.1 2.3.9-4.6-3.4-3.1 4.6-.6z" fill="var(--ui-arcade-g1)" stroke="var(--ui-arcade-g4)" strokeWidth="0.6" strokeLinejoin="round" />
      <path d="M7.5 12.5a9.5 9.5 0 0 1 6-5.6" fill="none" stroke="white" strokeOpacity="0.7" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
};
