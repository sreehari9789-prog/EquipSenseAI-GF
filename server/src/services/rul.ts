import { repo } from '../db/repository.js';
import { Equipment } from '../types.js';

export interface RulEstimate {
  equipmentId: string;
  equipmentName: string;
  currentHealth: number;
  status: Equipment['status'];
  estimatedDaysRemaining: number;
  estimatedHoursRemaining: number;
  confidenceBand: {
    lowDays: number;
    highDays: number;
    lowHours: number;
    highHours: number;
  };
  degradationRatePerDay: number;
  criticalThreshold: number;
  confidenceLabel: 'high' | 'medium' | 'low';
  trendPoints: { date: string; health_score: number; vibration_mm_s: number; temperature_c: number }[];
}

export async function estimateRul(equipmentId: string): Promise<RulEstimate> {
  const equipment = await repo.findEquipment(equipmentId);
  if (!equipment) {
    throw Object.assign(new Error('Equipment was not found'), { status: 404 });
  }

  const history = await repo.getTelemetryHistory(equipmentId, 120);
  const criticalThreshold = 25;

  if (history.length < 4) {
    const fallbackDays = equipment.status === 'critical' ? 3 : equipment.status === 'warning' ? 18 : 90;
    return {
      equipmentId: equipment.id,
      equipmentName: equipment.name,
      currentHealth: equipment.health_score,
      status: equipment.status,
      estimatedDaysRemaining: fallbackDays,
      estimatedHoursRemaining: fallbackDays * 24,
      confidenceBand: {
        lowDays: Math.max(1, Math.round(fallbackDays * 0.7)),
        highDays: Math.round(fallbackDays * 1.35),
        lowHours: Math.max(24, Math.round(fallbackDays * 0.7 * 24)),
        highHours: Math.round(fallbackDays * 1.35 * 24),
      },
      degradationRatePerDay: 0.4,
      criticalThreshold,
      confidenceLabel: 'low',
      trendPoints: [],
    };
  }

  // Linear regression over recent 40 readings (~10 days) vs full 30 days
  const recent = history.slice(-48);
  const t0 = new Date(recent[0].recorded_at).getTime();
  const xs = recent.map(r => (new Date(r.recorded_at).getTime() - t0) / 86400000);
  const ys = recent.map(r => r.health_score);

  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }

  const slopePerDay = den > 0 ? num / den : -0.2;
  // Minimum realistic wear slope so healthy machines still show finite long-horizon PM countdown
  const effectiveDecayPerDay = slopePerDay < -0.08 ? Math.abs(slopePerDay) : equipment.status === 'critical' ? 4.2 : equipment.status === 'warning' ? 1.1 : 0.25;

  const headRoom = Math.max(1, equipment.health_score - criticalThreshold);
  const rawDays = headRoom / effectiveDecayPerDay;
  const clampedDays = Math.max(1, Math.min(180, Math.round(rawDays)));

  // Compute residual std dev for confidence band
  const residuals = xs.map((x, i) => ys[i] - (meanY + slopePerDay * (x - meanX)));
  const stdErr = Math.sqrt(residuals.reduce((s, r) => s + r * r, 0) / Math.max(1, n - 2));
  const spreadFactor = Math.min(0.45, Math.max(0.15, stdErr / 25));

  const lowDays = Math.max(1, Math.round(clampedDays * (1 - spreadFactor)));
  const highDays = Math.min(240, Math.round(clampedDays * (1 + spreadFactor)));

  return {
    equipmentId: equipment.id,
    equipmentName: equipment.name,
    currentHealth: equipment.health_score,
    status: equipment.status,
    estimatedDaysRemaining: clampedDays,
    estimatedHoursRemaining: clampedDays * 24,
    confidenceBand: {
      lowDays,
      highDays,
      lowHours: lowDays * 24,
      highHours: highDays * 24,
    },
    degradationRatePerDay: Number(effectiveDecayPerDay.toFixed(2)),
    criticalThreshold,
    confidenceLabel: stdErr < 4 ? 'high' : stdErr < 8 ? 'medium' : 'low',
    trendPoints: recent.filter((_, i) => i % 3 === 0).map(r => ({
      date: r.recorded_at.slice(0, 10),
      health_score: r.health_score,
      vibration_mm_s: r.vibration_mm_s,
      temperature_c: r.temperature_c,
    })),
  };
}
