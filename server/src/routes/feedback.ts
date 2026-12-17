import { Router } from 'express';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { repo } from '../db/repository.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { asyncHandler, validateBody } from '../middleware/validate.js';

export const feedbackRouter = Router();

const feedbackSchema = z.object({
  messageId: z.string().trim().optional().nullable(),
  sessionId: z.string().trim().optional().nullable(),
  question: z.string().trim().min(1).max(2000),
  equipmentId: z.string().trim().optional().nullable(),
  rating: z.enum(['up', 'down']),
  confidence: z.number().min(0).max(1).default(0),
  comment: z.string().trim().max(500).optional().nullable(),
});

feedbackRouter.post(
  '/feedback',
  requireAuth,
  validateBody(feedbackSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof feedbackSchema>;
    const record = {
      id: `FB-${randomUUID().slice(0, 8)}`,
      message_id: body.messageId || null,
      session_id: body.sessionId || null,
      user_id: req.user?.id || null,
      question: body.question,
      equipment_id: body.equipmentId || null,
      rating: body.rating,
      confidence: body.confidence,
      comment: body.comment || null,
      created_at: new Date().toISOString(),
    };
    await repo.saveFeedback(record);
    res.status(201).json({ feedback: record });
  }),
);

feedbackRouter.get('/analytics/ai-quality', asyncHandler(async (_req, res) => {
  const [messages, feedbackList, kbDocs, kbChunks] = await Promise.all([
    repo.listAllChatMessages(200),
    repo.listFeedback(),
    repo.listKbDocuments(),
    repo.countKbChunks(),
  ]);

  const assistantMsgs = messages.filter(m => m.role === 'assistant');
  const userMsgs = messages.filter(m => m.role === 'user');
  const groundedCount = assistantMsgs.filter(m => !m.structured_json?.insufficientEvidence && (m.citations_json?.length || 0) > 0).length;
  const answerRate = assistantMsgs.length ? Number((groundedCount / assistantMsgs.length).toFixed(3)) : 1;
  const avgConfidence = assistantMsgs.length
    ? Number((assistantMsgs.reduce((s, m) => s + Number(m.confidence || 0), 0) / assistantMsgs.length).toFixed(3))
    : 0;

  const thumbsUp = feedbackList.filter(f => f.rating === 'up').length;
  const thumbsDown = feedbackList.filter(f => f.rating === 'down').length;

  const lowConfidenceQueries: { question: string; confidence: number; timestamp: string }[] = [];
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (msg.role === 'assistant' && (msg.confidence < 0.35 || msg.structured_json?.insufficientEvidence)) {
      const priorUser = messages.slice(i + 1).find(u => u.role === 'user' && u.session_id === msg.session_id);
      lowConfidenceQueries.push({
        question: priorUser?.content || 'Query without sufficient manual match',
        confidence: msg.confidence,
        timestamp: msg.created_at,
      });
    }
  }

  // Group top unanswered / negatively rated questions to suggest manuals to add
  const gapMap = new Map<string, number>();
  for (const q of lowConfidenceQueries) {
    gapMap.set(q.question, (gapMap.get(q.question) || 0) + 1);
  }
  for (const f of feedbackList.filter(x => x.rating === 'down')) {
    gapMap.set(f.question, (gapMap.get(f.question) || 0) + 1);
  }

  const topUnanswered = Array.from(gapMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([question, count]) => ({
      question,
      count,
      suggestedAction: 'Upload vendor manual or add troubleshooting playbook in Knowledge Library',
    }));

  res.json({
    summary: {
      totalQueries: userMsgs.length,
      totalResponses: assistantMsgs.length,
      groundedAnswerRate: answerRate,
      avgConfidence,
      thumbsUp,
      thumbsDown,
      satisfactionRate: thumbsUp + thumbsDown > 0 ? Number((thumbsUp / (thumbsUp + thumbsDown)).toFixed(3)) : 1,
      kbDocuments: kbDocs.length,
      kbChunks,
    },
    lowConfidenceQueries: lowConfidenceQueries.slice(0, 10),
    topUnanswered,
    recentFeedback: feedbackList.slice(0, 15),
  });
}));

feedbackRouter.get('/audit-logs', asyncHandler(async (_req, res) => {
  const logs = await repo.listAuditLogs(40);
  res.json({ logs });
}));
