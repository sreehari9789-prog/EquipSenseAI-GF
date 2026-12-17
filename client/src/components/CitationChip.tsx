import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { Citation } from '../lib/api.js';

export const CitationChip: React.FC<{ citation: Citation }> = ({ citation }) => (
  <Link
    to={`/knowledge?doc=${encodeURIComponent(citation.docId)}&anchor=${encodeURIComponent(citation.anchor)}`}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition hover:opacity-90"
    style={{
      borderColor: 'var(--accent-teal)',
      backgroundColor: 'rgba(31, 209, 181, 0.1)',
      color: 'var(--accent-teal)',
    }}
    title={`Open ${citation.docTitle} — ${citation.section}`}
  >
    <BookOpen className="w-3.5 h-3.5 shrink-0" />
    <span className="font-mono font-bold">[{citation.id}]</span>
    <span className="truncate max-w-[210px]">{citation.docTitle}</span>
    <span className="opacity-75 hidden sm:inline">· {citation.section}</span>
  </Link>
);
