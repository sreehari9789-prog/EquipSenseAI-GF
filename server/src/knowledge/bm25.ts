const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'he',
  'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that', 'the', 'to', 'was', 'were',
  'will', 'with', 'what', 'when', 'where', 'which', 'who', 'why', 'how', 'can',
  'should', 'would', 'could', 'do', 'does', 'did', 'my', 'your', 'this', 'these',
  'those', 'there', 'their', 'about', 'into', 'than', 'then', 'if', 'not', 'no',
]);

export function tokenize(text: string): string[] {
  const raw = text
    .toLowerCase()
    .replace(/[^a-z0-9.\-_°]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const tokens: string[] = [];
  for (const w of raw) {
    const clean = w.replace(/^[._-]+|[._-]+$/g, '');
    if (clean.length < 2 || STOPWORDS.has(clean)) continue;
    tokens.push(clean);
    // Light stem for plurals / -ing / -ed to improve recall
    if (clean.length > 4 && clean.endsWith('ing')) {
      tokens.push(clean.slice(0, -3));
    } else if (clean.length > 4 && clean.endsWith('ed')) {
      tokens.push(clean.slice(0, -2));
    } else if (clean.length > 3 && clean.endsWith('s') && !clean.endsWith('ss')) {
      tokens.push(clean.slice(0, -1));
    }
  }
  return tokens;
}

export interface Bm25Doc {
  id: string;
  text: string;
  titleText?: string;
}

export interface Bm25ScoreResult {
  id: string;
  rawScore: number;
  normScore: number;
  matchedTerms: number;
}

export function scoreBm25(query: string, docs: Bm25Doc[], k1 = 1.5, b = 0.75): Map<string, Bm25ScoreResult> {
  const results = new Map<string, Bm25ScoreResult>();
  if (docs.length === 0) return results;

  const queryTokens = Array.from(new Set(tokenize(query)));
  if (queryTokens.length === 0) {
    for (const d of docs) results.set(d.id, { id: d.id, rawScore: 0, normScore: 0, matchedTerms: 0 });
    return results;
  }

  const docTermFreqs = new Map<string, Map<string, number>>();
  const docLengths = new Map<string, number>();
  const df = new Map<string, number>();

  let totalLength = 0;
  for (const d of docs) {
    const bodyTokens = tokenize(d.text);
    const titleTokens = d.titleText ? tokenize(d.titleText) : [];
    // Give heading/title terms 2x term frequency boost
    const combined = [...bodyTokens, ...titleTokens, ...titleTokens];
    const tf = new Map<string, number>();
    for (const t of combined) {
      tf.set(t, (tf.get(t) || 0) + 1);
    }
    docTermFreqs.set(d.id, tf);
    docLengths.set(d.id, combined.length || 1);
    totalLength += combined.length || 1;

    for (const uniqueTerm of tf.keys()) {
      df.set(uniqueTerm, (df.get(uniqueTerm) || 0) + 1);
    }
  }

  const avgdl = totalLength / docs.length;
  const N = docs.length;
  let maxRaw = 0;

  const rawScores: { id: string; raw: number; matched: number }[] = [];

  for (const d of docs) {
    const tfMap = docTermFreqs.get(d.id)!;
    const dl = docLengths.get(d.id)!;
    let score = 0;
    let matched = 0;

    for (const qt of queryTokens) {
      const termFreq = tfMap.get(qt) || 0;
      if (termFreq === 0) continue;
      matched += 1;
      const docFreq = df.get(qt) || 0;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      const denom = termFreq + k1 * (1 - b + b * (dl / avgdl));
      score += idf * ((termFreq * (k1 + 1)) / denom);
    }

    // Coverage bonus: reward chunks matching multiple distinct query keywords
    const coverage = matched / queryTokens.length;
    const finalRaw = score * (0.65 + 0.35 * coverage);
    if (finalRaw > maxRaw) maxRaw = finalRaw;
    rawScores.push({ id: d.id, raw: finalRaw, matched });
  }

  for (const item of rawScores) {
    const normScore = maxRaw > 0 ? item.raw / maxRaw : 0;
    results.set(item.id, {
      id: item.id,
      rawScore: item.raw,
      normScore,
      matchedTerms: item.matched,
    });
  }

  return results;
}
