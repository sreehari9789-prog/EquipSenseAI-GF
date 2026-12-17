import { Router } from 'express';
import { repo } from '../db/repository.js';
import { asyncHandler } from '../middleware/validate.js';
import { renderReportPdfBuffer } from '../services/pdf.js';

export const reportsRouter = Router();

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
