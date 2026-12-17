import { repo } from '../db/repository.js';
import { KbChunk } from '../types.js';
import { scoreBm25, tokenize } from './bm25.js';
import { cosineSimilarity, embedQuery, isEmbeddingsEnabled } from './embeddings.js';

export interface RetrievedChunk {
  chunk: KbChunk;
  docTitle: string;
  bm25Score: number;
  vectorScore: number;
  hybridScore: number;
}

export interface RetrievalResult {
  chunks: RetrievedChunk[];
  confidence: number;
  belowThreshold: boolean;
  retrievalMode: 'hybrid-vector-bm25' | 'bm25-local';
}

export const CONFIDENCE_THRESHOLD = 0.24;

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter += 1;
  const union = a.size + b.size - inter;
  return union > 0 ? inter / union : 0;
}

function rerankWithMmr(candidates: RetrievedChunk[], topK = 5, lambda = 0.72): RetrievedChunk[] {
  if (candidates.length <= topK) return candidates;
  const tokenSets = new Map<string, Set<string>>();
  for (const c of candidates) {
    tokenSets.set(c.chunk.id, new Set(tokenize(c.chunk.content)));
  }

  const selected: RetrievedChunk[] = [];
  const remaining = [...candidates];

  while (selected.length < topK && remaining.length > 0) {
    let bestIdx = 0;
    let bestMmr = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      let maxSim = 0;
      for (const s of selected) {
        const sim = jaccardSimilarity(tokenSets.get(cand.chunk.id)!, tokenSets.get(s.chunk.id)!);
        if (sim > maxSim) maxSim = sim;
      }
      const mmrScore = lambda * cand.hybridScore - (1 - lambda) * maxSim;
      if (mmrScore > bestMmr) {
        bestMmr = mmrScore;
        bestIdx = i;
      }
    }
    selected.push(remaining.splice(bestIdx, 1)[0]);
  }
  return selected;
}

export async function retrieveKnowledge(
  query: string,
  equipmentType?: string,
  topK = 5,
): Promise<RetrievalResult> {
  const allChunks = await repo.listKbChunks();
  const docs = await repo.listKbDocuments();
  const docTitleMap = new Map(docs.map(d => [d.id, d.title]));

  if (allChunks.length === 0) {
    return { chunks: [], confidence: 0, belowThreshold: true, retrievalMode: 'bm25-local' };
  }

  // Metadata filter: selected equipmentType + global safety/all docs always eligible
  const eligible = equipmentType
    ? allChunks.filter(
        c => c.equipment_type === equipmentType || c.equipment_type === 'all' || c.doc_type === 'safety',
      )
    : allChunks;

  const searchPool = eligible.length > 0 ? eligible : allChunks;

  const bm25Scores = scoreBm25(
    query,
    searchPool.map(c => ({
      id: c.id,
      text: c.content,
      titleText: `${docTitleMap.get(c.doc_id) || c.doc_title || ''} ${c.section}`,
    })),
  );

  const queryVec = isEmbeddingsEnabled() ? await embedQuery(query) : null;
  const hasVectors = Boolean(queryVec && searchPool.some(c => Array.isArray(c.embedding) && c.embedding.length > 0));

  const queryTokens = new Set(tokenize(query));

  const scored: RetrievedChunk[] = searchPool.map(chunk => {
    const docTitle = docTitleMap.get(chunk.doc_id) || chunk.doc_title || chunk.doc_id;
    const bm = bm25Scores.get(chunk.id) || { rawScore: 0, normScore: 0, matchedTerms: 0 };
    const vecScore =
      hasVectors && queryVec && chunk.embedding
        ? cosineSimilarity(queryVec, chunk.embedding)
        : 0;

    // Calibrate BM25 by both raw IDF score and fraction of query terms matched
    const coverage = queryTokens.size > 0 ? bm.matchedTerms / queryTokens.size : 0;
    const rawBm25Factor = Math.min(1, bm.rawScore / 6.5);
    let calibratedBm25 =
      bm.matchedTerms === 0 || (queryTokens.size >= 3 && bm.matchedTerms < 2)
        ? 0
        : 0.4 * bm.normScore * coverage + 0.6 * rawBm25Factor;

    let hybrid = hasVectors ? 0.55 * vecScore + 0.45 * calibratedBm25 : calibratedBm25;

    // Small affinity bonus when equipmentType directly matches the document's equipment_type
    if (equipmentType && chunk.equipment_type === equipmentType && bm.matchedTerms > 0) {
      hybrid = Math.min(1, hybrid + 0.08);
    }

    // Exact phrase/code match bonus (e.g. "P-101", "H-40", "FH-FLT-RET", "LOTO")
    const lowerContent = chunk.content.toLowerCase();
    for (const qt of queryTokens) {
      if (qt.includes('-') && lowerContent.includes(qt)) {
        hybrid = Math.min(1, hybrid + 0.06);
      }
    }

    return {
      chunk: { ...chunk, doc_title: docTitle },
      docTitle,
      bm25Score: Number(calibratedBm25.toFixed(3)),
      vectorScore: Number(vecScore.toFixed(3)),
      hybridScore: Number(hybrid.toFixed(3)),
    };
  });

  // Sort descending, deduplicate by (doc_id, section) so citations stay distinct, take top 8, then MMR rerank to topK (5)
  const sorted = scored
    .filter(item => item.hybridScore > 0.05)
    .sort((a, b) => b.hybridScore - a.hybridScore);

  const seenSections = new Set<string>();
  const distinctTop8: RetrievedChunk[] = [];
  for (const item of sorted) {
    const key = `${item.chunk.doc_id}::${item.chunk.section}`;
    if (seenSections.has(key)) continue;
    seenSections.add(key);
    distinctTop8.push(item);
    if (distinctTop8.length >= 8) break;
  }

  const reranked = rerankWithMmr(distinctTop8, topK);
  const topScore = reranked[0]?.hybridScore || 0;
  const matchedTermsTop = bm25Scores.get(reranked[0]?.chunk.id || '')?.matchedTerms || 0;

  // Confidence gating: if best score < threshold or 0 keyword matches in local mode
  const belowThreshold = reranked.length === 0 || topScore < CONFIDENCE_THRESHOLD || (!hasVectors && matchedTermsTop === 0);

  return {
    chunks: reranked,
    confidence: Number(topScore.toFixed(3)),
    belowThreshold,
    retrievalMode: hasVectors ? 'hybrid-vector-bm25' : 'bm25-local',
  };
}
