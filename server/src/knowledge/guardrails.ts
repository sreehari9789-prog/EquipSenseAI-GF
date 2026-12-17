import { Citation, CopilotStructuredResponse } from '../types.js';
import { RetrievedChunk } from './retriever.js';

export const VERIFICATION_FOOTER =
  'Verify all procedures, measurements, and isolation steps with qualified personnel and approved site procedures before performing maintenance. All manual values are sample data.';

export function buildRefusalResponse(
  question: string,
  confidence: number,
  mode: 'openai' | 'local-knowledge',
): CopilotStructuredResponse {
  return {
    answer: `I could not find reliable guidance for "${question}" in the seeded EquipSense AI maintenance manuals, service catalogues, or safety guides. To avoid guessing, I cannot provide a procedure—please contact your shift supervisor or reliability engineer, or upload the relevant vendor manual in the Knowledge Library.\n\n${VERIFICATION_FOOTER}`,
    steps: [],
    warnings: [
      'Do not improvise maintenance steps without an approved OEM manual and site LOTO sign-off.',
    ],
    citations: [],
    confidence: Number(confidence.toFixed(3)),
    followUps: [
      'Select a specific machine (e.g., Pump P-101 or Press H-40) and ask about its vibration, temperature, or LOTO steps',
      'Browse the Knowledge Library to verify covered equipment manuals',
    ],
    mode,
    grounded: true,
    insufficientEvidence: true,
  };
}

export function extractAllowedNumbers(chunks: RetrievedChunk[]): Set<string> {
  const allowed = new Set<string>();
  for (const c of chunks) {
    const matches = c.chunk.content.match(/\d+(?:[.,]\d+)?/g) || [];
    for (const m of matches) {
      allowed.add(m.replace(/,/g, ''));
    }
  }
  // Allow small citation indices 1..9
  for (let i = 1; i <= 9; i++) allowed.add(String(i));
  return allowed;
}

export function enforceNumericGrounding(text: string, allowedNumbers: Set<string>): { text: string; strippedCount: number } {
  let strippedCount = 0;
  // Preserve citation tags [S1], [S2]... and equipment IDs like P-101, EQ-1003, FH-FLT-RET, ISO 10816-3
  const cleaned = text.replace(/(?<![A-Za-z0-9-])\d+(?:\.\d+)?(?![A-Za-z0-9-])/g, (match, offset, full) => {
    const prev = full.slice(Math.max(0, offset - 2), offset);
    if (prev.includes('[S') || prev.endsWith('S')) return match;
    if (allowedNumbers.has(match)) return match;
    strippedCount += 1;
    return '[unverified-value]';
  });
  return { text: cleaned, strippedCount };
}

export function extractSafetyWarnings(chunks: RetrievedChunk[]): string[] {
  const warnings: string[] = [];
  const seen = new Set<string>();

  for (const c of chunks) {
    const lines = c.chunk.content.split(/\n+/);
    for (const line of lines) {
      const trimmed = line.replace(/^[-*#>\s]+/, '').trim();
      if (!trimmed || trimmed.length < 15) continue;
      if (/^(WARNING|DANGER|CRITICAL|MANDATORY|LOTO|NEVER)\b/i.test(trimmed)) {
        // Keep complete sentences rather than mid-word truncation, stripping raw markdown markers
        const sentences = trimmed.replace(/\*\*/g, '').replace(/`/g, '').split(/(?<=[.!?])\s+/);
        let clean = sentences[0] || trimmed;
        if (clean.length < 140 && sentences[1]) clean = `${clean} ${sentences[1]}`;
        if (!seen.has(clean)) {
          seen.add(clean);
          warnings.push(clean);
        }
      }
    }
  }

  if (warnings.length === 0) {
    warnings.push('Follow site Lockout/Tagout (LOTO), depressurization, and PPE requirements before servicing equipment.');
  }
  return warnings.slice(0, 3);
}

export function extractCitations(chunks: RetrievedChunk[]): Citation[] {
  return chunks.map((c, idx) => ({
    id: `S${idx + 1}`,
    docId: c.chunk.doc_id,
    docTitle: c.docTitle,
    section: c.chunk.section,
    anchor: c.chunk.anchor,
    chunkId: c.chunk.id,
    score: c.hybridScore,
  }));
}

export function finalizeGroundedResponse(
  candidate: Partial<CopilotStructuredResponse>,
  chunks: RetrievedChunk[],
  confidence: number,
  mode: 'openai' | 'local-knowledge',
): CopilotStructuredResponse | null {
  const citations = extractCitations(chunks);
  const hasAnyCitationRef =
    (candidate.citations && candidate.citations.length > 0) ||
    /\[S\d+\]/.test(candidate.answer || '');

  // Reject answers with no citations when context exists
  if (chunks.length > 0 && !hasAnyCitationRef) {
    return null;
  }

  const allowed = extractAllowedNumbers(chunks);
  const rawAnswer = (candidate.answer || '').trim();
  const groundedAnswer = enforceNumericGrounding(rawAnswer, allowed);
  const warnings =
    candidate.warnings && candidate.warnings.length > 0
      ? candidate.warnings
      : extractSafetyWarnings(chunks);

  const steps = (candidate.steps || []).map(s => enforceNumericGrounding(s, allowed).text);

  let finalAnswer = groundedAnswer.text;
  if (!/\[S\d+\]/.test(finalAnswer) && citations.length > 0) {
    finalAnswer = `${finalAnswer} [${citations[0].id}]`;
  }
  if (!finalAnswer.includes('qualified personnel')) {
    finalAnswer = `${finalAnswer}\n\n${VERIFICATION_FOOTER}`;
  }

  return {
    answer: finalAnswer,
    steps,
    warnings,
    citations,
    confidence: Number(confidence.toFixed(3)),
    followUps:
      candidate.followUps && candidate.followUps.length > 0
        ? candidate.followUps.slice(0, 3)
        : [
            'What spare parts are needed for this procedure?',
            'Show LOTO isolation steps for this equipment',
          ],
    mode,
    grounded: true,
    insufficientEvidence: false,
  };
}
