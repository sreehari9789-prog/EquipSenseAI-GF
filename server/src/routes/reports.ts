import { Router } from 'express';
import { z } from 'zod';
import { repo } from '../db/repository.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, validateBody } from '../middleware/validate.js';
import { renderReportPdfBuffer } from '../services/pdf.js';

export const reportsRouter = Router();

const pdfPayloadSchema = z.object({
  id: z.string().trim().min(1).default('RPT-EXPORT'),
  equipment_id: z.string().trim().nullable().optional(),
  equipment_name: z.string().trim().optional(),
  report_type: z.string().trim().default('Condition assessment'),
  title: z.string().trim().min(1),
  content: z.string().trim().min(1),
  created_by: z.string().trim().nullable().optional(),
  created_at: z.string().trim().optional(),
});

reportsRouter.get('/', asyncHandler(async (_req, res) => {
  const reports = await repo.listReports();
  res.json({ reports });
}));

reportsRouter.get('/:id/pdf', asyncHandler(async (req, res) => {
  const report = await repo.findReport(req.params.id);
  if (!report) {
    res.status(404).json({ error: 'Report not found', code: 'NOT_FOUND' });
    return;
  }
  const pdf = await renderReportPdfBuffer(report);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${report.id}.pdf"`);
  res.send(pdf);
}));

reportsRouter.post(
  '/pdf',
  requireAuth,
  validateBody(pdfPayloadSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof pdfPayloadSchema>;
    const saved = await repo.findReport(body.id);
    const target = saved || {
      id: body.id,
      equipment_id: body.equipment_id ?? null,
      equipment_name: body.equipment_name || 'Plant Fleet',
      report_type: body.report_type,
      title: body.title,
      content: body.content,
      created_by: body.created_by ?? null,
      created_at: body.created_at || new Date().toISOString(),
    };
    const pdf = await renderReportPdfBuffer(target);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${target.id}.pdf"`);
    res.send(pdf);
  }),
);
