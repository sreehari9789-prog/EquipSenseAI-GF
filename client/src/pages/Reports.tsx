import React, { FormEvent, useEffect, useState } from 'react';
import { ClipboardList, Download, FileText, Volume2 } from 'lucide-react';
import { MarkdownBlock } from '../components/MarkdownBlock.js';
import { useVoice } from '../hooks/useVoice.js';
import { api, Equipment, MaintenanceReport } from '../lib/api.js';
import { useAppStore } from '../lib/store.js';

export const ReportsPage: React.FC = () => {
  const { selectedEquipmentId, setSelectedEquipmentId } = useAppStore();
  const voice = useVoice();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [reports, setReports] = useState<MaintenanceReport[]>([]);
  const [activeReport, setActiveReport] = useState<MaintenanceReport | null>(null);
  const [reportType, setReportType] = useState('Condition assessment');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const load = async () => {
    const [eqRes, repRes] = await Promise.all([api.getEquipmentList(), api.getReports()]);
    setEquipment(eqRes.equipment || []);
    const list = repRes.reports || [];
    setReports(list);
    if (!activeReport && list.length > 0) setActiveReport(list[0]);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generateReport = async (e: FormEvent) => {
    e.preventDefault();
    const targetId = selectedEquipmentId || equipment[0]?.id;
    if (!targetId) return;
    setBusy(true);
    try {
      const res = await api.generateReport(targetId, reportType);
      setActiveReport(res.report);
      setReports(prev => [res.report, ...prev.filter(r => r.id !== res.report.id)]);
    } finally {
      setBusy(false);
    }
  };

  const handleShiftHandover = async () => {
    setBusy(true);
    try {
      const res = await api.generateHandover(handoverNotes);
      setActiveReport(res.report);
      setReports(prev => [res.report, ...prev.filter(r => r.id !== res.report.id)]);
    } finally {
      setBusy(false);
    }
  };

  const downloadMarkdown = (rep: MaintenanceReport) => {
    const blob = new Blob([rep.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${rep.id}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const downloadPdf = async (rep: MaintenanceReport) => {
    setErrorMsg('');
    setBusy(true);
    try {
      const blob = await api.downloadReportPdfBlob(rep);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${rep.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setErrorMsg(err?.message || 'PDF download failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl md:text-[44px] font-bold">Maintenance Reports & Shift Handover</h1>
        <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
          Generate asset assessments or 1-click shift handovers, listen aloud, and export as Markdown or PDF.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <form onSubmit={generateReport} className="bp-card p-5 space-y-3">
            <h2 className="font-display text-xl font-bold">Asset Condition Report</h2>
            <select
              value={selectedEquipmentId}
              onChange={e => setSelectedEquipmentId(e.target.value)}
              aria-label="Equipment for report"
              className="tap-target w-full rounded-lg border px-3 py-2 text-[15px]"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
            >
              {equipment.map(eq => (
                <option key={eq.id} value={eq.id}>{eq.id} — {eq.name}</option>
              ))}
            </select>
            <select
              value={reportType}
              onChange={e => setReportType(e.target.value)}
              aria-label="Report type"
              className="tap-target w-full rounded-lg border px-3 py-2 text-[15px]"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
            >
              <option value="Condition assessment">Condition assessment</option>
              <option value="Pre-overhaul engineering brief">Pre-overhaul engineering brief</option>
              <option value="Reliability & RUL audit">Reliability & RUL audit</option>
            </select>
            <button
              type="submit"
              disabled={busy}
              className="tap-target w-full rounded-lg font-semibold text-[16px] py-2.5"
              style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
            >
              {busy ? 'Generating…' : 'Generate & Save Report'}
            </button>
          </form>

          <div className="bp-card p-5 space-y-3">
            <h2 className="font-display text-xl font-bold">1-Click Shift Handover Generator</h2>
            <textarea
              rows={3}
              value={handoverNotes}
              onChange={e => setHandoverNotes(e.target.value)}
              placeholder="Optional notes for incoming shift (e.g., Press H-40 LOTO lock held by crew B)…"
              className="w-full rounded-lg border p-3 text-[15px]"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleShiftHandover()}
              className="tap-target w-full rounded-lg font-semibold text-[16px] py-2.5 inline-flex items-center justify-center gap-2"
              style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
            >
              <ClipboardList className="w-5 h-5" /> Generate Shift Handover
            </button>
          </div>

          <div className="bp-card p-4 space-y-2">
            <div className="font-mono text-xs uppercase" style={{ color: 'var(--muted)' }}>Saved Reports ({reports.length})</div>
            {reports.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--muted)' }}>No reports saved yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {reports.map(r => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setActiveReport(r)}
                    className="tap-target w-full text-left rounded-lg border p-2.5 text-sm"
                    style={{
                      borderColor: activeReport?.id === r.id ? 'var(--accent-teal)' : 'var(--line)',
                      backgroundColor: 'var(--panel-elevated)',
                    }}
                  >
                    <div className="font-semibold truncate">{r.title}</div>
                    <div className="font-mono text-xs" style={{ color: 'var(--muted)' }}>
                      {r.id} · {r.report_type}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          {activeReport ? (
            <div className="bp-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--line)' }}>
                <div>
                  <div className="font-mono text-xs" style={{ color: 'var(--accent-teal)' }}>{activeReport.id}</div>
                  <h2 className="font-display text-2xl font-bold">{activeReport.title}</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => voice.speak(activeReport.content)}
                    className="tap-target px-3 py-2 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5"
                    style={{ borderColor: 'var(--line)' }}
                  >
                    <Volume2 className="w-4 h-4" /> Read Aloud
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadMarkdown(activeReport)}
                    className="tap-target px-3 py-2 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5"
                    style={{ borderColor: 'var(--accent-teal)', color: 'var(--accent-teal)' }}
                  >
                    <FileText className="w-4 h-4" /> Markdown
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void downloadPdf(activeReport)}
                    className="tap-target px-4 py-2 rounded-lg font-semibold text-sm inline-flex items-center gap-1.5"
                    style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
                  >
                    <Download className="w-4 h-4" /> Download PDF
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div role="alert" className="rounded-lg border p-3 text-sm" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
                  {errorMsg}
                </div>
              )}

              <MarkdownBlock content={activeReport.content} />
            </div>
          ) : (
            <div className="bp-card p-8 text-center" style={{ color: 'var(--muted)' }}>
              Generate an equipment condition report or click “Generate Shift Handover” to preview and export PDF.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
