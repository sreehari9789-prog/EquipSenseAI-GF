import { Router } from 'express';
import { z } from 'zod';
import { repo } from '../db/repository.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { asyncHandler, validateBody } from '../middleware/validate.js';
import { telemetrySimulator } from '../services/simulator.js';

export const telemetryRouter = Router();

const simulateFaultSchema = z.object({
  equipmentId: z.string().trim().min(1),
  faultType: z
    .enum(['bearing_failure', 'hydraulic_overheat', 'cavitation', 'compressor_overtemp'])
    .default('bearing_failure'),
});

telemetryRouter.get('/stream', asyncHandler(async (req, res) => {
  const equipmentId = typeof req.query.equipmentId === 'string' && req.query.equipmentId.trim()
    ? req.query.equipmentId.trim()
    : undefined;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  // Send immediate snapshot
  const list = await repo.listEquipment();
  const initial = equipmentId ? list.filter(e => e.id === equipmentId) : list;
  res.write(`retry: 4000\n`);
  res.write(`event: snapshot\ndata: ${JSON.stringify({ equipment: initial, timestamp: new Date().toISOString() })}\n\n`);

  // On Vercel serverless functions, avoid long-lived open sockets that trigger 504 timeouts; EventSource reconnects on retry interval
  if (process.env.VERCEL) {
    res.end();
    return;
  }

  const onTelemetry = (payload: any) => {
    if (equipmentId && payload?.equipment?.id !== equipmentId) return;
    res.write(`event: telemetry\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  telemetrySimulator.on('telemetry', onTelemetry);
  const keepAlive = setInterval(() => {
    res.write(`: heartbeat ${Date.now()}\n\n`);
  }, 15000);

  req.on('close', () => {
    clearInterval(keepAlive);
    telemetrySimulator.off('telemetry', onTelemetry);
    res.end();
  });
}));

telemetryRouter.get('/history/:equipmentId', asyncHandler(async (req, res) => {
  const eq = await repo.findEquipment(req.params.equipmentId);
  if (!eq) {
    res.status(404).json({ error: 'Equipment not found', code: 'NOT_FOUND' });
    return;
  }
  const limit = Math.min(200, Math.max(10, Number(req.query.limit) || 60));
  const readings = await repo.getTelemetryHistory(eq.id, limit);
  res.json({ equipment: eq, readings });
}));

telemetryRouter.post(
  '/simulate-fault',
  requireAuth,
  validateBody(simulateFaultSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { equipmentId, faultType } = req.body as z.infer<typeof simulateFaultSchema>;
    const result = await telemetrySimulator.injectFault(equipmentId, faultType);
    await repo.logAudit({
      user_id: req.user?.id || null,
      user_role: req.user?.role || null,
      action: 'FAULT_SIMULATED',
      entity_type: 'equipment',
      entity_id: equipmentId,
      details: { faultType, status: result.equipment.status },
    });
    res.json(result);
  }),
);

telemetryRouter.post('/reset/:equipmentId', requireAuth, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const eq = await telemetrySimulator.resetEquipment(req.params.equipmentId);
  res.json({ equipment: eq });
}));
