import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { repo } from '../db/repository.js';
import { KbChunk, KbDocument } from '../types.js';
import { embedTexts, isEmbeddingsEnabled } from './embeddings.js';

export interface FrontMatter {
  id: string;
  title: string;
  type: string;
  equipmentType: string;
  model: string;
  version: string;
  tags: string[];
}

function resolveDocumentsDir(): string {
  const candidates = [
    path.resolve(__dirname, 'documents'),
    path.resolve(process.cwd(), 'src/knowledge/documents'),
    path.resolve(process.cwd(), 'dist/knowledge/documents'),
    path.resolve(process.cwd(), 'server/src/knowledge/documents'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return candidates[0];
}

export function parseFrontMatter(raw: string, fallbackId: string): { meta: FrontMatter; body: string } {
  const normalized = raw.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const meta: FrontMatter = {
    id: fallbackId,
    title: fallbackId,
    type: 'manual',
    equipmentType: 'all',
    model: 'General',
    version: '1.0',
    tags: [],
  };

  if (!match) {
    return { meta, body: normalized.trim() };
  }

  const header = match[1];
  const body = match[2].trim();
  for (const line of header.split('\n')) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const rawVal = line.slice(colonIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (key === 'id') meta.id = rawVal;
    else if (key === 'title') meta.title = rawVal;
    else if (key === 'type') meta.type = rawVal;
    else if (key === 'equipmentType') meta.equipmentType = rawVal;
    else if (key === 'model') meta.model = rawVal;
    else if (key === 'version') meta.version = rawVal;
    else if (key === 'tags') {
      meta.tags = rawVal
        .replace(/^\[|\]$/g, '')
        .split(',')
        .map(s => s.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
    }
  }
  return { meta, body };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'section';
}

function approxTokenCount(text: string): number {
  return Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length * 1.3));
}

export function chunkMarkdownDocument(meta: FrontMatter, body: string): Omit<KbChunk, 'embedding' | 'created_at'>[] {
  const lines = body.split('\n');
  const sections: { section: string; content: string }[] = [];

  let currentSection = 'Overview';
  let buffer: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      const joined = buffer.join('\n').trim();
      if (joined) {
        sections.push({ section: currentSection, content: joined });
      }
      currentSection = headingMatch[1].trim();
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  const trailing = buffer.join('\n').trim();
  if (trailing) {
    sections.push({ section: currentSection, content: trailing });
  }

  // Split sections into ~100-350 token chunks with overlap so 30 documents yield 150-300 chunks
  const maxWords = 70;
  const overlapWords = 22;
  const chunks: Omit<KbChunk, 'embedding' | 'created_at'>[] = [];
  let idx = 0;

  for (const sec of sections) {
    const words = sec.content.split(/\s+/).filter(Boolean);
    if (words.length <= maxWords) {
      const text = `${meta.title} — ${sec.section}\n${sec.content}`;
      chunks.push({
        id: `${meta.id}::${idx}`,
        doc_id: meta.id,
        doc_title: meta.title,
        chunk_index: idx,
        section: sec.section,
        anchor: slugify(sec.section),
        equipment_type: meta.equipmentType,
        doc_type: meta.type,
        token_count: approxTokenCount(text),
        content: text,
      });
      idx += 1;
    } else {
      let start = 0;
      while (start < words.length) {
        const end = Math.min(words.length, start + maxWords);
        const slice = words.slice(start, end).join(' ');
        const text = `${meta.title} — ${sec.section}\n${slice}`;
        chunks.push({
          id: `${meta.id}::${idx}`,
          doc_id: meta.id,
          doc_title: meta.title,
          chunk_index: idx,
          section: sec.section,
          anchor: slugify(sec.section),
          equipment_type: meta.equipmentType,
          doc_type: meta.type,
          token_count: approxTokenCount(text),
          content: text,
        });
        idx += 1;
        if (end >= words.length) break;
        start = Math.max(start + 1, end - overlapWords);
      }
    }
  }

  return chunks;
}

export async function ingestSingleMarkdown(
  rawContent: string,
  sourcePath: string,
  overrides?: Partial<FrontMatter>,
): Promise<{ doc: KbDocument; chunkCount: number; skipped: boolean }> {
  const fallbackId = path.basename(sourcePath, path.extname(sourcePath)).toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
  const { meta, body } = parseFrontMatter(rawContent, fallbackId);
  const merged: FrontMatter = {
    ...meta,
    ...overrides,
    id: overrides?.id || meta.id,
    title: overrides?.title || meta.title,
    type: overrides?.type || meta.type,
    equipmentType: overrides?.equipmentType || meta.equipmentType,
    model: overrides?.model || meta.model,
    version: overrides?.version || meta.version,
    tags: overrides?.tags?.length ? overrides.tags : meta.tags,
  };

  const contentHash = crypto.createHash('sha256').update(rawContent).digest('hex');
  const existing = await repo.findKbDocument(merged.id);
  if (existing && existing.content_hash === contentHash) {
    return { doc: existing, chunkCount: 0, skipped: true };
  }

  const now = new Date().toISOString();
  const doc: KbDocument = {
    id: merged.id,
    title: merged.title,
    doc_type: merged.type,
    equipment_type: merged.equipmentType,
    model: merged.model,
    version: merged.version,
    tags: merged.tags,
    content_hash: contentHash,
    raw_content: body,
    source_path: sourcePath,
    created_at: existing?.created_at || now,
    updated_at: now,
  };

  const rawChunks = chunkMarkdownDocument(merged, body);
  const embeddings = isEmbeddingsEnabled()
    ? await embedTexts(rawChunks.map(c => c.content))
    : rawChunks.map(() => null);

  const chunks: KbChunk[] = rawChunks.map((c, i) => ({
    ...c,
    embedding: embeddings[i] || null,
    created_at: now,
  }));

  await repo.upsertKbDocument(doc);
  await repo.replaceDocChunks(doc.id, chunks);
  return { doc, chunkCount: chunks.length, skipped: false };
}

export async function ingestKnowledgeBase(force = false): Promise<{
  documentsProcessed: number;
  documentsSkipped: number;
  totalChunks: number;
}> {
  const dir = resolveDocumentsDir();
  if (!fs.existsSync(dir)) {
    console.warn(`[KB Ingest] Documents directory not found: ${dir}`);
    return { documentsProcessed: 0, documentsSkipped: 0, totalChunks: 0 };
  }

  const files = fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort();
  let documentsProcessed = 0;
  let documentsSkipped = 0;

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const raw = fs.readFileSync(fullPath, 'utf-8');
    if (force) {
      const fallbackId = path.basename(file, '.md');
      const { meta } = parseFrontMatter(raw, fallbackId);
      const existing = await repo.findKbDocument(meta.id);
      if (existing) {
        existing.content_hash = '';
        await repo.upsertKbDocument(existing);
      }
    }
    const res = await ingestSingleMarkdown(raw, `documents/${file}`);
    if (res.skipped) documentsSkipped += 1;
    else documentsProcessed += 1;
  }

  const totalChunks = await repo.countKbChunks();
  return { documentsProcessed, documentsSkipped, totalChunks };
}
