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
