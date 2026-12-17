import React from 'react';
import { MachineSvgProps, speedByStatus, statusGlowBg, statusStrokeColor } from './shared.js';

export const IndustrialBoilerSvg: React.FC<MachineSvgProps> = ({
  status,
  className = 'w-full h-full',
  interactive = false,
  onHotspotClick,
}) => {
  const accent = statusStrokeColor(status);
  const glow = statusGlowBg(status);
  const dur = speedByStatus(status, 2.8);

  return (
    <svg viewBox="0 0 240 160" fill="none" className={className} role="img" aria-label={`Industrial Boiler and Turbine blueprint diagram (${status})`}>
      {/* Temperature glow core */}
      <ellipse cx="105" cy="94" rx="52" ry="30" fill={glow}>
        <animate attributeName="opacity" values="0.5;0.95;0.5" dur={dur} repeatCount="indefinite" />
      </ellipse>

      {/* Horizontal pressure vessel */}
      <rect x="34" y="54" width="136" height="72" rx="28" fill="var(--panel-elevated)" stroke={accent} strokeWidth="2.4" />
      {/* Burner flame sight */}
      <circle cx="64" cy="90" r="14" fill="var(--panel)" stroke="var(--accent-amber)" strokeWidth="2" />
      <path d="M64 81c4 5 5 10 0 14-5-4-4-9 0-14z" fill="var(--accent-amber)">
        <animate attributeName="opacity" values="0.6;1;0.6" dur="0.9s" repeatCount="indefinite" />
      </path>

      {/* Sight glass gauge */}
      <rect x="138" y="70" width="12" height="38" rx="3" fill="var(--panel)" stroke="var(--info)" strokeWidth="1.8" />
      <rect x="140" y="88" width="8" height="18" fill="var(--info)" fillOpacity="0.6" />

      {/* Steam stack & animated steam particles */}
      <path d="M98 54V32h18v22" stroke="var(--text)" strokeOpacity="0.7" strokeWidth="2" />
      {[0, 1, 2].map(i => (
        <circle key={i} cx={103 + i * 5} cy="24" r="4" fill={accent} fillOpacity="0.6">
          <animate attributeName="cy" values="26;8;26" dur={dur} begin={`${i * 0.4}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.8;0.1;0.8" dur={dur} begin={`${i * 0.4}s`} repeatCount="indefinite" />
        </circle>
      ))}

      {/* Coupled turbine rotor */}
      <path d="M170 78h16v24h-16" stroke={accent} strokeWidth="2" />
      <polygon points="186,68 214,60 214,120 186,112" fill={glow} stroke={accent} strokeWidth="2.2" />

      {interactive && onHotspotClick && (
        <g className="cursor-pointer">
          <g onClick={() => onHotspotClick('Safety Relief Valve & Steam Dome')}>
            <circle cx="107" cy="40" r="9" fill="var(--accent-amber)" fillOpacity="0.25" stroke="var(--accent-amber)" strokeWidth="1.5" />
            <circle cx="107" cy="40" r="3.5" fill="var(--accent-amber)" />
          </g>
          <g onClick={() => onHotspotClick('Sight Glass & Low-Water Cutoff')}>
            <circle cx="144" cy="88" r="9" fill="var(--info)" fillOpacity="0.25" stroke="var(--info)" strokeWidth="1.5" />
            <circle cx="144" cy="88" r="3.5" fill="var(--info)" />
          </g>
        </g>
      )}
    </svg>
  );
};
