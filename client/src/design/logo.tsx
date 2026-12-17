import React from 'react';

export interface LogoProps {
  variant?: 'full' | 'icon' | 'mono' | 'animated';
  size?: number;
  className?: string;
}

export const EquipSenseLogo: React.FC<LogoProps> = ({
  variant = 'full',
  size = 40,
  className = '',
}) => {
  const isMono = variant === 'mono';
  const isAnimated = variant === 'animated';

  const outlineColor = isMono ? 'currentColor' : 'var(--accent-teal)';
  const innerStroke = isMono ? 'currentColor' : 'var(--text)';
  const pulseColor = isMono ? 'currentColor' : 'var(--accent-amber)';

  const symbol = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Gear teeth around hexagonal perimeter */}
      <g stroke={outlineColor} strokeWidth="2.4" strokeLinejoin="round">
        <path d="M27 4h10l2 5.2 6.8 2.8 4.8-3.2 7 7-3.2 4.8 2.8 6.8L62 29v6l-5.2 2-2.8 6.8 3.2 4.8-7 7-4.8-3.2-6.8 2.8L37 60H27l-2-5.2-6.8-2.8-4.8 3.2-7-7 3.2-4.8-2.8-6.8L2 35v-6l5.2-2 2.8-6.8-3.2-4.8 7-7 4.8 3.2 6.8-2.8L27 4z" />
      </g>

      {/* Inner hexagonal blueprint ring */}
      <polygon
        points="32,12 49,22 49,42 32,52 15,42 15,22"
        stroke={innerStroke}
        strokeOpacity={isMono ? 0.85 : 0.75}
        strokeWidth="1.8"
        fill="none"
      />

      {/* Pulse / heartbeat line forming a stylised "E" */}
      <path
        d="M21 32h4l2.5-7.5L31 39.5l3-15.5h10M24 22h17M24 42h17M24 22v20"
        stroke={pulseColor}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={
          isAnimated
            ? {
                strokeDasharray: 140,
                strokeDashoffset: 0,
                animation: 'eqPulseDraw 1.6s ease-out forwards',
              }
            : undefined
        }
      />
      {isAnimated && (
        <style>{`
          @keyframes eqPulseDraw {
            0% { stroke-dashoffset: 140; opacity: 0.3; }
            100% { stroke-dashoffset: 0; opacity: 1; }
          }
        `}</style>
      )}
    </svg>
  );

  if (variant === 'icon') {
    return <span className={`inline-flex items-center ${className}`}>{symbol}</span>;
  }

  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      {symbol}
      <span className="flex flex-col leading-none">
        <span className="font-display font-bold tracking-tight text-lg" style={{ color: isMono ? 'currentColor' : 'var(--text)' }}>
          EquipSense <span style={{ color: isMono ? 'currentColor' : 'var(--accent-amber)' }}>AI</span>
        </span>
        <span className="font-mono text-[11px] uppercase tracking-[0.16em]" style={{ color: isMono ? 'currentColor' : 'var(--muted)' }}>
          Control Room
        </span>
      </span>
    </span>
  );
};
