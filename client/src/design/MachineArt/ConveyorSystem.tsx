import React from 'react';
import { MachineSvgProps, speedByStatus, statusGlowBg, statusStrokeColor } from './shared.js';

export const ConveyorSystemSvg: React.FC<MachineSvgProps> = ({
  status,
  className = 'w-full h-full',
  interactive = false,
  onHotspotClick,
}) => {
  const accent = statusStrokeColor(status);
  const glow = statusGlowBg(status);
  const dur = speedByStatus(status, 3.0);

  return (
    <svg viewBox="0 0 240 160" fill="none" className={className} role="img" aria-label={`Conveyor System blueprint diagram (${status})`}>
      {/* Support legs */}
      <path d="M44 106v32M196 106v32M36 138h16M188 138h16" stroke="var(--text)" strokeOpacity="0.6" strokeWidth="2.2" />

      {/* Moving boxes on belt */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="-28 0;48 0;-28 0" dur={dur} repeatCount="indefinite" />
        <rect x="64" y="54" width="28" height="22" rx="3" fill={glow} stroke="var(--accent-amber)" strokeWidth="2" />
        <rect x="116" y="50" width="32" height="26" rx="3" fill={glow} stroke={accent} strokeWidth="2" />
      </g>

      {/* Belt loop */}
      <rect x="26" y="76" width="188" height="30" rx="15" fill="var(--panel-elevated)" stroke={accent} strokeWidth="2.4" />
      <line x1="42" y1="76" x2="198" y2="76" stroke="var(--accent-amber)" strokeWidth="1.5" strokeDasharray="8 6">
        <animate attributeName="stroke-dashoffset" from="28" to="0" dur={dur} repeatCount="indefinite" />
      </line>

      {/* Rotating rollers */}
      {[42, 81, 120, 159, 198].map(cx => (
        <g key={cx} transform={`translate(${cx} 91)`}>
          <circle cx="0" cy="0" r="10" fill="var(--panel)" stroke={accent} strokeWidth="2" />
          <line x1="-6" y1="0" x2="6" y2="0" stroke="var(--text)" strokeWidth="1.5">
            <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur={dur} repeatCount="indefinite" />
          </line>
        </g>
      ))}

      {interactive && onHotspotClick && (
        <g className="cursor-pointer">
          <g onClick={() => onHotspotClick('Head Pulley & Pillow Block Bearing')}>
            <circle cx="198" cy="91" r="9" fill="var(--accent-amber)" fillOpacity="0.25" stroke="var(--accent-amber)" strokeWidth="1.5" />
            <circle cx="198" cy="91" r="3.5" fill="var(--accent-amber)" />
          </g>
          <g onClick={() => onHotspotClick('Carry Idler Rollers & Belt Tracking')}>
            <circle cx="120" cy="91" r="9" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.5" />
            <circle cx="120" cy="91" r="3.5" fill={accent} />
          </g>
        </g>
      )}
    </svg>
  );
};
