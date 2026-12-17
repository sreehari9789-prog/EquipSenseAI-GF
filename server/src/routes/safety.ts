import { Router } from 'express';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { repo } from '../db/repository.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { asyncHandler, validateBody } from '../middleware/validate.js';

export const safetyRouter = Router();

const checklistSchema = z.object({
  equipmentId: z.string().trim().min(1),
  workOrderId: z.string().trim().optional().nullable(),
  checklistType: z.enum(['loto', 'pre_task', 'confined_space', 'hot_work']).default('loto'),
  lotoSteps: z.array(z.object({ step: z.string().min(1), verified: z.boolean() })).min(1),
  ppeItems: z.array(z.object({ item: z.string().min(1), checked: z.boolean() })).min(1),
  hazards: z.array(z.string()).default([]),
  zeroEnergyVerified: z.boolean(),
});

safetyRouter.get('/checklists', asyncHandler(async (req, res) => {
  const equipmentId = typeof req.query.equipmentId === 'string' ? req.query.equipmentId : undefined;
  const checklists = await repo.listSafetyChecklists(equipmentId);
  res.json({ checklists });
}));

safetyRouter.post('/checklists', requireAuth, validateBody(checklistSchema), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const body = req.body as z.infer<typeof checklistSchema>;
  const eq = await repo.findEquipment(body.equipmentId);
  if (!eq) {
    res.status(404).json({ error: 'Equipment not found', code: 'NOT_FOUND' });
    return;
  }

  const allLotoVerified = body.lotoSteps.every(s => s.verified);
  const allPpeChecked = body.ppeItems.every(p => p.checked);
  if (!body.zeroEnergyVerified || !allLotoVerified || !allPpeChecked) {
    res.status(400).json({
      error: 'All LOTO isolation steps, PPE items, and zero-energy verification must be confirmed before signing off.',
      code: 'SAFETY_INCOMPLETE',
    });
    return;
  }

  const now = new Date().toISOString();
  const checklist = await repo.saveSafetyChecklist({
    id: `SC-${randomUUID().slice(0, 8).toUpperCase()}`,
    equipment_id: eq.id,
    work_order_id: body.workOrderId || null,
    checklist_type: body.checklistType,
    loto_steps: body.lotoSteps,
    ppe_items: body.ppeItems,
    hazards: body.hazards,
    zero_energy_verified: body.zeroEnergyVerified,
    signed_by: req.user?.name || 'Technician',
    signed_role: req.user?.role || 'technician',
    signed_at: now,
    created_at: now,
  });

  await repo.logAudit({
    user_id: req.user?.id || null,
    user_role: req.user?.role || null,
    action: 'SAFETY_LOTO_SIGNED',
    entity_type: 'safety_checklist',
    entity_id: checklist.id,
    details: { equipment_id: eq.id, work_order_id: body.workOrderId || null },
  });

  res.status(201).json({ checklist });
}));
