import React, { FormEvent, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, Search, Upload } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAppStore } from '../lib/store.js';

export const KnowledgePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAppStore();
  const [docs, setDocs] = useState<any[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<any | null>(null);
  const [chunks, setChunks] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [eqFilter, setEqFilter] = useState('');
  const [searchResults, setSearchResults] = useState<any[] | null>(null);
  const [highlightAnchor, setHighlightAnchor] = useState('');

  // Admin upload state
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadEqType, setUploadEqType] = useState('pump');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadMsg, setUploadMsg] = useState('');

  const loadDocs = async () => {
    const res = await api.getKnowledgeDocs(typeFilter || undefined, eqFilter || undefined);
    setDocs(res.documents || []);
  };

  useEffect(() => {
    void loadDocs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter, eqFilter]);

  const openDocument = async (docId: string, anchor = '') => {
    const res = await api.getKnowledgeDoc(docId);
    setSelectedDoc(res.document);
    setChunks(res.chunks || []);
    setHighlightAnchor(anchor);
  };

  useEffect(() => {
    const docParam = searchParams.get('doc');
    const anchorParam = searchParams.get('anchor') || '';
    if (docParam) {
      void openDocument(docParam, anchorParam);
    }
  }, [searchParams]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setSearchResults(null);
      return;
    }
    const res = await api.searchKnowledge(query.trim());
    setSearchResults(res.results || []);
  };

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setUploadMsg('');
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      fd.append('title', uploadTitle || uploadFile.name);
      fd.append('equipmentType', uploadEqType);
      const res = await api.uploadKnowledgeDoc(fd);
      setUploadMsg(`Ingested "${res.document.title}" (${res.chunkCount} chunks indexed).`);
      setUploadTitle('');
      setUploadFile(null);
      await loadDocs();
    } catch (err: any) {
      setUploadMsg(err.message || 'Upload failed');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl md:text-[44px] font-bold">Knowledge Library</h1>
        <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
          Browse all {docs.length} seeded manuals, service catalogues, PM checklists, playbooks, FMEA, and safety procedures.
        </p>
      </div>

      {/* Hybrid Search + Filters */}
      <form onSubmit={handleSearch} className="bp-card p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Hybrid search (e.g., bearing overheating, FH-FLT-RET, LOTO)…"
            aria-label="Search knowledge library"
            className="tap-target w-full rounded-lg border pl-11 pr-4 py-2.5 text-[16px]"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
          />
        </div>
        <select
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
          aria-label="Filter by document type"
          className="tap-target rounded-lg border px-3 py-2 text-sm"
          style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
        >
          <option value="">All Doc Types</option>
          <option value="manual">Operator Manuals</option>
          <option value="pm_guide">PM Checklists</option>
          <option value="playbook">Troubleshooting Playbooks</option>
          <option value="catalogue">Service Catalogues</option>
          <option value="safety">Safety Procedures</option>
          <option value="fmea">FMEA Library</option>
          <option value="faq">FAQ & Glossary</option>
        </select>
        <select
          value={eqFilter}
          onChange={e => setEqFilter(e.target.value)}
          aria-label="Filter by equipment type"
          className="tap-target rounded-lg border px-3 py-2 text-sm"
          style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
        >
          <option value="">All Equipment</option>
          <option value="pump">Pump</option>
          <option value="motor">Motor</option>
          <option value="compressor">Compressor</option>
          <option value="cnc">CNC</option>
          <option value="conveyor">Conveyor</option>
          <option value="boiler">Boiler</option>
          <option value="hydraulic_press">Hydraulic Press</option>
          <option value="gearbox">Gearbox</option>
        </select>
        <button
          type="submit"
          className="tap-target px-5 rounded-lg font-semibold text-[16px]"
          style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
        >
          Hybrid Search
        </button>
      </form>

      {searchResults && (
        <div className="bp-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">Search Results ({searchResults.length})</h2>
            <button type="button" onClick={() => setSearchResults(null)} className="text-sm font-mono underline" style={{ color: 'var(--muted)' }}>
              Clear
            </button>
          </div>
          {searchResults.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--muted)' }}>No matching chunks found above threshold.</p>
          ) : (
            <div className="grid md:grid-cols-2 gap-3">
              {searchResults.map(r => (
                <button
                  key={r.chunkId}
                  type="button"
                  onClick={() => setSearchParams({ doc: r.docId, anchor: r.anchor })}
                  className="text-left rounded-lg border p-3.5 space-y-1 hover:opacity-95"
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}
                >
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span style={{ color: 'var(--accent-teal)' }}>{r.docTitle}</span>
                    <span style={{ color: 'var(--accent-amber)' }}>Score {r.hybridScore}</span>
                  </div>
                  <div className="font-semibold text-sm">{r.section}</div>
                  <p className="text-sm line-clamp-3" style={{ color: 'var(--muted)' }}>{r.excerpt}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Document List + Admin Upload */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bp-card p-4 space-y-2 max-h-[540px] overflow-y-auto">
            {docs.map(doc => (
              <button
                key={doc.id}
                type="button"
                onClick={() => setSearchParams({ doc: doc.id })}
                className="tap-target w-full text-left rounded-lg border p-3 flex items-start gap-3"
                style={{
                  borderColor: selectedDoc?.id === doc.id ? 'var(--accent-teal)' : 'var(--line)',
                  backgroundColor: 'var(--panel-elevated)',
                }}
              >
                <BookOpen className="w-4 h-4 shrink-0 mt-1" style={{ color: 'var(--accent-teal)' }} />
                <div className="min-w-0">
                  <div className="font-semibold text-[15px] leading-snug">{doc.title}</div>
                  <div className="font-mono text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                    {doc.doc_type} · {doc.equipment_type} · v{doc.version}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {user?.role === 'admin' && (
            <form onSubmit={handleUpload} className="bp-card p-4 space-y-3">
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Upload className="w-4 h-4" style={{ color: 'var(--accent-amber)' }} />
                <span>Admin: Upload Manual (.md / .txt / .pdf)</span>
              </h2>
              <input
                type="text"
                value={uploadTitle}
                onChange={e => setUploadTitle(e.target.value)}
                placeholder="Document title"
                className="tap-target w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
              />
              <select
                value={uploadEqType}
                onChange={e => setUploadEqType(e.target.value)}
                className="tap-target w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
              >
                <option value="all">All Fleet</option>
                <option value="pump">Pump</option>
                <option value="motor">Motor</option>
                <option value="compressor">Compressor</option>
                <option value="cnc">CNC</option>
                <option value="conveyor">Conveyor</option>
                <option value="boiler">Boiler</option>
                <option value="hydraulic_press">Hydraulic Press</option>
                <option value="gearbox">Gearbox</option>
              </select>
              <input
                type="file"
                accept=".md,.txt,.pdf"
                onChange={e => setUploadFile(e.target.files?.[0] || null)}
                required
                className="w-full text-sm"
              />
              {uploadMsg && <div className="text-sm" style={{ color: 'var(--accent-teal)' }}>{uploadMsg}</div>}
              <button
                type="submit"
                className="tap-target w-full rounded-lg font-semibold text-sm py-2.5"
                style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
              >
                Ingest & Chunk Document
              </button>
            </form>
          )}
        </div>

        {/* Document & Highlighted Chunk Viewer */}
        <div className="lg:col-span-7">
          {selectedDoc ? (
            <div className="bp-card p-5 space-y-4">
              <div className="pb-3 border-b" style={{ borderColor: 'var(--line)' }}>
                <div className="font-mono text-xs uppercase" style={{ color: 'var(--accent-teal)' }}>
                  {selectedDoc.id} · {selectedDoc.doc_type} · {selectedDoc.model}
                </div>
                <h2 className="font-display text-2xl font-bold mt-1">{selectedDoc.title}</h2>
              </div>

              <div className="space-y-3">
                {chunks.map(ch => {
                  const isHighlighted = highlightAnchor && ch.anchor === highlightAnchor;
                  return (
                    <div
                      key={ch.id}
                      className="rounded-lg border p-3.5 space-y-1.5"
                      style={{
                        borderColor: isHighlighted ? 'var(--accent-amber)' : 'var(--line)',
                        backgroundColor: isHighlighted ? 'rgba(255,176,32,0.1)' : 'var(--panel-elevated)',
                      }}
                    >
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span style={{ color: isHighlighted ? 'var(--accent-amber)' : 'var(--accent-teal)' }}>
                          § {ch.section}
                        </span>
                        <span style={{ color: 'var(--muted)' }}>Chunk #{ch.chunk_index + 1} · {ch.token_count} tok</span>
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-[15px] leading-relaxed">{ch.content}</pre>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bp-card p-8 text-center" style={{ color: 'var(--muted)' }}>
              Select a document or click any citation chip to inspect indexed manual chunks.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
