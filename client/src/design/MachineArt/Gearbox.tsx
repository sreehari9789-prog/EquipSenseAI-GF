import React from 'react';
import { MachineSvgProps, speedByStatus, statusGlowBg, statusStrokeColor } from './shared.js';

export const GearboxSvg: React.FC<MachineSvgProps> = ({
  status,
  className = 'w-full h-full',
  interactive = false,
  onHotspotClick,
}) => {
  const accent = statusStrokeColor(status);
  const glow = statusGlowBg(status);
  const dur = speedByStatus(status, 4.0);

  return (
    <svg viewBox="0 0 240 160" fill="none" className={className} role="img" aria-label={`Helical Gearbox blueprint diagram (${status})`}>
      {/* Gearbox casing */}
      <rect x="38" y="28" width="164" height="106" rx="14" fill={glow} stroke={accent} strokeWidth="2.4" />
      <path d="M16 74h22v16H16zM202 74h22v16h-22z" fill="var(--panel-elevated)" stroke="var(--text)" strokeOpacity="0.65" strokeWidth="1.8" />

      {/* Large driven bull gear */}
      <g transform="translate(142 82)">
        <g>
          <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur={dur} repeatCount="indefinite" />
          <circle cx="0" cy="0" r="34" stroke={accent} strokeWidth="2.4" strokeDasharray="7 5" fill="var(--panel)" fillOpacity="0.65" />
          <circle cx="0" cy="0" r="22" stroke="var(--line)" strokeWidth="1.6" />
          {[0, 90, 180, 270].map(d => (
            <line key={d} x1="0" y1="0" x2="22" y2="0" transform={`rotate(${d})`} stroke={accent} strokeWidth="2" />
          ))}
        </g>
        <circle cx="0" cy="0" r="6" fill={accent} />
      </g>

      {/* Meshing high-speed pinion gear (counter-rotating) */}
      <g transform="translate(84 82)">
        <g>
          <animateTransform attributeName="transform" type="rotate" from="360" to="0" dur={speedByStatus(status, 2.2)} repeatCount="indefinite" />
          <circle cx="0" cy="0" r="22" stroke="var(--accent-amber)" strokeWidth="2.4" strokeDasharray="6 4" fill="var(--panel)" fillOpacity="0.7" />
          {[0, 120, 240].map(d => (
            <line key={d} x1="0" y1="0" x2="15" y2="0" transform={`rotate(${d})`} stroke="var(--accent-amber)" strokeWidth="2" />
          ))}
        </g>
        <circle cx="0" cy="0" r="5" fill="var(--accent-amber)" />
      </g>

      {interactive && onHotspotClick && (
        <g className="cursor-pointer">
          <g onClick={() => onHotspotClick('Input Pinion Tapered Bearings')}>
            <circle cx="84" cy="82" r="9" fill="var(--accent-amber)" fillOpacity="0.25" stroke="var(--accent-amber)" strokeWidth="1.5" />
            <circle cx="84" cy="82" r="3.5" fill="var(--accent-amber)" />
          </g>
          <g onClick={() => onHotspotClick('Helical Bull Gear & Oil Sump')}>
            <circle cx="142" cy="82" r="9" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.5" />
            <circle cx="142" cy="82" r="3.5" fill={accent} />
          </g>
        </g>
      )}
    </svg>
  );
};
