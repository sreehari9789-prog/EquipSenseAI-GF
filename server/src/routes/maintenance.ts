import { Router } from 'express';
import { z } from 'zod';
import { repo } from '../db/repository.js';
import { getDbMode } from '../db/pool.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { chatRateLimiter } from '../middleware/rateLimit.js';
import { visionUpload } from '../middleware/upload.js';
import { asyncHandler, validateBody } from '../middleware/validate.js';
import { runCopilot } from '../services/copilot.js';
import { diagnoseEquipmentFault, inspectFaultPhoto } from '../services/diagnosis.js';
import { renderReportPdfBuffer } from '../services/pdf.js';
import { generateEquipmentReport, generateShiftHandoverReport } from '../services/reports.js';
import { estimateRul } from '../services/rul.js';
import { createScheduledWorkOrder, getPredictiveSchedule } from '../services/scheduler.js';
import { sanitizeInput } from '../utils/sanitize.js';

export const maintenanceRouter = Router();

const chatSchema = z.object({
  question: z.string().trim().min(2).max(2000),
  equipmentId: z.string().trim().optional(),
  sessionId: z.string().trim().optional(),
  language: z.enum(['en', 'hi', 'ta']).default('en'),
});

const diagnosisSchema = z.object({
  equipmentId: z.string().trim().min(1),
  symptoms: z.string().trim().min(3).max(2000),
});

const scheduleCreateSchema = z.object({
  equipmentId: z.string().trim().min(1),
  title: z.string().trim().max(220).optional(),
  details: z.string().trim().max(2000).optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  steps: z.array(z.string().trim().min(3)).max(12).optional(),
  faultCategory: z.string().trim().max(80).optional(),
});

const woStatusSchema = z.object({
  status: z.enum(['scheduled', 'in_progress', 'completed']),
});

const woStepSchema = z.object({
  completed: z.boolean(),
});

const reportSchema = z.object({
  equipmentId: z.string().trim().min(1),
  reportType: z.string().trim().min(2).max(80).default('Condition assessment'),
});

const handoverSchema = z.object({
  notes: z.string().trim().max(2000).default(''),
});

const reorderSchema = z.object({
  quantity: z.number().int().min(1).max(500).default(2),
});

// ---- DASHBOARD & EQUIPMENT ----
maintenanceRouter.get('/dashboard', asyncHandler(async (_req, res) => {
  const [equipment, workOrders, recentReports, alerts, kbChunks] = await Promise.all([
    repo.listEquipment(),
    repo.listWorkOrders(),
    repo.listReports(),
    repo.listAlerts(),
    repo.countKbChunks(),
  ]);

  res.json({
    equipment,
    workOrders,
    recentReports: recentReports.slice(0, 8),
    activeAlerts: alerts.filter(a => a.status === 'active'),
    metrics: {
      totalEquipment: equipment.length,
      healthyEquipment: equipment.filter(e => e.status === 'healthy').length,
      attentionRequired: equipment.filter(e => e.status === 'warning').length,
      criticalEquipment: equipment.filter(e => e.status === 'critical').length,
      openWorkOrders: workOrders.filter(w => w.status !== 'completed').length,
      activeAlerts: alerts.filter(a => a.status === 'active').length,
      kbChunks,
    },
    database: getDbMode(),
  });
}));

maintenanceRouter.get('/equipment', asyncHandler(async (_req, res) => {
  const equipment = await repo.listEquipment();
  res.json({ equipment });
}));

maintenanceRouter.get('/equipment/:id', asyncHandler(async (req, res) => {
  const equipment = await repo.findEquipment(req.params.id);
  if (!equipment) {
    res.status(404).json({ error: 'Equipment was not found', code: 'NOT_FOUND' });
    return;
  }

  const [rul, history, workOrders, allParts, alerts] = await Promise.all([
    estimateRul(equipment.id),
    repo.getTelemetryHistory(equipment.id, 60),
    repo.listWorkOrders(equipment.id),
    repo.listParts(),
    repo.listAlerts(),
  ]);

  // Recurring fault detection in last 90 days
  const cutoff90 = Date.now() - 90 * 86400000;
  const faultCounts = new Map<string, number>();
  for (const wo of workOrders) {
    if (new Date(wo.created_at).getTime() >= cutoff90 && wo.fault_category) {
      faultCounts.set(wo.fault_category, (faultCounts.get(wo.fault_category) || 0) + 1);
    }
  }
  const recurringFaults = Array.from(faultCounts.entries())
    .filter(([, count]) => count >= 2)
    .map(([category, count]) => ({
      category,
      count,
      windowDays: 90,
      message: `This fault ("${category}") occurred ${count} times in 90 days.`,
    }));

  res.json({
    equipment,
    rul,
    history,
    workOrders,
    recurringFaults,
    compatibleParts: allParts.filter(p => p.compatible_type === equipment.type),
    alerts: alerts.filter(a => a.equipment_id === equipment.id),
  });
}));

// ---- COPILOT CHAT & STREAMING ----
maintenanceRouter.post(
  '/chat',
  requireAuth,
  chatRateLimiter,
  validateBody(chatSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof chatSchema>;
    if (body.equipmentId && !(await repo.findEquipment(body.equipmentId))) {
      res.status(404).json({ error: 'Equipment was not found', code: 'NOT_FOUND' });
      return;
    }

    const safeQuestion = sanitizeInput(body.question).safeText;
    const result = await runCopilot({
      question: safeQuestion,
      equipmentId: body.equipmentId,
      sessionId: body.sessionId,
      userId: req.user?.id,
      language: body.language,
    });

    res.json({
      ...result,
      sources: result.citations.map(c => ({
        id: c.docId,
        title: c.docTitle,
        section: c.section,
        anchor: c.anchor,
        citationId: c.id,
      })),
    });
  }),
);

maintenanceRouter.get('/chat/sessions/:sessionId', asyncHandler(async (req, res) => {
  const messages = await repo.getRecentChatMessages(req.params.sessionId, 12);
  res.json({ sessionId: req.params.sessionId, messages });
}));

maintenanceRouter.post(
  '/chat/stream',
  requireAuth,
  chatRateLimiter,
  validateBody(chatSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof chatSchema>;
    if (body.equipmentId && !(await repo.findEquipment(body.equipmentId))) {
      res.status(404).json({ error: 'Equipment was not found', code: 'NOT_FOUND' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      sendEvent('status', { phase: 'retrieving', message: 'Searching manuals and safety guides...' });
      const safeQuestion = sanitizeInput(body.question).safeText;
      const result = await runCopilot({
        question: safeQuestion,
        equipmentId: body.equipmentId,
        sessionId: body.sessionId,
        userId: req.user?.id,
        language: body.language,
      });

      sendEvent('citations', {
        citations: result.citations,
        warnings: result.warnings,
        confidence: result.confidence,
        mode: result.mode,
      });

      // Stream tokens smoothly for responsive UI
      const words = result.answer.split(/(\s+)/);
      const chunkSize = 6;
      for (let i = 0; i < words.length; i += chunkSize) {
        const token = words.slice(i, i + chunkSize).join('');
        sendEvent('token', { token });
      }

      sendEvent('done', {
        ...result,
        sources: result.citations.map(c => ({
          id: c.docId,
          title: c.docTitle,
          section: c.section,
          anchor: c.anchor,
          citationId: c.id,
        })),
      });
    } catch (err: any) {
      sendEvent('error', { error: err?.message || 'Copilot streaming failed' });
    } finally {
      res.end();
    }
  }),
);

// ---- DIAGNOSIS & VISION PHOTO INSPECTION ----
maintenanceRouter.post(
  '/diagnosis',
  requireAuth,
  validateBody(diagnosisSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof diagnosisSchema>;
    const safeSymptoms = sanitizeInput(body.symptoms).safeText;
    const result = await diagnoseEquipmentFault(body.equipmentId, safeSymptoms);
    await repo.logAudit({
      user_id: req.user?.id || null,
      user_role: req.user?.role || null,
      action: 'FAULT_DIAGNOSIS_RUN',
      entity_type: 'equipment',
      entity_id: body.equipmentId,
      details: { mode: result.mode, severity: result.likelySeverity },
    });
    res.json(result);
  }),
);

maintenanceRouter.post(
  '/vision',
  requireAuth,
  visionUpload.single('image'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const equipmentId = typeof req.body.equipmentId === 'string' ? req.body.equipmentId.trim() : '';
    const notes = typeof req.body.notes === 'string' ? sanitizeInput(req.body.notes).safeText : '';
    if (!equipmentId) {
      res.status(400).json({ error: 'equipmentId is required', code: 'VALIDATION_ERROR' });
      return;
    }

    const result = await inspectFaultPhoto(
      equipmentId,
      req.file?.path || null,
      req.file?.mimetype || null,
      notes,
    );
    res.json(result);
  }),
);

// ---- RUL ----
maintenanceRouter.get('/rul/:equipmentId', asyncHandler(async (req, res) => {
  const rul = await estimateRul(req.params.equipmentId);
  res.json(rul);
}));

// ---- SCHEDULE & WORK ORDERS ----
maintenanceRouter.get('/schedule', asyncHandler(async (_req, res) => {
  const recommendations = await getPredictiveSchedule();
  res.json({ recommendations });
}));

maintenanceRouter.post(
  '/schedule',
  requireAuth,
  validateBody(scheduleCreateSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof scheduleCreateSchema>;
    const created = await createScheduledWorkOrder({
      ...body,
      createdBy: req.user?.name || 'Technician',
    });
    await repo.logAudit({
      user_id: req.user?.id || null,
      user_role: req.user?.role || null,
      action: 'WORK_ORDER_CREATED',
      entity_type: 'work_order',
      entity_id: created.workOrder.id,
      details: { equipment_id: body.equipmentId, priority: created.workOrder.priority },
    });
    res.status(201).json(created);
  }),
);

maintenanceRouter.get('/work-orders', asyncHandler(async (req, res) => {
  const equipmentId = typeof req.query.equipmentId === 'string' ? req.query.equipmentId : undefined;
  const workOrders = await repo.listWorkOrders(equipmentId);
  const withSteps = await Promise.all(
    workOrders.map(async wo => ({
      ...wo,
      steps: await repo.getWorkOrderSteps(wo.id),
    })),
  );
  res.json({ workOrders: withSteps });
}));

maintenanceRouter.get('/work-orders/:id', asyncHandler(async (req, res) => {
  const wo = await repo.findWorkOrder(req.params.id);
  if (!wo) {
    res.status(404).json({ error: 'Work order not found', code: 'NOT_FOUND' });
    return;
  }
  const steps = await repo.getWorkOrderSteps(wo.id);
  res.json({ workOrder: wo, steps });
}));

maintenanceRouter.patch(
  '/work-orders/:id/status',
  requireAuth,
  validateBody(woStatusSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const wo = await repo.findWorkOrder(req.params.id);
    if (!wo) {
      res.status(404).json({ error: 'Work order not found', code: 'NOT_FOUND' });
      return;
    }

    const { status } = req.body as z.infer<typeof woStatusSchema>;

    // SMART LOTO SAFETY GATE: cannot move to in_progress without signed safety checklist!
    if (status === 'in_progress' && !wo.safety_signed_off) {
      res.status(409).json({
        error: 'Safety Gate Blocked: Complete and sign the LOTO & Zero-Energy checklist in Safety Center before moving this work order to In Progress.',
        code: 'SAFETY_GATE_LOCKED',
        workOrderId: wo.id,
        equipmentId: wo.equipment_id,
      });
      return;
    }

    const updated = await repo.saveWorkOrder({
      ...wo,
      status,
      completed_at: status === 'completed' ? new Date().toISOString() : wo.completed_at,
    });

    await repo.logAudit({
      user_id: req.user?.id || null,
      user_role: req.user?.role || null,
      action: 'WORK_ORDER_STATUS_UPDATED',
      entity_type: 'work_order',
      entity_id: wo.id,
      details: { from: wo.status, to: status },
    });

    res.json({ workOrder: updated });
  }),
);

maintenanceRouter.patch(
  '/work-orders/:id/steps/:stepId',
  requireAuth,
  validateBody(woStepSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const wo = await repo.findWorkOrder(req.params.id);
    if (!wo) {
      res.status(404).json({ error: 'Work order not found', code: 'NOT_FOUND' });
      return;
    }
    if (!wo.safety_signed_off) {
      res.status(409).json({
        error: 'Safety Gate Blocked: Sign LOTO checklist before executing repair wizard steps.',
        code: 'SAFETY_GATE_LOCKED',
      });
      return;
    }

    const steps = await repo.getWorkOrderSteps(wo.id);
    const idx = steps.findIndex(s => s.id === req.params.stepId);
    if (idx === -1) {
      res.status(404).json({ error: 'Work order step not found', code: 'NOT_FOUND' });
      return;
    }

    const { completed } = req.body as z.infer<typeof woStepSchema>;
    steps[idx] = {
      ...steps[idx],
      completed,
      completed_by: completed ? req.user?.name || 'Technician' : null,
      completed_at: completed ? new Date().toISOString() : null,
    };
    await repo.saveWorkOrderSteps(steps);
    res.json({ step: steps[idx], steps });
  }),
);

// ---- SPARE PARTS & AUTO-REORDER SUGGESTIONS ----
maintenanceRouter.get('/spares', asyncHandler(async (req, res) => {
  const equipmentId = typeof req.query.equipmentId === 'string' && req.query.equipmentId.trim()
    ? req.query.equipmentId.trim()
    : undefined;
  const equipment = equipmentId ? await repo.findEquipment(equipmentId) : undefined;
  if (equipmentId && !equipment) {
    res.status(404).json({ error: 'Equipment was not found', code: 'NOT_FOUND' });
    return;
  }

  const [parts, workOrders] = await Promise.all([repo.listParts(), repo.listWorkOrders()]);
  const openTypes = new Set(
    workOrders.filter(w => w.status !== 'completed').map(w => w.equipment_id),
  );
  const allEquipment = await repo.listEquipment();
  const eqTypeById = new Map(allEquipment.map(e => [e.id, e.type]));
  const typesWithOpenWo = new Set(Array.from(openTypes).map(id => eqTypeById.get(id)).filter(Boolean));

  const enriched = (equipment ? parts.filter(p => p.compatible_type === equipment.type) : parts).map(part => {
    const lowStock = part.stock <= part.min_stock;
    const neededForScheduledLongLead = typesWithOpenWo.has(part.compatible_type) && part.lead_time_days >= 4 && part.stock <= part.min_stock + 1;
    const reorderSuggested = lowStock || neededForScheduledLongLead;
    const suggestedQty = reorderSuggested ? Math.max(2, part.min_stock * 2 - part.stock) : 0;

    return {
      ...part,
      reorderSuggested,
      suggestedOrderQty: suggestedQty,
      reorderReason: lowStock
        ? `Stock (${part.stock}) at or below minimum (${part.min_stock})`
        : neededForScheduledLongLead
          ? `Open work order requires part with ${part.lead_time_days}-day lead time`
          : null,
      recommendation: reorderSuggested
        ? `Reorder ${suggestedQty} units (${part.lead_time_days}d lead)`
        : equipment && equipment.status === 'critical'
          ? 'Priority stock check for critical repair'
          : 'Compatible OEM spare in stock',
      matchScore: equipment
        ? equipment.status === 'critical' && part.stock > 0
          ? 96
          : part.stock > 0
            ? 86
            : 64
        : lowStock
          ? 90
          : 70,
    };
  });

  res.json({
    equipment,
    recommendations: enriched,
    reorderAlerts: enriched.filter(p => p.reorderSuggested),
  });
}));

maintenanceRouter.post(
  '/spares/:id/reorder',
  requireAuth,
  validateBody(reorderSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const parts = await repo.listParts();
    const part = parts.find(p => p.id === req.params.id);
    if (!part) {
      res.status(404).json({ error: 'Spare part not found', code: 'NOT_FOUND' });
      return;
    }

    const { quantity } = req.body as z.infer<typeof reorderSchema>;
    const poNumber = `PO-${Date.now().toString(36).toUpperCase()}`;
    const estimatedTotal = Number((quantity * Number(part.unit_cost)).toFixed(2));

    await repo.logAudit({
      user_id: req.user?.id || null,
      user_role: req.user?.role || null,
      action: 'SPARE_REORDER_REQUESTED',
      entity_type: 'part',
      entity_id: part.id,
      details: {
        poNumber,
        partNumber: part.part_number,
        quantity,
        estimatedTotal,
        supplier: part.supplier,
      },
    });

    res.status(201).json({
      poNumber,
      part,
      quantity,
      estimatedTotal,
      expectedLeadDays: part.lead_time_days,
      status: 'submitted',
    });
  }),
);

// ---- REPORTS & SHIFT HANDOVER & PDF ----
maintenanceRouter.post(
  '/reports/generate',
  requireAuth,
  validateBody(reportSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof reportSchema>;
    const result = await generateEquipmentReport(body.equipmentId, body.reportType, req.user?.name || 'Technician');
    res.status(201).json(result);
  }),
);

maintenanceRouter.post(
  '/reports/handover',
  requireAuth,
  validateBody(handoverSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof handoverSchema>;
    const report = await generateShiftHandoverReport(sanitizeInput(body.notes).safeText, req.user?.name || 'Shift Lead');
    res.status(201).json({ report });
  }),
);

maintenanceRouter.get('/reports', asyncHandler(async (_req, res) => {
  const reports = await repo.listReports();
  res.json({ reports });
}));

maintenanceRouter.get('/reports/:id/pdf', asyncHandler(async (req, res) => {
  const report = await repo.findReport(req.params.id);
  if (!report) {
    res.status(404).json({ error: 'Report not found', code: 'NOT_FOUND' });
    return;
  }
  const pdfBuffer = await renderReportPdfBuffer(report);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${report.id}.pdf"`);
  res.send(pdfBuffer);
}));
