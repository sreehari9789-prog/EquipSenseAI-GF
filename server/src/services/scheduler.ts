import { randomUUID } from 'crypto';
import { repo } from '../db/repository.js';
import { Equipment, SparePart, WorkOrder, WorkOrderStep } from '../types.js';
import { calculateDowntimeCost, DowntimeCostBreakdown } from './cost.js';
import { estimateRul, RulEstimate } from './rul.js';

export interface ScheduleRecommendation {
  equipment: Equipment;
  priority: 'low' | 'medium' | 'high' | 'critical';
  dueDate: string;
  riskScore: number;
  rationale: string;
  alreadyScheduled: boolean;
  rul: RulEstimate;
  costBreakdown: DowntimeCostBreakdown;
  suggestedParts: SparePart[];
}

export async function getPredictiveSchedule(): Promise<ScheduleRecommendation[]> {
  const [equipment, workOrders, parts] = await Promise.all([
    repo.listEquipment(),
    repo.listWorkOrders(),
    repo.listParts(),
  ]);

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + 45);

  const candidates = equipment.filter(
    item => item.status !== 'healthy' || new Date(item.next_maintenance) <= cutoff,
  );

  const items = await Promise.all(
    candidates.map(async item => {
      const rul = await estimateRul(item.id);
      const compatibleParts = parts.filter(p => p.compatible_type === item.type);
      const costBreakdown = calculateDowntimeCost(item, compatibleParts);

      const priority: ScheduleRecommendation['priority'] =
        item.status === 'critical' ? 'critical' : item.status === 'warning' ? 'high' : 'medium';
      const dueDate =
        item.status === 'critical'
          ? new Date(Date.now() + 86400000).toISOString().slice(0, 10)
          : item.next_maintenance;

      const riskScore = Math.min(
        99,
        Math.max(
          15,
          Math.round(
            (100 - item.health_score) * 0.72 +
              item.vibration_mm_s * 2.1 +
              Math.max(0, item.temperature_c - 70) * 0.35,
          ),
        ),
      );

      const rationale =
        item.status === 'critical'
          ? `Critical asset condition (RUL ~${rul.estimatedDaysRemaining}d). Approving prevents estimated $${costBreakdown.netSavings.toLocaleString()} downtime loss.`
          : item.status === 'warning'
            ? `Elevated telemetry above watch band (RUL ~${rul.estimatedDaysRemaining}d). Plan service before peak degradation.`
            : `Upcoming scheduled PM window (${item.next_maintenance}).`;

      return {
        equipment: item,
        priority,
        dueDate,
        riskScore,
        rationale,
        alreadyScheduled: workOrders.some(wo => wo.equipment_id === item.id && wo.status !== 'completed'),
        rul,
        costBreakdown,
        suggestedParts: compatibleParts.slice(0, 4),
      };
    }),
  );

  return items.sort((a, b) => b.riskScore - a.riskScore);
}

export async function createScheduledWorkOrder(params: {
  equipmentId: string;
  title?: string;
  details?: string;
  priority?: WorkOrder['priority'];
  createdBy?: string;
  steps?: string[];
  faultCategory?: string;
}): Promise<{ workOrder: WorkOrder; steps: WorkOrderStep[]; suggestedParts: SparePart[] }> {
  const equipment = await repo.findEquipment(params.equipmentId);
  if (!equipment) {
    throw Object.assign(new Error('Equipment was not found'), { status: 404 });
  }

  const allParts = await repo.listParts();
  const suggestedParts = allParts.filter(p => p.compatible_type === equipment.type).slice(0, 4);

  const dueDate =
    equipment.status === 'critical'
      ? new Date(Date.now() + 86400000).toISOString().slice(0, 10)
      : equipment.next_maintenance;

  const woId = `WO-${randomUUID().slice(0, 6).toUpperCase()}`;
  const priority: WorkOrder['priority'] =
    params.priority ||
    (equipment.status === 'critical' ? 'critical' : equipment.status === 'warning' ? 'high' : 'medium');

  const workOrder: WorkOrder = {
    id: woId,
    equipment_id: equipment.id,
    equipment_name: equipment.name,
    title:
      params.title ||
      (equipment.status === 'critical'
        ? `Priority inspection — ${equipment.name}`
        : `Preventive maintenance — ${equipment.name}`),
    details:
      params.details ||
      `Scheduler work order based on health ${equipment.health_score}/100, vibration ${equipment.vibration_mm_s} mm/s, temperature ${equipment.temperature_c}°C. Requires LOTO sign-off before execution.`,
    priority,
    status: 'scheduled',
    due_date: dueDate,
    estimated_hours: equipment.status === 'critical' ? 4.0 : 2.5,
    assigned_to: 'Arjun Nair',
    safety_signed_off: false,
    safety_checklist_id: null,
    fault_category: params.faultCategory || (equipment.status === 'critical' ? 'Critical Anomaly' : 'Scheduled PM'),
    created_by: params.createdBy || 'System Scheduler',
    completed_at: null,
    created_at: new Date().toISOString(),
  };

  await repo.saveWorkOrder(workOrder);

  const rawSteps =
    params.steps && params.steps.length > 0
      ? params.steps
      : [
          `Complete LOTO & zero-energy verification on ${equipment.name} (${equipment.id}) in Safety Center.`,
          `Inspect primary wear components and capture baseline readings against OEM manual limits.`,
          `Replace worn consumables (${suggestedParts[0]?.part_number || 'OEM kit'}) if out of tolerance and test-run with guards closed.`,
        ];

  const steps: WorkOrderStep[] = rawSteps.map((instruction, idx) => ({
    id: `${woId}-S${idx + 1}`,
    work_order_id: woId,
    step_order: idx + 1,
    instruction,
    required_tools: idx === 0 ? ['LOTO padlock & tag', 'CAT III multimeter'] : ['Torque wrench', 'IR thermometer'],
    required_parts: idx === rawSteps.length - 1 ? suggestedParts.slice(0, 2).map(p => p.id) : [],
    safety_note: idx === 0 ? 'Mandatory LOTO safety gate before work begins.' : 'Verify guards secured before restart.',
    completed: false,
    completed_by: null,
    completed_at: null,
  }));

  await repo.saveWorkOrderSteps(steps);
  return { workOrder, steps, suggestedParts };
}
