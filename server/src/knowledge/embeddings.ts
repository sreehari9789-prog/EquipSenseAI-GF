import OpenAI from 'openai';
import { config } from '../config.js';

let client: OpenAI | null = null;

function getClient(): OpenAI | null {
  if (!config.openai.isConfigured) return null;
  if (!client) {
    client = new OpenAI({ apiKey: config.openai.apiKey });
  }
  return client;
}

export function isEmbeddingsEnabled(): boolean {
  return Boolean(config.openai.isConfigured);
}

export async function embedTexts(texts: string[]): Promise<(number[] | null)[]> {
  const ai = getClient();
  if (!ai || texts.length === 0) {
    return texts.map(() => null);
  }

  const results: (number[] | null)[] = [];
  const batchSize = 32;
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    try {
      const resp = await ai.embeddings.create({
        model: config.openai.embedModel,
        input: batch,
      });
      for (const item of resp.data) {
        results.push(item.embedding);
      }
    } catch (err) {
      console.warn('[Embeddings] OpenAI embedding failed; falling back to BM25:', (err as Error)?.message);
      for (let j = 0; j < batch.length; j++) results.push(null);
    }
  }
  return results;
}

export async function embedQuery(query: string): Promise<number[] | null> {
  const [vec] = await embedTexts([query]);
  return vec || null;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? Math.max(0, dot / denom) : 0;
}
