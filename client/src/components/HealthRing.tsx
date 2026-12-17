import React from 'react';

interface HealthRingProps {
  score: number;
  size?: number;
  label?: string;
}

export const HealthRing: React.FC<HealthRingProps> = ({ score, size = 128, label = 'Fleet Health' }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const r = 46;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - clamped / 100);
  const strokeColor =
    clamped >= 80 ? 'var(--accent-teal)' : clamped >= 55 ? 'var(--accent-amber)' : 'var(--danger)';

  return (
    <div className="inline-flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90" role="img" aria-label={`${label}: ${clamped} out of 100`}>
          <circle cx="56" cy="56" r={r} fill="none" stroke="var(--line)" strokeWidth="9" />
          <circle
            cx="56"
            cy="56"
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 0.7s ease-out' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-2xl font-bold" style={{ color: 'var(--text)' }}>
            {clamped}
          </span>
          <span className="font-mono text-[11px] uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            / 100
          </span>
        </div>
      </div>
      <span className="text-[15px] font-medium" style={{ color: 'var(--muted)' }}>
        {label}
      </span>
    </div>
  );
};
