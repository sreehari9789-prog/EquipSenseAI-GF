import OpenAI from 'openai';
import { randomUUID } from 'crypto';
import { config } from '../config.js';
import { repo } from '../db/repository.js';
import { CopilotStructuredResponse, Equipment } from '../types.js';
import { retrieveKnowledge, RetrievedChunk } from '../knowledge/retriever.js';
import { buildCopilotUserPrompt, COPILOT_SYSTEM_PROMPT } from '../knowledge/prompts.js';
import {
  buildRefusalResponse,
  extractCitations,
  extractSafetyWarnings,
  finalizeGroundedResponse,
  VERIFICATION_FOOTER,
} from '../knowledge/guardrails.js';
import { tokenize } from '../knowledge/bm25.js';

let openaiClient: OpenAI | null = null;
function getOpenAI(): OpenAI | null {
  if (!config.openai.isConfigured) return null;
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: config.openai.apiKey });
  }
  return openaiClient;
}

function buildExtractiveLocalAnswer(
  question: string,
  chunks: RetrievedChunk[],
  confidence: number,
  equipment: Equipment | undefined,
  language: string,
): CopilotStructuredResponse {
  const warnings = extractSafetyWarnings(chunks);
  const citations = extractCitations(chunks);
  const queryTerms = new Set(tokenize(question));

  const rankedSentences: { text: string; tag: string; score: number }[] = [];
  const extractedSteps: string[] = [];
  const seenSent = new Set<string>();

  chunks.forEach((c, idx) => {
    const tag = `S${idx + 1}`;
    const bodyLines = c.chunk.content.split('\n').slice(1).join('\n');
    const lines = bodyLines.split(/\n+/);

    for (const line of lines) {
      const trimmed = line.replace(/^[-*]\s+/, '').trim();
      if (!trimmed || trimmed.startsWith('|') || trimmed.startsWith('---')) continue;

      const stepMatch = trimmed.match(/^\d+\.\s+(.+)$/);
      if (stepMatch && extractedSteps.length < 6) {
        extractedSteps.push(`${stepMatch[1]} [${tag}]`);
      }

      const sentences = trimmed.split(/(?<=[.!?])\s+/);
      for (const s of sentences) {
        const clean = s.trim();
        if (clean.length < 20 || seenSent.has(clean)) continue;
        seenSent.add(clean);
        const sTokens = tokenize(clean);
        const overlap = sTokens.filter(t => queryTerms.has(t)).length;
        rankedSentences.push({
          text: `${clean} [${tag}]`,
          tag,
          score: overlap * 2 + c.hybridScore,
        });
      }
    }
  });

  rankedSentences.sort((a, b) => b.score - a.score);
  const topLines = rankedSentences.slice(0, 4).map(r => r.text);

  const langPrefix =
    language === 'hi'
      ? '**Local knowledge mode (हिन्दी सारांश / English technical manual excerpts):** सुरक्षा चेतावनी पहले देखें।\n\n'
      : language === 'ta'
        ? '**Local knowledge mode (தமிழ் சுருக்கம் / English technical manual excerpts):** பாதுகாப்பு எச்சரிக்கையை முதலில் பார்க்கவும்.\n\n'
        : '**Local knowledge mode:** ';

  const eqSummary = equipment
    ? `Asset context — **${equipment.name}** (${equipment.id}): status **${equipment.status}**, health ${equipment.health_score}/100, vibration ${equipment.vibration_mm_s} mm/s, temperature ${equipment.temperature_c}°C.\n\n`
    : '';

  const safetyHeader = warnings.length
    ? `**Safety Warnings First:**\n${warnings.map(w => `- ${w}`).join('\n')}\n\n`
    : '';

  const body =
    topLines.length > 0
      ? `**Grounded Guidance from Manuals:**\n${topLines.map(l => `- ${l}`).join('\n')}`
      : `**Grounded Guidance from Manuals:**\n- ${chunks[0]?.chunk.content.split('\n').slice(1).join(' ').slice(0, 320)} [S1]`;

  const steps =
    extractedSteps.length > 0
      ? extractedSteps
      : topLines.slice(0, 3);

  return {
    answer: `${langPrefix}${eqSummary}${safetyHeader}${body}\n\n${VERIFICATION_FOOTER}`,
    steps,
    warnings,
    citations,
    confidence: Number(confidence.toFixed(3)),
    followUps: [
      equipment ? `What spare parts are compatible with ${equipment.name}?` : 'Show LOTO isolation steps',
      'What are the vibration and temperature shutdown thresholds?',
    ],
    mode: 'local-knowledge',
    grounded: true,
    insufficientEvidence: false,
  };
}

export async function runCopilot(params: {
  question: string;
  equipmentId?: string;
  sessionId?: string;
  userId?: string;
  language?: string;
}): Promise<CopilotStructuredResponse> {
  const language = params.language || 'en';
  const sessionId = params.sessionId || `sess-${randomUUID().slice(0, 10)}`;
  const userId = params.userId || 'usr-tech-1';
  const equipment = params.equipmentId ? await repo.findEquipment(params.equipmentId) : undefined;

  await repo.ensureChatSession(sessionId, userId, equipment?.id || null, language);
  const recentHistory = await repo.getRecentChatMessages(sessionId, 6);

  const userMsgId = `msg-${randomUUID().slice(0, 10)}`;
  await repo.saveChatMessage({
    id: userMsgId,
    session_id: sessionId,
    role: 'user',
    content: params.question,
    structured_json: null,
    citations_json: [],
    confidence: 1,
    mode: 'user',
    created_at: new Date().toISOString(),
  });

  // Retrieval with equipmentType metadata filter + global safety docs
  const retrieval = await retrieveKnowledge(params.question, equipment?.type, 5);
  const ai = getOpenAI();
  const mode: 'openai' | 'local-knowledge' = ai ? 'openai' : 'local-knowledge';

  let result: CopilotStructuredResponse;

  if (retrieval.belowThreshold || retrieval.chunks.length === 0) {
    result = buildRefusalResponse(params.question, retrieval.confidence, mode);
  } else if (ai) {
    try {
      const userPrompt = buildCopilotUserPrompt(
        params.question,
        retrieval.chunks,
        equipment,
        recentHistory.map(m => ({ role: m.role, content: m.content })),
        language,
      );
      const completion = await ai.chat.completions.create({
        model: config.openai.textModel,
        messages: [
          { role: 'system', content: COPILOT_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.15,
      });

      const rawJson = JSON.parse(completion.choices[0]?.message?.content || '{}');
      const checked = finalizeGroundedResponse(rawJson, retrieval.chunks, retrieval.confidence, 'openai');
      result = checked || buildExtractiveLocalAnswer(params.question, retrieval.chunks, retrieval.confidence, equipment, language);
    } catch (err) {
      console.warn('[Copilot] OpenAI generation failed; falling back to local knowledge mode:', (err as Error)?.message);
      result = buildExtractiveLocalAnswer(params.question, retrieval.chunks, retrieval.confidence, equipment, language);
    }
  } else {
    result = buildExtractiveLocalAnswer(params.question, retrieval.chunks, retrieval.confidence, equipment, language);
  }

  const assistantMsgId = `msg-${randomUUID().slice(0, 10)}`;
  result.sessionId = sessionId;
  result.messageId = assistantMsgId;

  await repo.saveChatMessage({
    id: assistantMsgId,
    session_id: sessionId,
    role: 'assistant',
    content: result.answer,
    structured_json: result,
    citations_json: result.citations,
    confidence: result.confidence,
    mode: result.mode,
    created_at: new Date().toISOString(),
  });

  return result;
}
