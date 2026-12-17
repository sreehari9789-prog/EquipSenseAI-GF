import { isDatabaseEmpty, runMigrations } from '../db/migrate.js';
import { closePool, getDbMode, mysqlReady } from '../db/pool.js';
import { repo } from '../db/repository.js';
import { SEED_EQUIPMENT, SEED_USERS } from './equipment.js';
import { SEED_EQUIPMENT_PARTS, SEED_PARTS } from './parts.js';
import { buildHistoricalTelemetry, SEED_ALERTS } from './telemetry.js';
import { SEED_SAFETY_CHECKLISTS, SEED_WORK_ORDER_STEPS, SEED_WORK_ORDERS } from './workOrders.js';
import { ingestKnowledgeBase } from '../knowledge/ingest.js';

let initialized = false;

export async function initializeAndSeed(forceReseed = false): Promise<{
  dbMode: string;
  equipmentCount: number;
  partsCount: number;
  workOrderCount: number;
  kbChunks: number;
}> {
  if (initialized && !forceReseed) {
    const [eq, parts, wo, chunks] = await Promise.all([
      repo.listEquipment(),
      repo.listParts(),
      repo.listWorkOrders(),
      repo.countKbChunks(),
    ]);
    return {
      dbMode: getDbMode().mode,
      equipmentCount: eq.length,
      partsCount: parts.length,
      workOrderCount: wo.length,
      kbChunks: chunks,
    };
  }

  await runMigrations();

  const shouldSeedDb = forceReseed || !mysqlReady || (await isDatabaseEmpty());
  if (shouldSeedDb) {
    for (const u of SEED_USERS) await repo.upsertUser(u);
    for (const eq of SEED_EQUIPMENT) await repo.upsertEquipment(eq);
    for (const part of SEED_PARTS) await repo.upsertPart(part);
    await repo.upsertEquipmentParts(SEED_EQUIPMENT_PARTS);
    for (const wo of SEED_WORK_ORDERS) await repo.saveWorkOrder(wo);
    const stepMap = new Map<string, typeof SEED_WORK_ORDER_STEPS>();
    for (const s of SEED_WORK_ORDER_STEPS) {
      const list = stepMap.get(s.work_order_id) || [];
      list.push(s);
      stepMap.set(s.work_order_id, list);
    }
    for (const list of stepMap.values()) await repo.saveWorkOrderSteps(list);
    for (const sc of SEED_SAFETY_CHECKLISTS) await repo.saveSafetyChecklist(sc);
    for (const al of SEED_ALERTS) await repo.upsertAlert(al);

    const existingReports = await repo.listReports();
    if (existingReports.length === 0 || forceReseed) {
      await repo.saveReport({
        id: 'RPT-SEED-01',
        equipment_id: 'EQ-1003',
        equipment_name: 'Hydraulic Press H-40',
        report_type: 'Condition assessment',
        title: 'Condition assessment — Hydraulic Press H-40',
        content: [
          '# Condition assessment — Hydraulic Press H-40 (EQ-1003)',
          'Sample Data Report · Pre-seeded Control Room Baseline',
          '',
          '## Equipment Condition Summary',
          '- **Asset & Model:** EQ-1003 · ForceHydro HP-400 (Sample)',
          '- **Status & Health:** CRITICAL (39/100)',
          '- **Telemetry (Sample Data):** Vibration 11.6 mm/s · Temperature 91.8°C · Pressure 184 bar',
          '',
          '## Recommended Follow-Up',
          '- Execute LOTO and depressurize accumulator to 0.0 bar before inspecting FH-FLT-RET return filter and FH-RLF-210 relief valve.',
          '',
          '> Verify all procedures, measurements, and isolation steps with qualified personnel and approved site procedures before performing maintenance. All manual values are sample data.',
        ].join('\n'),
        created_by: 'Priya Menon',
        created_at: new Date().toISOString(),
      });
      await repo.saveReport({
        id: 'RPT-SEED-02',
        equipment_id: null,
        equipment_name: 'Plant Fleet',
        report_type: 'Shift Handover',
        title: 'Shift Handover Summary — Baseline Shift',
        content: [
          '# Shift Handover Brief — EquipSense AI Control Room',
          'Sample Data Handover · Prepared by: Priya Menon',
          '',
          '## 1. Fleet Status Summary (Sample Data)',
          '- Monitored assets: 14 across 8 equipment classes.',
          '- Critical priority: Hydraulic Press H-40 (EQ-1003) and Instrument Air Compressor C-202 (EQ-1010).',
          '',
          '## 2. Safety & LOTO Gate Reminder',
          '- Enforce LOTO zero-energy verification in Safety Center before moving work orders to In Progress.',
          '',
          '> Verify all procedures, measurements, and isolation steps with qualified personnel and approved site procedures before performing maintenance. All manual values are sample data.',
        ].join('\n'),
        created_by: 'Priya Menon',
        created_at: new Date().toISOString(),
      });
    }

    const existingHistory = await repo.getTelemetryHistory('EQ-1003', 5);
    if (existingHistory.length === 0 || forceReseed) {
      const readings = buildHistoricalTelemetry(SEED_EQUIPMENT);
      await repo.insertTelemetryBulk(readings);
    }
  }

  const chunkCount = await repo.countKbChunks();
  if (chunkCount === 0 || forceReseed) {
    await ingestKnowledgeBase(forceReseed);
  }

  initialized = true;
  const [eq, parts, wo, chunks] = await Promise.all([
    repo.listEquipment(),
    repo.listParts(),
    repo.listWorkOrders(),
    repo.countKbChunks(),
  ]);

  return {
    dbMode: getDbMode().mode,
    equipmentCount: eq.length,
    partsCount: parts.length,
    workOrderCount: wo.length,
    kbChunks: chunks,
  };
}

// Run when invoked directly via `npm run seed`
const isMain = typeof require !== 'undefined' && require.main === module;
if (isMain || (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('seed/run.ts'))) {
  initializeAndSeed(true)
    .then(summary => {
      console.log('[EquipSense Seed] Completed:', summary);
      return closePool();
    })
    .catch(err => {
      console.error('[EquipSense Seed] Failed:', err);
      process.exitCode = 1;
    });
}
