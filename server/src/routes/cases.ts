import { Router } from 'express';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { repo } from '../db/repository.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { visionUpload } from '../middleware/upload.js';
import { asyncHandler, validateBody } from '../middleware/validate.js';
import {
  approveCaseSchedule,
  compileCaseReport,
  computeCaseParts,
  computeCaseSchedule,
  confirmCaseParts,
  createNewCase,
  diagnoseCase,
  extractCaseTranscript,
  FLOW_STEPS,
  getPhotoTipsForEquipment,
  markDownstreamStale,
  renderCasePdf,
} from '../services/cases.js';
import { CaseImageRecord, FlowStep, PublicUser } from '../types.js';
import { sanitizeInput } from '../utils/sanitize.js';

export const casesRouter = Router();
casesRouter.use(requireAuth);

const flowStepEnum = z.enum(['copilot', 'image', 'diagnosis', 'schedule', 'parts', 'report']);

const createCaseSchema = z.object({
  language: z.enum(['en', 'hi', 'ta']).default('en'),
  equipmentId: z.string().trim().optional(),
});

const patchCaseSchema = z.object({
  currentStep: flowStepEnum.optional(),
  completedSteps: z.array(flowStepEnum).optional(),
  staleSteps: z.array(flowStepEnum).optional(),
  status: z.enum(['open', 'in_progress', 'completed']).optional(),
  language: z.enum(['en', 'hi', 'ta']).optional(),
  equipmentId: z.string().trim().optional(),
  symptoms: z.array(z.string().trim().min(1)).max(12).optional(),
  urgency: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  invalidateFromStep: flowStepEnum.optional(),
  timelineNote: z.string().trim().max(400).optional(),
});

const extractSchema = z.object({
  transcript: z.string().trim().min(2).max(3000),
  language: z.enum(['en', 'hi', 'ta']).optional(),
  equipmentId: z.string().trim().optional(),
});

const diagnoseCaseSchema = z.object({
  checkedChecklistItems: z.array(z.string().trim()).max(20).optional(),
  symptoms: z.string().trim().max(2000).optional(),
});

const scheduleApproveSchema = z.object({
  recommendedDate: z.string().trim().min(8).max(20).optional(),
  signLoto: z.boolean().optional(),
  lotoSteps: z.array(z.object({ step: z.string().min(1), verified: z.boolean() })).optional(),
  ppeItems: z.array(z.object({ item: z.string().min(1), checked: z.boolean() })).optional(),
  zeroEnergyVerified: z.boolean().optional(),
});

const partsConfirmSchema = z.object({
  parts: z.array(
    z.object({
      id: z.string().optional(),
      part_id: z.string().trim().min(1),
      qty: z.number().int().min(1).max(200),
      selected: z.boolean().optional(),
    }),
  ).min(0),
  createPurchaseRequest: z.boolean().optional(),
});

const imageNoteSchema = z.object({
  notes: z.string().trim().max(500),
});

async function getAuthorizedCase(id: string, user: PublicUser) {
  const existing = await repo.findCaseById(id);
  if (!existing) {
    throw Object.assign(new Error('Maintenance case not found.'), { status: 404, code: 'NOT_FOUND' });
  }
  if (user.role !== 'admin' && existing.user_id !== user.id) {
    throw Object.assign(new Error('Forbidden: you can only access your own cases.'), { status: 403, code: 'FORBIDDEN' });
  }
  return existing;
}

casesRouter.get('/', asyncHandler(async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const cases = await repo.listCases(user.id, user.role === 'admin');
  res.json({ cases });
}));

casesRouter.post('/', validateBody(createCaseSchema), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const body = req.body as z.infer<typeof createCaseSchema>;
  const created = await createNewCase(req.user!, body);
  res.status(201).json({ case: created, photoTips: getPhotoTipsForEquipment(created.equipment?.type) });
}));

casesRouter.get('/:id', asyncHandler(async (req: AuthenticatedRequest, res) => {
  const found = await getAuthorizedCase(req.params.id, req.user!);
  res.json({ case: found, photoTips: getPhotoTipsForEquipment(found.equipment?.type) });
}));

casesRouter.patch('/:id', validateBody(patchCaseSchema), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const existing = await getAuthorizedCase(req.params.id, req.user!);
  const body = req.body as z.infer<typeof patchCaseSchema>;
  const updated = { ...existing };

  if (body.language) updated.language = body.language;
  if (body.status) updated.status = body.status;
  if (body.urgency) updated.urgency = body.urgency;
  if (body.currentStep) updated.currentStep = body.currentStep;
  if (body.completedSteps) updated.completedSteps = body.completedSteps;
  if (body.staleSteps) updated.staleSteps = body.staleSteps;

  if (body.equipmentId && body.equipmentId !== existing.equipment?.id) {
    const eq = await repo.findEquipment(body.equipmentId);
    if (!eq) {
      res.status(404).json({ error: 'Selected equipment not found.', code: 'NOT_FOUND' });
      return;
    }
    updated.equipment = { id: eq.id, name: eq.name, type: eq.type, status: eq.status, location: eq.location };
    if (eq.status === 'critical') updated.urgency = 'critical';
    const done = new Set(updated.completedSteps);
    if (updated.transcript.length > 0) done.add('copilot');
    updated.completedSteps = Array.from(done);
    markDownstreamStale(updated, 'copilot');
  }

  if (body.symptoms) {
    updated.symptoms = body.symptoms.map(s => sanitizeInput(s).safeText);
    markDownstreamStale(updated, 'copilot');
  }

  if (body.invalidateFromStep) {
    markDownstreamStale(updated, body.invalidateFromStep as FlowStep);
  }

  if (body.timelineNote) {
    updated.timeline = [
      ...updated.timeline,
      {
        id: `EVT-${randomUUID().slice(0, 8)}`,
        step: updated.currentStep,
        action: 'CASE_UPDATED',
        summary: sanitizeInput(body.timelineNote).safeText,
        timestamp: new Date().toISOString(),
      },
    ];
  }

  const saved = await repo.saveCase(updated);
  res.json({ case: saved, photoTips: getPhotoTipsForEquipment(saved.equipment?.type) });
}));

casesRouter.post('/:id/extract', validateBody(extractSchema), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const existing = await getAuthorizedCase(req.params.id, req.user!);
  const body = req.body as z.infer<typeof extractSchema>;
  const result = await extractCaseTranscript(
    existing,
    {
      transcript: sanitizeInput(body.transcript).safeText,
      language: body.language,
      equipmentId: body.equipmentId,
    },
    req.user!,
  );
  res.json(result);
}));

casesRouter.post('/:id/images', visionUpload.array('images', 6), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const existing = await getAuthorizedCase(req.params.id, req.user!);
  const files = (req.files as Express.Multer.File[] | undefined) || [];
  if (files.length === 0) {
    res.status(400).json({ error: 'Attach at least one valid PNG, JPG, JPEG, or WEBP photo.', code: 'NO_FILES' });
    return;
  }

  let perFileNotes: string[] = [];
  if (typeof req.body?.notesJson === 'string') {
    try {
      const parsed = JSON.parse(req.body.notesJson);
      if (Array.isArray(parsed)) perFileNotes = parsed.map(x => sanitizeInput(String(x || '')).safeText);
    } catch {
      // ignore invalid JSON notesJson
    }
  }
  const sharedNote = typeof req.body?.notes === 'string' ? sanitizeInput(req.body.notes).safeText : '';

  const now = new Date().toISOString();
  const records: CaseImageRecord[] = files.map((f, idx) => ({
    id: `IMG-${randomUUID().slice(0, 8)}`,
    case_id: existing.id,
    url: `/uploads/${f.filename}`,
    thumb: `/uploads/${f.filename}`,
    notes: perFileNotes[idx] || sharedNote,
    mime_type: f.mimetype,
    size_bytes: f.size,
    uploaded_at: now,
  }));

  await repo.addCaseImages(existing.id, records);

  const refreshed = (await repo.findCaseById(existing.id))!;
  const done = new Set(refreshed.completedSteps);
  done.add('image');
  refreshed.completedSteps = Array.from(done);
  refreshed.staleSteps = refreshed.staleSteps.filter(s => s !== 'image');
  markDownstreamStale(refreshed, 'image');
  refreshed.timeline = [
    ...refreshed.timeline,
    {
      id: `EVT-${randomUUID().slice(0, 8)}`,
      step: 'image',
      action: 'IMAGES_UPLOADED',
      summary: `Uploaded ${records.length} inspection photo(s).`,
      timestamp: now,
    },
  ];
  const saved = await repo.saveCase(refreshed);
  res.status(201).json({ case: saved, uploadedImages: records, photoTips: getPhotoTipsForEquipment(saved.equipment?.type) });
}));

casesRouter.patch('/:id/images/:imageId', validateBody(imageNoteSchema), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const existing = await getAuthorizedCase(req.params.id, req.user!);
  const { notes } = req.body as z.infer<typeof imageNoteSchema>;
  await repo.updateCaseImageNote(existing.id, req.params.imageId, sanitizeInput(notes).safeText);
  const refreshed = (await repo.findCaseById(existing.id))!;
  markDownstreamStale(refreshed, 'image');
  const saved = await repo.saveCase(refreshed);
  res.json({ case: saved });
}));

casesRouter.delete('/:id/images/:imageId', asyncHandler(async (req: AuthenticatedRequest, res) => {
  const existing = await getAuthorizedCase(req.params.id, req.user!);
  await repo.deleteCaseImage(existing.id, req.params.imageId);
  const refreshed = (await repo.findCaseById(existing.id))!;
  markDownstreamStale(refreshed, 'image');
  const saved = await repo.saveCase(refreshed);
  res.json({ case: saved });
}));

casesRouter.post('/:id/diagnose', validateBody(diagnoseCaseSchema), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const existing = await getAuthorizedCase(req.params.id, req.user!);
  const body = req.body as z.infer<typeof diagnoseCaseSchema>;
  const result = await diagnoseCase(existing, {
    checkedChecklistItems: body.checkedChecklistItems,
    symptoms: body.symptoms ? sanitizeInput(body.symptoms).safeText : undefined,
  });
  res.json(result);
}));

casesRouter.get('/:id/schedule', asyncHandler(async (req: AuthenticatedRequest, res) => {
  const existing = await getAuthorizedCase(req.params.id, req.user!);
  const result = await computeCaseSchedule(existing);
  res.json(result);
}));

casesRouter.post('/:id/schedule', validateBody(scheduleApproveSchema), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const existing = await getAuthorizedCase(req.params.id, req.user!);
  const body = req.body as z.infer<typeof scheduleApproveSchema>;
  const result = await approveCaseSchedule(existing, body, req.user!);
  res.status(201).json(result);
}));

casesRouter.get('/:id/parts', asyncHandler(async (req: AuthenticatedRequest, res) => {
  const existing = await getAuthorizedCase(req.params.id, req.user!);
  const result = await computeCaseParts(existing);
  res.json(result);
}));

casesRouter.post('/:id/parts', validateBody(partsConfirmSchema), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const existing = await getAuthorizedCase(req.params.id, req.user!);
  const body = req.body as z.infer<typeof partsConfirmSchema>;
  const result = await confirmCaseParts(existing, body, req.user!);
  res.json(result);
}));

casesRouter.post('/:id/report', asyncHandler(async (req: AuthenticatedRequest, res) => {
  const existing = await getAuthorizedCase(req.params.id, req.user!);
  const result = await compileCaseReport(existing, req.user!);
  res.status(201).json(result);
}));

casesRouter.get('/:id/report/pdf', asyncHandler(async (req: AuthenticatedRequest, res) => {
  const existing = await getAuthorizedCase(req.params.id, req.user!);
  const pdf = await renderCasePdf(existing);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${existing.id}-report.pdf"`);
  res.send(pdf);
}));

casesRouter.get('/:id/report/markdown', asyncHandler(async (req: AuthenticatedRequest, res) => {
  const existing = await getAuthorizedCase(req.params.id, req.user!);
  if (!existing.report?.id) {
    res.status(404).json({ error: 'Report not generated yet.', code: 'NOT_FOUND' });
    return;
  }
  const rep = await repo.findReport(existing.report.id);
  if (!rep) {
    res.status(404).json({ error: 'Report not found.', code: 'NOT_FOUND' });
    return;
  }
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${existing.id}-report.md"`);
  res.send(rep.content);
}));

export { FLOW_STEPS };
