import React from 'react';
import { MachineSvgProps, speedByStatus, statusGlowBg, statusStrokeColor } from './shared.js';

export const CncMillSvg: React.FC<MachineSvgProps> = ({
  status,
  className = 'w-full h-full',
  interactive = false,
  onHotspotClick,
}) => {
  const accent = statusStrokeColor(status);
  const glow = statusGlowBg(status);
  const dur = speedByStatus(status, 3.4);

  return (
    <svg viewBox="0 0 240 160" fill="none" className={className} role="img" aria-label={`CNC Milling Machine blueprint diagram (${status})`}>
      {/* Machine column and base */}
      <path d="M40 132h160v12H40z" fill="var(--panel-elevated)" stroke="var(--text)" strokeOpacity="0.6" strokeWidth="1.8" />
      <path d="M48 24h36v108H48z" fill={glow} stroke={accent} strokeWidth="2.2" />
      <path d="M84 26h78v28H84z" fill="var(--panel-elevated)" stroke={accent} strokeWidth="2" />

      {/* Moving Z-axis spindle head */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0;24 8;0 0" dur={dur} repeatCount="indefinite" />
        <rect x="112" y="42" width="32" height="36" rx="4" fill="var(--panel)" stroke={accent} strokeWidth="2.2" />
        <path d="M122 78h12l-3 18h-6z" fill="var(--accent-amber)" stroke="var(--accent-amber)" strokeWidth="1.5" />
        <line x1="128" y1="96" x2="128" y2="106" stroke="var(--accent-amber)" strokeWidth="2.4" />
      </g>

      {/* Worktable and glowing tool path */}
      <rect x="96" y="114" width="96" height="18" rx="3" fill="var(--panel-elevated)" stroke="var(--text)" strokeOpacity="0.7" strokeWidth="1.8" />
      <path
        d="M108 109 H176 M108 109 l8 -5 l8 5 l8 -5 l8 5"
        stroke={accent}
        strokeWidth="2"
        strokeDasharray="6 4"
        strokeLinecap="round"
      >
        <animate attributeName="stroke-dashoffset" from="20" to="0" dur={dur} repeatCount="indefinite" />
      </path>

      {interactive && onHotspotClick && (
        <g className="cursor-pointer">
          <g onClick={() => onHotspotClick('BT40 Spindle Cartridge & Bearings')}>
            <circle cx="128" cy="60" r="9" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.5" />
            <circle cx="128" cy="60" r="3.5" fill={accent} />
          </g>
          <g onClick={() => onHotspotClick('X/Y Worktable & Ballscrews')}>
            <circle cx="144" cy="123" r="9" fill="var(--info)" fillOpacity="0.25" stroke="var(--info)" strokeWidth="1.5" />
            <circle cx="144" cy="123" r="3.5" fill="var(--info)" />
          </g>
        </g>
      )}
    </svg>
  );
};
