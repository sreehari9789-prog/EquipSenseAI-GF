import { Router } from 'express';
import { z } from 'zod';
import { repo } from '../db/repository.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { asyncHandler, validateBody } from '../middleware/validate.js';

export const alertsRouter = Router();

const snoozeSchema = z.object({
  minutes: z.number().min(5).max(1440).default(60),
});

alertsRouter.get('/', asyncHandler(async (_req, res) => {
  const alerts = await repo.listAlerts();
  res.json({ alerts });
}));

alertsRouter.post('/:id/acknowledge', requireAuth, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const updated = await repo.updateAlertStatus(req.params.id, 'acknowledged', req.user?.name || 'Operator', null);
  if (!updated) {
    res.status(404).json({ error: 'Alert not found', code: 'NOT_FOUND' });
    return;
  }
  await repo.logAudit({
    user_id: req.user?.id || null,
    user_role: req.user?.role || null,
    action: 'ALERT_ACKNOWLEDGED',
    entity_type: 'alert',
    entity_id: updated.id,
    details: { equipment_id: updated.equipment_id },
  });
  res.json({ alert: updated });
}));

alertsRouter.post('/:id/snooze', requireAuth, validateBody(snoozeSchema), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { minutes } = req.body as z.infer<typeof snoozeSchema>;
  const until = new Date(Date.now() + minutes * 60000).toISOString();
  const updated = await repo.updateAlertStatus(req.params.id, 'snoozed', req.user?.name || 'Operator', until);
  if (!updated) {
    res.status(404).json({ error: 'Alert not found', code: 'NOT_FOUND' });
    return;
  }
  res.json({ alert: updated });
}));
