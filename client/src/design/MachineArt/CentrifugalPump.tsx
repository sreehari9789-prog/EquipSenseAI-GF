import React from 'react';
import { MachineSvgProps, speedByStatus, statusGlowBg, statusStrokeColor } from './shared.js';

export const CentrifugalPumpSvg: React.FC<MachineSvgProps> = ({
  status,
  className = 'w-full h-full',
  interactive = false,
  onHotspotClick,
}) => {
  const accent = statusStrokeColor(status);
  const glow = statusGlowBg(status);
  const spinDur = speedByStatus(status, 3.2);

  return (
    <svg viewBox="0 0 240 160" fill="none" className={className} role="img" aria-label={`Centrifugal Pump blueprint diagram (${status})`}>
      <defs>
        <radialGradient id="pumpGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Blueprint frame & suction/discharge pipes */}
      <circle cx="115" cy="84" r="56" fill="url(#pumpGlow)" />
      <path d="M16 96h46M16 72h46" stroke="var(--text)" strokeOpacity="0.5" strokeWidth="2" />
      <path d="M115 16v24M140 16v26" stroke="var(--text)" strokeOpacity="0.5" strokeWidth="2" />

      {/* Animated flow arrows */}
      <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M24 84h28M46 79l6 5-6 5">
          <animateTransform attributeName="transform" type="translate" values="-4 0;6 0;-4 0" dur={spinDur} repeatCount="indefinite" />
        </path>
        <path d="M128 36V10M123 16l5-6 5 6">
          <animateTransform attributeName="transform" type="translate" values="0 4;0 -5;0 4" dur={spinDur} repeatCount="indefinite" />
        </path>
      </g>

      {/* Volute casing & pedestal */}
      <circle cx="115" cy="84" r="44" fill={glow} stroke={accent} strokeWidth="2.5" />
      <circle cx="115" cy="84" r="35" stroke="var(--line)" strokeWidth="1.5" strokeDasharray="4 4" />
      <path d="M158 76h52v16h-52z" stroke="var(--text)" strokeOpacity="0.65" strokeWidth="1.8" fill="var(--panel-elevated)" />
      <path d="M90 128h50v14H90z" stroke="var(--text)" strokeOpacity="0.6" strokeWidth="1.8" />

      {/* Rotating impeller */}
      <g transform="translate(115 84)">
        <g>
          <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur={spinDur} repeatCount="indefinite" />
          {[0, 60, 120, 180, 240, 300].map(deg => (
            <path
              key={deg}
              d="M0 0 Q14 -8 28 -2"
              transform={`rotate(${deg})`}
              stroke={accent}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          ))}
          <circle cx="0" cy="0" r="8" fill="var(--panel)" stroke={accent} strokeWidth="2.4" />
        </g>
      </g>

      {interactive && onHotspotClick && (
        <g className="cursor-pointer">
          <g onClick={() => onHotspotClick('Impeller & Volute')}>
            <circle cx="115" cy="84" r="10" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.5" />
            <circle cx="115" cy="84" r="3.5" fill={accent} />
          </g>
          <g onClick={() => onHotspotClick('Mechanical Seal & Inboard Bearing')}>
            <circle cx="174" cy="84" r="9" fill="var(--accent-amber)" fillOpacity="0.25" stroke="var(--accent-amber)" strokeWidth="1.5" />
            <circle cx="174" cy="84" r="3.5" fill="var(--accent-amber)" />
          </g>
          <g onClick={() => onHotspotClick('Suction Strainer & Inlet')}>
            <circle cx="48" cy="84" r="9" fill="var(--info)" fillOpacity="0.25" stroke="var(--info)" strokeWidth="1.5" />
            <circle cx="48" cy="84" r="3.5" fill="var(--info)" />
          </g>
        </g>
      )}
    </svg>
  );
};
