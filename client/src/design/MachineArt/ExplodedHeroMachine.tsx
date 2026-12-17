import React from 'react';

interface ExplodedHeroMachineProps {
  onSelectHotspot: (topic: string) => void;
}

export const ExplodedHeroMachine: React.FC<ExplodedHeroMachineProps> = ({ onSelectHotspot }) => {
  const hotspots = [
    { x: 96, y: 84, labelY: 146, label: 'Impeller & Cavitation', color: 'var(--accent-teal)', query: 'Why is centrifugal pump P-101 vibrating above 4.5 mm/s?' },
    { x: 185, y: 92, labelY: 168, label: 'Mechanical Seal', color: 'var(--accent-amber)', query: 'How do I inspect the mechanical seal and flush on Pump P-101?' },
    { x: 266, y: 92, labelY: 146, label: 'DE Bearing Assembly', color: 'var(--danger)', query: 'What are the bearing temperature and vibration shutdown thresholds?' },
    { x: 356, y: 92, labelY: 168, label: 'Drive Motor & LOTO', color: 'var(--info)', query: 'What are the six steps of Lockout Tagout LOTO zero-energy verification?' },
  ];

  return (
    <div className="relative w-full">
      <svg viewBox="0 0 440 190" fill="none" className="w-full h-auto" role="img" aria-label="Exploded blueprint pump-motor assembly with interactive diagnostic hotspots">
        {/* Blueprint axis centerline */}
        <line x1="20" y1="92" x2="420" y2="92" stroke="var(--accent-teal)" strokeOpacity="0.35" strokeDasharray="6 4" strokeWidth="1.2" />

        {/* Layer 1: Suction flange & impeller (exploded left) */}
        <ellipse cx="64" cy="92" rx="18" ry="38" stroke="var(--accent-teal)" strokeWidth="1.8" fill="rgba(31,209,181,0.08)" />
        <circle cx="96" cy="92" r="28" stroke="var(--accent-teal)" strokeWidth="2.2" fill="var(--panel)" />
        <g transform="translate(96 92)">
          <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="5s" repeatCount="indefinite" />
          {[0, 60, 120, 180, 240, 300].map(a => (
            <path key={a} d="M0 0 Q10 -6 20 -1" transform={`rotate(${a})`} stroke="var(--accent-teal)" strokeWidth="2" />
          ))}
        </g>

        {/* Exploded guide rails */}
        <line x1="124" y1="68" x2="174" y2="68" stroke="var(--line)" strokeDasharray="3 3" />
        <line x1="124" y1="116" x2="174" y2="116" stroke="var(--line)" strokeDasharray="3 3" />

        {/* Layer 2: Mechanical Seal Ring */}
        <ellipse cx="185" cy="92" rx="12" ry="26" stroke="var(--accent-amber)" strokeWidth="2.2" fill="rgba(255,176,32,0.12)" />

        {/* Layer 3: Bearing Cartridge */}
        <rect x="242" y="64" width="48" height="56" rx="6" stroke="var(--danger)" strokeWidth="2.2" fill="rgba(255,92,92,0.10)" />
        <circle cx="266" cy="92" r="14" stroke="var(--danger)" strokeWidth="1.8" strokeDasharray="4 3" />

        {/* Layer 4: Motor Housing */}
        <rect x="318" y="52" width="90" height="80" rx="8" stroke="var(--info)" strokeWidth="2.2" fill="rgba(90,169,255,0.08)" />
        {[64, 78, 92, 106, 120].map(y => (
          <line key={y} x1="326" y1={y} x2="400" y2={y} stroke="var(--text)" strokeOpacity="0.3" strokeWidth="1.4" />
        ))}

        {/* Interactive Hotspot Dots */}
        {hotspots.map(h => (
          <g key={h.label} className="cursor-pointer" onClick={() => onSelectHotspot(h.query)}>
            <circle cx={h.x} cy={h.y} r="13" fill={h.color} fillOpacity="0.18" stroke={h.color} strokeWidth="1.4">
              <animate attributeName="r" values="10;15;10" dur="2.2s" repeatCount="indefinite" />
            </circle>
            <circle cx={h.x} cy={h.y} r="4.5" fill={h.color} />
            <text x={h.x} y={h.labelY} textAnchor="middle" fill="var(--muted)" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
              {h.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};
