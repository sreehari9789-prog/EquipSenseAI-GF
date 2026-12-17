import { Equipment, SparePart } from '../types.js';

export interface DowntimeCostBreakdown {
  equipmentId: string;
  hourlyDowntimeCost: number;
  plannedMaintenanceCost: number;
  unplannedFailureCost: number;
  netSavings: number;
  roiMultiple: number;
  assumptionsNote: string;
}

export function calculateDowntimeCost(equipment: Equipment, compatibleParts: SparePart[]): DowntimeCostBreakdown {
  const avgPartCost = compatibleParts.length
    ? compatibleParts.slice(0, 2).reduce((sum, p) => sum + Number(p.unit_cost), 0)
    : 320;

  const plannedHours = equipment.status === 'critical' ? 4.5 : equipment.status === 'warning' ? 3.0 : 2.0;
  const unplannedOutageHours = equipment.status === 'critical' ? 14 : equipment.status === 'warning' ? 10 : 7;

  const plannedLabour = plannedHours * 95;
  const plannedMaintenanceCost = Math.round(plannedLabour + avgPartCost);

  const lostProduction = unplannedOutageHours * equipment.hourly_downtime_cost;
  const emergencyLabour = unplannedOutageHours * 165;
  const secondaryDamageAndFreight = Math.round(avgPartCost * 2.4);
  const unplannedFailureCost = Math.round(lostProduction + emergencyLabour + secondaryDamageAndFreight);

  const netSavings = Math.max(0, unplannedFailureCost - plannedMaintenanceCost);
  const roiMultiple = Number((unplannedFailureCost / Math.max(1, plannedMaintenanceCost)).toFixed(1));

  return {
    equipmentId: equipment.id,
    hourlyDowntimeCost: equipment.hourly_downtime_cost,
    plannedMaintenanceCost,
    unplannedFailureCost,
    netSavings,
    roiMultiple,
    assumptionsNote: 'Sample cost model: $95/h planned vs $165/h emergency labour, 2.4x secondary parts damage.',
  };
}
