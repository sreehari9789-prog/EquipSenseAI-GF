export type MachineVisualStatus = 'healthy' | 'warning' | 'critical';

export interface MachineSvgProps {
  status: MachineVisualStatus;
  className?: string;
  interactive?: boolean;
  onHotspotClick?: (componentName: string) => void;
}

export function statusStrokeColor(status: MachineVisualStatus): string {
  if (status === 'critical') return 'var(--danger)';
  if (status === 'warning') return 'var(--accent-amber)';
  return 'var(--accent-teal)';
}

export function statusGlowBg(status: MachineVisualStatus): string {
  if (status === 'critical') return 'rgba(255, 92, 92, 0.16)';
  if (status === 'warning') return 'rgba(255, 176, 32, 0.15)';
  return 'rgba(31, 209, 181, 0.12)';
}

export function speedByStatus(status: MachineVisualStatus, baseSec: number): string {
  if (status === 'critical') return `${(baseSec * 0.45).toFixed(2)}s`;
  if (status === 'warning') return `${(baseSec * 0.7).toFixed(2)}s`;
  return `${baseSec.toFixed(2)}s`;
}
