import React from 'react';
import { MachineSvgProps, speedByStatus, statusGlowBg, statusStrokeColor } from './shared.js';

export const InductionMotorSvg: React.FC<MachineSvgProps> = ({
  status,
  className = 'w-full h-full',
  interactive = false,
  onHotspotClick,
}) => {
  const accent = statusStrokeColor(status);
  const glow = statusGlowBg(status);
  const dur = speedByStatus(status, 2.6);
  const vibrate = status !== 'healthy';

  return (
    <svg viewBox="0 0 240 160" fill="none" className={className} role="img" aria-label={`Induction Motor blueprint diagram (${status})`}>
      <g>
        {vibrate && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values={status === 'critical' ? '-2 0;2 1;-2 -1;0 0' : '-1 0;1 0;0 0'}
            dur="0.28s"
            repeatCount="indefinite"
          />
        )}

        {/* Stator housing with cooling fins */}
        <rect x="48" y="38" width="124" height="84" rx="8" fill={glow} stroke={accent} strokeWidth="2.4" />
        {[52, 64, 76, 88, 100, 112].map(y => (
          <line key={y} x1="58" y1={y} x2="162" y2={y} stroke="var(--text)" strokeOpacity="0.35" strokeWidth="1.6" />
        ))}

        {/* Terminal box */}
        <rect x="92" y="20" width="36" height="18" rx="3" fill="var(--panel-elevated)" stroke={accent} strokeWidth="1.8" />
        <path d="M104 29h12" stroke="var(--accent-amber)" strokeWidth="2" strokeLinecap="round" />

        {/* Spinning rotor & drive shaft */}
        <rect x="172" y="72" width="44" height="16" rx="2" fill="var(--panel-elevated)" stroke="var(--text)" strokeOpacity="0.7" strokeWidth="1.8" />
        <g transform="translate(36 80)">
          <circle cx="0" cy="0" r="24" stroke={accent} strokeWidth="2" fill="var(--panel)" />
          <g>
            <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur={dur} repeatCount="indefinite" />
            {[0, 45, 90, 135].map(d => (
              <line key={d} x1="-18" y1="0" x2="18" y2="0" transform={`rotate(${d})`} stroke={accent} strokeWidth="2" />
            ))}
          </g>
          <circle cx="0" cy="0" r="5" fill={accent} />
        </g>

        {/* Mounting feet */}
        <path d="M62 122v14h24v-14M136 122v14h24v-14" stroke="var(--text)" strokeOpacity="0.65" strokeWidth="2" />
      </g>

      {/* Vibration shimmer arcs when unhealthy */}
      {vibrate && (
        <g stroke={accent} strokeWidth="1.8" strokeLinecap="round" opacity="0.8">
          <path d="M188 54c6 6 6 16 0 22">
            <animate attributeName="opacity" values="0.2;1;0.2" dur="0.7s" repeatCount="indefinite" />
          </path>
          <path d="M196 48c9 10 9 24 0 34">
            <animate attributeName="opacity" values="0.9;0.2;0.9" dur="0.7s" repeatCount="indefinite" />
          </path>
        </g>
      )}

      {interactive && onHotspotClick && (
        <g className="cursor-pointer">
          <g onClick={() => onHotspotClick('Stator Windings & Cooling Fins')}>
            <circle cx="110" cy="80" r="9" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.5" />
            <circle cx="110" cy="80" r="3.5" fill={accent} />
          </g>
          <g onClick={() => onHotspotClick('Drive-End (DE) Bearing & Shaft')}>
            <circle cx="172" cy="80" r="9" fill="var(--accent-amber)" fillOpacity="0.25" stroke="var(--accent-amber)" strokeWidth="1.5" />
            <circle cx="172" cy="80" r="3.5" fill="var(--accent-amber)" />
          </g>
        </g>
      )}
    </svg>
  );
};
