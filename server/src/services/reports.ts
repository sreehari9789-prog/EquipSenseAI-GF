import { randomUUID } from 'crypto';
import OpenAI from 'openai';
import { config } from '../config.js';
import { repo } from '../db/repository.js';
import { MaintenanceReport } from '../types.js';
import { VERIFICATION_FOOTER } from '../knowledge/guardrails.js';
import { estimateRul } from './rul.js';
import { calculateDowntimeCost } from './cost.js';

export async function generateEquipmentReport(
  equipmentId: string,
  reportType: string,
  createdBy = 'Technician',
): Promise<{ report: MaintenanceReport; mode: 'openai' | 'local-knowledge' }> {
  const equipment = await repo.findEquipment(equipmentId);
  if (!equipment) {
    throw Object.assign(new Error('Equipment was not found'), { status: 404 });
  }

  const [workOrders, allParts, rul, alerts] = await Promise.all([
    repo.listWorkOrders(equipment.id),
    repo.listParts(),
    estimateRul(equipment.id),
    repo.listAlerts(),
  ]);

  const openOrders = workOrders.filter(w => w.status !== 'completed');
  const eqAlerts = alerts.filter(a => a.equipment_id === equipment.id && a.status === 'active');
  const compatibleParts = allParts.filter(p => p.compatible_type === equipment.type);
  const cost = calculateDowntimeCost(equipment, compatibleParts);

  let content = [
    `# ${reportType} — ${equipment.name} (${equipment.id})`,
    `Generated: ${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC · Sample Data Report`,
    '',
    '## Equipment Condition Summary',
    `- **Asset & Model:** ${equipment.id} · ${equipment.model} (${equipment.type})`,
    `- **Location:** ${equipment.location}`,
    `- **Status & Health:** ${equipment.status.toUpperCase()} (${equipment.health_score}/100)`,
    `- **Live Telemetry (Sample Data):** Vibration ${equipment.vibration_mm_s} mm/s · Temperature ${equipment.temperature_c}°C · Pressure ${equipment.pressure_bar} bar · Speed ${equipment.rpm} RPM · Current ${equipment.current_a} A`,
    `- **Estimated Remaining Useful Life (RUL):** ~${rul.estimatedDaysRemaining} days (${rul.confidenceBand.lowDays}–${rul.confidenceBand.highDays} days confidence band)`,
    `- **Downtime Economics:** Planned $${cost.plannedMaintenanceCost} vs Unplanned Failure $${cost.unplannedFailureCost} (Estimated Net Savings: $${cost.netSavings})`,
    '',
    '## Active Alerts',
    eqAlerts.length
      ? eqAlerts.map(a => `- **${a.severity.toUpperCase()}**: ${a.title} — ${a.message}`).join('\n')
      : '- No active anomaly alerts on this asset.',
    '',
    '## Open Work Orders',
    openOrders.length
      ? openOrders.map(o => `- **${o.id}** [${o.priority.toUpperCase()} · ${o.status}] ${o.title} (Due ${o.due_date}, LOTO signed: ${o.safety_signed_off ? 'Yes' : 'Pending'})`).join('\n')
      : '- No open work orders.',
    '',
    '## Compatible Spare Parts Inventory',
    compatibleParts.map(p => `- **${p.part_number}** ${p.name}: ${p.stock} in stock (min ${p.min_stock}) · $${Number(p.unit_cost).toFixed(2)} · ${p.lead_time_days}-day lead`).join('\n'),
    '',
    `> ${VERIFICATION_FOOTER}`,
  ].join('\n');

  let mode: 'openai' | 'local-knowledge' = 'local-knowledge';

  if (config.openai.isConfigured) {
    try {
      const ai = new OpenAI({ apiKey: config.openai.apiKey });
      const resp = await ai.chat.completions.create({
        model: config.openai.textModel,
        messages: [
          {
            role: 'system',
            content:
              'You are EquipSense AI generating a factual industrial maintenance report in Markdown. Use ONLY supplied telemetry, RUL, cost, alerts, work orders, and parts. Label sample data clearly and state qualified-personnel verification is required.',
          },
          {
            role: 'user',
            content: JSON.stringify({ reportType, equipment, rul, cost, eqAlerts, openOrders, compatibleParts }),
          },
        ],
        temperature: 0.2,
      });
      const text = resp.choices[0]?.message?.content?.trim();
      if (text) {
        content = text;
        mode = 'openai';
      }
    } catch (err) {
      console.warn('[Reports] OpenAI failed, using structured local template:', (err as Error)?.message);
    }
  }

  const report: MaintenanceReport = {
    id: `RPT-${randomUUID().slice(0, 8).toUpperCase()}`,
    equipment_id: equipment.id,
    equipment_name: equipment.name,
    report_type: reportType,
    title: `${reportType} — ${equipment.name}`,
    content,
    created_by: createdBy,
    created_at: new Date().toISOString(),
  };

  await repo.saveReport(report);
  return { report, mode };
}

export async function generateShiftHandoverReport(
  notes = '',
  createdBy = 'Shift Supervisor',
): Promise<MaintenanceReport> {
  const [equipment, alerts, workOrders, parts] = await Promise.all([
    repo.listEquipment(),
    repo.listAlerts(),
    repo.listWorkOrders(),
    repo.listParts(),
  ]);

  const criticalAssets = equipment.filter(e => e.status === 'critical');
  const warningAssets = equipment.filter(e => e.status === 'warning');
  const activeAlerts = alerts.filter(a => a.status === 'active');
  const uniqueAlerts = Array.from(
    new Map(activeAlerts.map(a => [`${a.equipment_id}::${a.metric_name}`, a])).values(),
  );
  const openWos = workOrders.filter(w => w.status !== 'completed');
  const lowStockParts = parts.filter(p => p.stock <= p.min_stock);

  const content = [
    `# Shift Handover Brief — EquipSense AI Control Room`,
    `Generated: ${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC · Prepared by: ${createdBy}`,
    '',
    '## 1. Fleet Status Summary (Sample Data)',
    `- Total monitored assets: ${equipment.length} · Critical: ${criticalAssets.length} · Warning: ${warningAssets.length} · Healthy: ${equipment.length - criticalAssets.length - warningAssets.length}`,
    criticalAssets.length
      ? `- **Critical Priority Assets:** ${criticalAssets.map(e => `${e.name} (${e.id}, Health ${e.health_score}/100, Vib ${e.vibration_mm_s} mm/s, Temp ${e.temperature_c}°C)`).join('; ')}`
      : '- No critical assets at handover.',
    '',
    '## 2. Active Anomaly Alerts Requiring Follow-Up',
    uniqueAlerts.length
      ? uniqueAlerts.map(a => `- [${a.severity.toUpperCase()}] **${a.equipment_name || a.equipment_id}**: ${a.title} — ${a.message}`).join('\n')
      : '- All anomaly alerts acknowledged or resolved.',
    '',
    '## 3. Open & In-Progress Work Orders',
    openWos.slice(0, 8).map(w => `- **${w.id}** (${w.priority.toUpperCase()} · ${w.status}): ${w.title} — LOTO Gate: ${w.safety_signed_off ? 'Signed' : 'LOCKED (Pending Safety Sign-off)'}`).join('\n'),
    '',
    '## 4. Low-Stock Spare Parts Reorder Watch',
    lowStockParts.length
      ? lowStockParts.slice(0, 6).map(p => `- **${p.part_number}** ${p.name}: ${p.stock} on hand (min ${p.min_stock}, lead ${p.lead_time_days}d)`).join('\n')
      : '- All critical spares above minimum stock thresholds.',
    '',
    '## 5. Outgoing Shift Notes',
    notes.trim() ? notes.trim() : '- Continue monitoring Pump P-101 vibration trend and enforce LOTO verification on Press H-40.',
    '',
    `> ${VERIFICATION_FOOTER}`,
  ].join('\n');

  const report: MaintenanceReport = {
    id: `RPT-${randomUUID().slice(0, 8).toUpperCase()}`,
    equipment_id: null,
    equipment_name: 'Plant Fleet',
    report_type: 'Shift Handover',
    title: `Shift Handover Summary — ${new Date().toISOString().slice(0, 10)}`,
    content,
    created_by: createdBy,
    created_at: new Date().toISOString(),
  };

  await repo.saveReport(report);
  return report;
}
