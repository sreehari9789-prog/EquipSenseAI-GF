import React from 'react';
import { MachineSvgProps, speedByStatus, statusGlowBg, statusStrokeColor } from './shared.js';

export const ScrewCompressorSvg: React.FC<MachineSvgProps> = ({
  status,
  className = 'w-full h-full',
  interactive = false,
  onHotspotClick,
}) => {
  const accent = statusStrokeColor(status);
  const glow = statusGlowBg(status);
  const dur = speedByStatus(status, 3.0);
  const needleAngle = status === 'critical' ? 58 : status === 'warning' ? 22 : -28;

  return (
    <svg viewBox="0 0 240 160" fill="none" className={className} role="img" aria-label={`Screw Air Compressor blueprint diagram (${status})`}>
      {/* Receiver / separator vessel */}
      <rect x="26" y="42" width="54" height="86" rx="18" fill={glow} stroke={accent} strokeWidth="2.2" />
      <line x1="26" y1="68" x2="80" y2="68" stroke="var(--line)" strokeWidth="1.5" />

      {/* Twin screw airend housing */}
      <rect x="96" y="54" width="84" height="58" rx="6" fill="var(--panel-elevated)" stroke={accent} strokeWidth="2.2" />
      {/* Helical screw rotors */}
      {[110, 126, 142, 158].map(x => (
        <path key={x} d={`M${x} 66 L${x + 10} 100`} stroke={accent} strokeWidth="2.4" strokeLinecap="round">
          <animate attributeName="stroke-opacity" values="0.4;1;0.4" dur={dur} repeatCount="indefinite" />
        </path>
      ))}

      {/* Cooling fins */}
      <rect x="184" y="46" width="32" height="74" rx="4" stroke="var(--text)" strokeOpacity="0.6" strokeWidth="1.8" />
      {[56, 66, 76, 86, 96, 106].map(y => (
        <line key={y} x1="188" y1={y} x2="212" y2={y} stroke={accent} strokeOpacity="0.7" strokeWidth="1.6" />
      ))}

      {/* Pressure gauge with animated needle */}
      <circle cx="53" cy="24" r="16" fill="var(--panel)" stroke={accent} strokeWidth="2" />
      <g transform="translate(53 24)">
        <line x1="0" y1="0" x2="0" y2="-11" stroke="var(--accent-amber)" strokeWidth="2.2" strokeLinecap="round" transform={`rotate(${needleAngle})`}>
          <animateTransform
            attributeName="transform"
            type="rotate"
            values={`${needleAngle - 4};${needleAngle + 5};${needleAngle - 4}`}
            dur={dur}
            repeatCount="indefinite"
          />
        </line>
        <circle cx="0" cy="0" r="2.5" fill="var(--text)" />
      </g>

      {/* Connecting discharge pipe */}
      <path d="M80 84h16M138 54V32h46v14" stroke="var(--text)" strokeOpacity="0.55" strokeWidth="2" />

      {interactive && onHotspotClick && (
        <g className="cursor-pointer">
          <g onClick={() => onHotspotClick('Air-Oil Separator Tank')}>
            <circle cx="53" cy="86" r="9" fill="var(--info)" fillOpacity="0.25" stroke="var(--info)" strokeWidth="1.5" />
            <circle cx="53" cy="86" r="3.5" fill="var(--info)" />
          </g>
          <g onClick={() => onHotspotClick('Twin-Screw Airend')}>
            <circle cx="138" cy="83" r="9" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.5" />
            <circle cx="138" cy="83" r="3.5" fill={accent} />
          </g>
          <g onClick={() => onHotspotClick('Oil Cooler & Thermostatic Valve')}>
            <circle cx="200" cy="83" r="9" fill="var(--accent-amber)" fillOpacity="0.25" stroke="var(--accent-amber)" strokeWidth="1.5" />
            <circle cx="200" cy="83" r="3.5" fill="var(--accent-amber)" />
          </g>
        </g>
      )}
    </svg>
  );
};
