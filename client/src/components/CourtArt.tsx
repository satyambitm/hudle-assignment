import type { ReactNode } from 'react';
import type { Sport } from '../types';

/** Top-down court markings in the app's own colours. Every drawing uses a 320×180 box. */
const COURTS: Record<Sport, { outline: string; lines: ReactNode }> = {
  Badminton: {
    outline: 'M50 35h220v110H50z',
    lines: (
      <path d="M50 44h220M50 136h220M62 35v110M258 35v110M128 35v110M192 35v110M62 90h66M192 90h66M160 28v124" />
    ),
  },
  Basketball: {
    outline: 'M40 25h240v130H40z',
    lines: (
      <>
        <path d="M160 25v130M40 68h50v44H40M280 68h-50v44h50M40 36h22a54 54 0 0 1 0 108H40M280 36h-22a54 54 0 0 0 0 108h22" />
        <circle cx="160" cy="90" r="20" />
        <path d="M90 74a16 16 0 0 1 0 32M230 74a16 16 0 0 0 0 32" />
      </>
    ),
  },
  Cricket: {
    outline: 'M22 90a138 74 0 0 1 276 0a138 74 0 0 1 -276 0z',
    lines: (
      <>
        <rect x="104" y="76" width="112" height="28" fill="var(--accent-hover)" stroke="none" />
        <path d="M118 72v36M202 72v36M108 82v16M212 82v16" />
      </>
    ),
  },
  Football: {
    outline: 'M35 22h250v136H35z',
    lines: (
      <>
        <path d="M160 22v136M35 52h38v76H35M285 52h-38v76h38M35 72h15v36H35M285 72h-15v36h15" />
        <circle cx="160" cy="90" r="25" />
        <circle cx="160" cy="90" r="2" fill="#fff" />
        <path d="M73 76a18 18 0 0 1 0 28M247 76a18 18 0 0 0 0 28" />
      </>
    ),
  },
  Pickleball: {
    outline: 'M50 35h220v110H50z',
    lines: <path d="M126 35v110M194 35v110M50 90h76M194 90h76M160 28v124" />,
  },
  'Table Tennis': {
    outline: 'M60 32h200v116H60z',
    lines: <path d="M60 90h200M160 22v136" />,
  },
  Tennis: {
    outline: 'M40 32h240v116H40z',
    lines: (
      <path d="M40 47h240M40 133h240M98 47v86M222 47v86M98 90h124M160 24v132M40 90h6M280 90h-6" />
    ),
  },
};

export function CourtArt({ sport }: { sport: Sport }) {
  const { outline, lines } = COURTS[sport];
  return (
    <svg className="court-art" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x="-400" y="-400" width="1120" height="980" fill="var(--ink)" />
      <g fill="none" stroke="#fff" strokeWidth="2" strokeOpacity="0.9">
        <path d={outline} fill="var(--accent)" />
        {lines}
      </g>
    </svg>
  );
}
