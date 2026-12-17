import { AlertRecord, Equipment, TelemetryReading } from '../types.js';

function seededNoise(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return (x - Math.floor(x)) - 0.5;
}

export function buildHistoricalTelemetry(equipmentList: Equipment[]): TelemetryReading[] {
  const readings: TelemetryReading[] = [];
  const now = Date.now();
  const pointsPerAsset = 120; // 30 days @ 6-hour intervals

  equipmentList.forEach((eq, eqIdx) => {
    const startVib = eq.status === 'critical' ? eq.vibration_mm_s * 0.45 : eq.status === 'warning' ? eq.vibration_mm_s * 0.65 : eq.vibration_mm_s * 0.92;
    const startTemp = eq.status === 'critical' ? eq.temperature_c - 22 : eq.status === 'warning' ? eq.temperature_c - 10 : eq.temperature_c - 2;
    const startHealth = eq.status === 'critical' ? 84 : eq.status === 'warning' ? 86 : Math.min(98, eq.health_score + 2);

    for (let i = 0; i < pointsPerAsset; i++) {
      const progress = i / (pointsPerAsset - 1);
      const timestamp = new Date(now - (pointsPerAsset - 1 - i) * 6 * 3600 * 1000).toISOString();
      const n1 = seededNoise(eqIdx * 1000 + i * 3 + 1);
      const n2 = seededNoise(eqIdx * 1000 + i * 3 + 2);
      const n3 = seededNoise(eqIdx * 1000 + i * 3 + 3);

      const curve = eq.status === 'critical' ? Math.pow(progress, 1.45) : progress;
      const vib = Number(Math.max(0.5, startVib + (eq.vibration_mm_s - startVib) * curve + n1 * 0.45).toFixed(2));
      const temp = Number(Math.max(25, startTemp + (eq.temperature_c - startTemp) * curve + n2 * 1.6).toFixed(2));
      const pressure = Number(Math.max(0, eq.pressure_bar + n3 * (eq.pressure_bar > 20 ? 4.5 : 0.3)).toFixed(2));
      const rpm = Number(Math.max(0, eq.rpm + n1 * (eq.rpm > 1000 ? 18 : 3)).toFixed(1));
      const current = Number(Math.max(1, eq.current_a + n2 * 1.4 + (eq.status === 'critical' ? curve * 6 : 0)).toFixed(2));
      const health = Math.round(Math.max(15, Math.min(100, startHealth + (eq.health_score - startHealth) * curve + n3 * 2)));
      const isAnomaly = (eq.status === 'critical' && i > pointsPerAsset - 14) || (eq.status === 'warning' && i > pointsPerAsset - 6 && Math.abs(n1) > 0.38);

      readings.push({
        id: `TEL-${eq.id}-${String(i).padStart(3, '0')}`,
        equipment_id: eq.id,
        vibration_mm_s: vib,
        temperature_c: temp,
        pressure_bar: pressure,
        rpm,
        current_a: current,
        health_score: health,
        is_anomaly: isAnomaly,
        anomaly_score: isAnomaly ? Number((2.6 + Math.abs(n1) * 2.1).toFixed(3)) : Number((Math.abs(n1) * 1.2).toFixed(3)),
        recorded_at: timestamp,
      });
    }
  });

  return readings;
}

export const SEED_ALERTS: AlertRecord[] = [
  {
    id: 'ALT-1001',
    equipment_id: 'EQ-1003',
    severity: 'critical',
    title: 'Hydraulic reservoir over-temperature & pressure oscillation',
    message: 'Reservoir at 91.8°C (threshold 85.0°C) with 11.6 mm/s pump vibration (Z-score 3.84). Immediate controlled stop and LOTO inspection recommended.',
    metric_name: 'temperature_c',
    metric_value: 91.8,
    threshold_value: 85.0,
    z_score: 3.84,
    ewma_value: 89.6,
    recommended_doc_id: 'manual-hydraulic-press',
    recommended_section: 'Overheating and Pressure Instability',
    status: 'active',
    snoozed_until: null,
    acknowledged_by: null,
    created_at: new Date(Date.now() - 45 * 60000).toISOString(),
  },
  {
    id: 'ALT-1002',
    equipment_id: 'EQ-1010',
    severity: 'critical',
    title: 'Compressor C-202 discharge over-temperature',
    message: 'Discharge temperature 101.4°C exceeded 95.0°C shutdown warning limit (Z-score 3.21). Check thermostatic bypass valve and cooler airflow.',
    metric_name: 'temperature_c',
    metric_value: 101.4,
    threshold_value: 95.0,
    z_score: 3.21,
    ewma_value: 98.7,
    recommended_doc_id: 'manual-compressor',
    recommended_section: 'High Discharge Temperature Troubleshooting',
    status: 'active',
    snoozed_until: null,
    acknowledged_by: null,
    created_at: new Date(Date.now() - 95 * 60000).toISOString(),
  },
  {
    id: 'ALT-1003',
    equipment_id: 'P-101',
    severity: 'warning',
    title: 'Centrifugal Pump P-101 rising bearing vibration',
    message: 'RMS vibration at 6.4 mm/s (ISO warning threshold 4.5 mm/s, EWMA 6.1 mm/s). Inspect impeller balance, suction strainer, and inboard bearing.',
    metric_name: 'vibration_mm_s',
    metric_value: 6.4,
    threshold_value: 4.5,
    z_score: 2.68,
    ewma_value: 6.12,
    recommended_doc_id: 'manual-pump',
    recommended_section: 'Vibration and Bearing Diagnostics',
    status: 'active',
    snoozed_until: null,
    acknowledged_by: null,
    created_at: new Date(Date.now() - 160 * 60000).toISOString(),
  },
  {
    id: 'ALT-1004',
    equipment_id: 'EQ-1001',
    severity: 'warning',
    title: 'CNC spindle vibration above watch band',
    message: 'Spindle RMS vibration 5.8 mm/s (threshold 4.5 mm/s). Check BT40 tool holder seating and drawbar clamping force.',
    metric_name: 'vibration_mm_s',
    metric_value: 5.8,
    threshold_value: 4.5,
    z_score: 2.35,
    ewma_value: 5.54,
    recommended_doc_id: 'manual-cnc',
    recommended_section: 'Spindle Vibration and Runout Checks',
    status: 'active',
    snoozed_until: null,
    acknowledged_by: null,
    created_at: new Date(Date.now() - 240 * 60000).toISOString(),
  },
];
