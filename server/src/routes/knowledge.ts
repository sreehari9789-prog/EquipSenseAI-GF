import { Router } from 'express';
import { repo } from '../db/repository.js';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.js';
import { knowledgeUpload } from '../middleware/upload.js';
import { asyncHandler } from '../middleware/validate.js';
import { ingestSingleMarkdown } from '../knowledge/ingest.js';
import { retrieveKnowledge } from '../knowledge/retriever.js';

export const knowledgeRouter = Router();

knowledgeRouter.get('/documents', asyncHandler(async (req, res) => {
  const typeFilter = typeof req.query.type === 'string' ? req.query.type : undefined;
  const eqFilter = typeof req.query.equipmentType === 'string' ? req.query.equipmentType : undefined;
  const docs = await repo.listKbDocuments();
  const filtered = docs.filter(d => (!typeFilter || d.doc_type === typeFilter) && (!eqFilter || d.equipment_type === eqFilter));
  res.json({
    documents: filtered.map(({ raw_content: _raw, ...meta }) => meta),
    total: filtered.length,
  });
}));

knowledgeRouter.get('/documents/:id', asyncHandler(async (req, res) => {
  const doc = await repo.findKbDocument(req.params.id);
  if (!doc) {
    res.status(404).json({ error: 'Knowledge document not found', code: 'NOT_FOUND' });
    return;
  }
  const chunks = (await repo.listKbChunks()).filter(c => c.doc_id === doc.id);
  res.json({ document: doc, chunks });
}));

knowledgeRouter.get('/search', asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const equipmentType = typeof req.query.equipmentType === 'string' && req.query.equipmentType !== 'all'
    ? req.query.equipmentType
    : undefined;

  if (!q) {
    res.status(400).json({ error: 'Query parameter q is required', code: 'VALIDATION_ERROR' });
    return;
  }

  const result = await retrieveKnowledge(q, equipmentType, 8);
  res.json({
    query: q,
    confidence: result.confidence,
    belowThreshold: result.belowThreshold,
    retrievalMode: result.retrievalMode,
    results: result.chunks.map((c, idx) => ({
      citationId: `S${idx + 1}`,
      chunkId: c.chunk.id,
      docId: c.chunk.doc_id,
      docTitle: c.docTitle,
      section: c.chunk.section,
      anchor: c.chunk.anchor,
      equipmentType: c.chunk.equipment_type,
      docType: c.chunk.doc_type,
      bm25Score: c.bm25Score,
      vectorScore: c.vectorScore,
      hybridScore: c.hybridScore,
      excerpt: c.chunk.content,
    })),
  });
}));

function extractPrintablePdfText(buffer: Buffer): string {
  // Lightweight safe fallback text extraction for simple text PDFs without risky binary execution
  const latin = buffer.toString('latin1');
  const matches = latin.match(/\(([^()]{3,200})\)/g) || [];
  const extracted = matches
    .map(m => m.slice(1, -1).replace(/\\[rn]/g, ' ').replace(/[^\x20-\x7E]/g, ' '))
    .filter(s => /[a-zA-Z]{2,}/.test(s))
    .join('\n');
  if (extracted.trim().length >= 40) return extracted;
  return buffer.toString('utf-8').replace(/[^\x09\x0A\x0D\x20-\x7E]/g, ' ').trim();
}

knowledgeRouter.post(
  '/upload',
  requireAuth,
  requireRole('admin'),
  knowledgeUpload.single('file'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const docType = typeof req.body.type === 'string' ? req.body.type.trim() : 'manual';
    const equipmentType = typeof req.body.equipmentType === 'string' ? req.body.equipmentType.trim() : 'all';
    const model = typeof req.body.model === 'string' ? req.body.model.trim() : 'Uploaded OEM';

    let rawContent = typeof req.body.content === 'string' ? req.body.content.trim() : '';
    let filename = 'uploaded-manual.md';

    if (req.file) {
      filename = req.file.originalname;
      if (filename.toLowerCase().endsWith('.pdf')) {
        rawContent = extractPrintablePdfText(req.file.buffer);
      } else {
        rawContent = req.file.buffer.toString('utf-8');
      }
    }

    if (!rawContent || rawContent.length < 20) {
      res.status(400).json({ error: 'Provide a .md, .txt, or .pdf file or Markdown content (min 20 chars).', code: 'VALIDATION_ERROR' });
      return;
    }

    const docId = `kb-upload-${Date.now().toString(36)}`;
    const result = await ingestSingleMarkdown(rawContent, `uploads/${filename}`, {
      id: docId,
      title: title || filename.replace(/\.(md|txt|pdf)$/i, ''),
      type: docType,
      equipmentType,
      model,
      version: '1.0-uploaded',
      tags: ['uploaded', equipmentType, docType],
    });

    await repo.logAudit({
      user_id: req.user?.id || null,
      user_role: req.user?.role || null,
      action: 'KB_DOCUMENT_UPLOADED',
      entity_type: 'kb_document',
      entity_id: result.doc.id,
      details: { title: result.doc.title, chunkCount: result.chunkCount },
    });

    res.status(201).json({
      document: { ...result.doc, raw_content: undefined },
      chunkCount: result.chunkCount,
    });
  }),
);
