import React from 'react';
import { MachineSvgProps, speedByStatus, statusGlowBg, statusStrokeColor } from './shared.js';

export const HydraulicPressSvg: React.FC<MachineSvgProps> = ({
  status,
  className = 'w-full h-full',
  interactive = false,
  onHotspotClick,
}) => {
  const accent = statusStrokeColor(status);
  const glow = statusGlowBg(status);
  const dur = speedByStatus(status, 3.2);

  return (
    <svg viewBox="0 0 240 160" fill="none" className={className} role="img" aria-label={`Hydraulic Press blueprint diagram (${status})`}>
      {/* Press C-frame */}
      <path d="M48 22h112v116h-26V116H74v22H48V22z" fill="var(--panel-elevated)" stroke={accent} strokeWidth="2.4" />
      {/* Hydraulic cylinder barrel */}
      <rect x="86" y="14" width="36" height="44" rx="4" fill={glow} stroke={accent} strokeWidth="2.2" />

      {/* Animated piston stroke */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0;0 18;0 0" dur={dur} repeatCount="indefinite" />
        <rect x="98" y="58" width="12" height="24" fill="var(--text)" fillOpacity="0.8" />
        <rect x="80" y="82" width="48" height="14" rx="2" fill="var(--accent-amber)" fillOpacity="0.25" stroke="var(--accent-amber)" strokeWidth="2" />
      </g>

      {/* Bolster bed */}
      <rect x="74" y="114" width="60" height="10" fill="var(--panel)" stroke="var(--text)" strokeOpacity="0.7" strokeWidth="1.8" />

      {/* Side reservoir tank & accumulator */}
      <rect x="174" y="72" width="42" height="64" rx="6" fill={glow} stroke={accent} strokeWidth="2" />
      <rect x="180" y="94" width="30" height="36" fill={accent} fillOpacity="0.22" />
      <path d="M160 88h14M122 32h72v40" stroke="var(--text)" strokeOpacity="0.5" strokeWidth="1.8" />

      {interactive && onHotspotClick && (
        <g className="cursor-pointer">
          <g onClick={() => onHotspotClick('Main Cylinder & Rod Seals')}>
            <circle cx="104" cy="48" r="9" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.5" />
            <circle cx="104" cy="48" r="3.5" fill={accent} />
          </g>
          <g onClick={() => onHotspotClick('Hydraulic Reservoir, Cooler & Return Filter')}>
            <circle cx="195" cy="102" r="9" fill="var(--accent-amber)" fillOpacity="0.25" stroke="var(--accent-amber)" strokeWidth="1.5" />
            <circle cx="195" cy="102" r="3.5" fill="var(--accent-amber)" />
          </g>
        </g>
      )}
    </svg>
  );
};
