import { randomUUID } from 'crypto';
import { repo } from '../db/repository.js';
import { AlertRecord, Equipment, TelemetryReading } from '../types.js';

export interface AnomalyCheckResult {
  isAnomaly: boolean;
  anomalyScore: number;
  zScoreVibration: number;
  zScoreTemp: number;
  ewmaVibration: number;
  ewmaTemp: number;
  alertCreated?: AlertRecord;
}

const DOC_BY_TYPE: Record<string, { docId: string; section: string }> = {
  pump: { docId: 'manual-pump', section: 'Vibration and Bearing Diagnostics' },
  motor: { docId: 'manual-motor', section: 'Alarm Codes and Troubleshooting Matrix' },
  compressor: { docId: 'manual-compressor', section: 'High Discharge Temperature Troubleshooting' },
  cnc: { docId: 'manual-cnc', section: 'Spindle Vibration and Runout Checks' },
  conveyor: { docId: 'manual-conveyor', section: 'Belt Tracking and Idler Diagnostics' },
  boiler: { docId: 'manual-boiler', section: 'Alarm Codes (Sample Data)' },
  hydraulic_press: { docId: 'manual-hydraulic-press', section: 'Overheating and Pressure Instability' },
  gearbox: { docId: 'manual-gearbox', section: 'Gear Mesh, Bearing, and Thermal Diagnostics' },
};

function computeStats(values: number[]): { mean: number; std: number; ewma: number } {
  if (values.length === 0) return { mean: 0, std: 1, ewma: 0 };
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  const std = Math.max(0.25, Math.sqrt(variance));
  const alpha = 0.25;
  let ewma = values[0];
  for (let i = 1; i < values.length; i++) {
    ewma = alpha * values[i] + (1 - alpha) * ewma;
  }
  return { mean, std, ewma };
}

export async function evaluateTelemetryAnomaly(
  equipment: Equipment,
  reading: Pick<TelemetryReading, 'vibration_mm_s' | 'temperature_c' | 'pressure_bar' | 'current_a'>,
): Promise<AnomalyCheckResult> {
  const history = await repo.getTelemetryHistory(equipment.id, 30);
  const vibBaseline = history.slice(0, Math.max(1, history.length - 3)).map(r => r.vibration_mm_s);
  const tempBaseline = history.slice(0, Math.max(1, history.length - 3)).map(r => r.temperature_c);

  const vibStats = computeStats(vibBaseline.length ? vibBaseline : [2.5]);
  const tempStats = computeStats(tempBaseline.length ? tempBaseline : [60]);

  const zVib = (reading.vibration_mm_s - vibStats.mean) / vibStats.std;
  const zTemp = (reading.temperature_c - tempStats.mean) / tempStats.std;
  const ewmaVib = Number((0.25 * reading.vibration_mm_s + 0.75 * vibStats.ewma).toFixed(2));
  const ewmaTemp = Number((0.25 * reading.temperature_c + 0.75 * tempStats.ewma).toFixed(2));

  const vibLimit = equipment.type === 'hydraulic_press' ? 5.5 : 4.5;
  const tempLimit = equipment.type === 'boiler' ? 195 : equipment.type === 'compressor' ? 95 : 80;

  const maxZ = Math.max(zVib, zTemp);
  const thresholdBreach = reading.vibration_mm_s >= vibLimit || reading.temperature_c >= tempLimit;
  const isAnomaly = maxZ >= 2.2 || thresholdBreach;

  let alertCreated: AlertRecord | undefined;

  if (isAnomaly) {
    const isCritical =
      reading.vibration_mm_s >= (equipment.type === 'hydraulic_press' ? 8.5 : 7.1) ||
      reading.temperature_c >= (equipment.type === 'compressor' ? 100 : equipment.type === 'boiler' ? 202 : 85) ||
      maxZ >= 3.2;

    const existingAlerts = await repo.listAlerts();
    const recentSame = existingAlerts.find(
      a =>
        a.equipment_id === equipment.id &&
        a.status === 'active' &&
        Date.now() - new Date(a.created_at).getTime() < 30000,
    );

    if (!recentSame) {
      const vibDominant = zVib >= zTemp || reading.vibration_mm_s >= vibLimit;
      const docRef = DOC_BY_TYPE[equipment.type] || { docId: 'playbook-vibration-thermal', section: 'Rapid Triage Decision Tree' };
      const alert: AlertRecord = {
        id: `ALT-${randomUUID().slice(0, 8)}`,
        equipment_id: equipment.id,
        equipment_name: equipment.name,
        severity: isCritical ? 'critical' : 'warning',
        title: vibDominant
          ? `${equipment.name}: Abnormal vibration (${reading.vibration_mm_s} mm/s)`
          : `${equipment.name}: Thermal anomaly (${reading.temperature_c}°C)`,
        message: vibDominant
          ? `Vibration reached ${reading.vibration_mm_s} mm/s (Z-score ${zVib.toFixed(2)}, EWMA ${ewmaVib} mm/s vs ${vibLimit} mm/s limit).`
          : `Temperature reached ${reading.temperature_c}°C (Z-score ${zTemp.toFixed(2)}, EWMA ${ewmaTemp}°C vs ${tempLimit}°C limit).`,
        metric_name: vibDominant ? 'vibration_mm_s' : 'temperature_c',
        metric_value: vibDominant ? reading.vibration_mm_s : reading.temperature_c,
        threshold_value: vibDominant ? vibLimit : tempLimit,
        z_score: Number(maxZ.toFixed(3)),
        ewma_value: vibDominant ? ewmaVib : ewmaTemp,
        recommended_doc_id: docRef.docId,
        recommended_section: docRef.section,
        status: 'active',
        snoozed_until: null,
        acknowledged_by: null,
        created_at: new Date().toISOString(),
      };
      await repo.upsertAlert(alert);
      alertCreated = alert;
    }
  }

  return {
    isAnomaly,
    anomalyScore: Number(Math.max(0, maxZ).toFixed(3)),
    zScoreVibration: Number(zVib.toFixed(2)),
    zScoreTemp: Number(zTemp.toFixed(2)),
    ewmaVibration: ewmaVib,
    ewmaTemp: ewmaTemp,
    alertCreated,
  };
}
