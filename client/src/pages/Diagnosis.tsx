import React, { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, ShieldAlert, Stethoscope, Wrench } from 'lucide-react';
import { CitationChip } from '../components/CitationChip.js';
import { MarkdownBlock } from '../components/MarkdownBlock.js';
import { MachineIllustration } from '../design/MachineArt/MachineIllustration.js';
import { api, Equipment } from '../lib/api.js';
import { useAppStore } from '../lib/store.js';

export const DiagnosisPage: React.FC = () => {
  const { selectedEquipmentId, setSelectedEquipmentId } = useAppStore();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [symptoms, setSymptoms] = useState('High bearing vibration and rising oil temperature during load.');
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [visionResult, setVisionResult] = useState<any>(null);
  const [createdWo, setCreatedWo] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getEquipmentList().then(res => setEquipment(res.equipment || [])).catch(() => undefined);
  }, []);

  const selectedEq = equipment.find(e => e.id === selectedEquipmentId) || equipment[0];

  const handleDiagnose = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEq) return;
    setBusy(true);
    setError('');
    setCreatedWo(null);
    try {
      const diag = await api.runDiagnosis(selectedEq.id, symptoms);
      setResult(diag);

      if (photo) {
        const fd = new FormData();
        fd.append('equipmentId', selectedEq.id);
        fd.append('notes', symptoms);
        fd.append('image', photo);
        const vis = await api.inspectPhoto(fd);
        setVisionResult(vis);
      } else {
        setVisionResult(null);
      }
    } catch (err: any) {
      setError(err.message || 'Diagnosis failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl md:text-[44px] font-bold">Fault Diagnosis & Photo Inspection</h1>
        <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
          Combines live sensor telemetry, reported symptoms, optional photo inspection, and OEM manual triage.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleDiagnose} className="lg:col-span-5 bp-card p-5 space-y-4">
          <label className="block">
            <span className="text-sm font-medium block mb-1">Select Asset</span>
            <select
              value={selectedEq?.id || ''}
              onChange={e => setSelectedEquipmentId(e.target.value)}
              className="tap-target w-full rounded-lg border px-3 py-2 text-[16px]"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
            >
              {equipment.map(eq => (
                <option key={eq.id} value={eq.id}>
                  {eq.id} — {eq.name} ({eq.status})
                </option>
              ))}
            </select>
          </label>

          {selectedEq && (
            <div className="rounded-xl border p-3 space-y-3" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
              <div className="h-28">
                <MachineIllustration type={selectedEq.type} status={selectedEq.status} />
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                <div>Health: <strong>{selectedEq.health_score}/100</strong></div>
                <div>Vib: <strong>{selectedEq.vibration_mm_s} mm/s</strong></div>
                <div>Temp: <strong>{selectedEq.temperature_c}°C</strong></div>
              </div>
            </div>
          )}

          <label className="block">
            <span className="text-sm font-medium block mb-1">Observed Symptoms</span>
            <textarea
              rows={4}
              value={symptoms}
              onChange={e => setSymptoms(e.target.value)}
              required
              className="w-full rounded-lg border p-3 text-[16px]"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium flex items-center gap-2 mb-1">
              <Camera className="w-4 h-4" /> Optional Inspection Photo (Leak / Belt Wear / Corrosion)
            </span>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              onChange={e => setPhoto(e.target.files?.[0] || null)}
              className="tap-target w-full text-sm file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:font-semibold"
            />
          </label>

          {error && <div className="text-sm" style={{ color: 'var(--danger)' }}>{error}</div>}

          <button
            type="submit"
            disabled={busy || !selectedEq}
            className="tap-target w-full rounded-lg font-semibold text-[16px] py-3 inline-flex items-center justify-center gap-2"
            style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
          >
            <Stethoscope className="w-5 h-5" />
            <span>{busy ? 'Analyzing Telemetry & Manuals…' : 'Run Grounded Fault Diagnosis'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          {!result ? (
            <div className="bp-card p-8 text-center space-y-3" style={{ color: 'var(--muted)' }}>
              <div className="h-32 max-w-xs mx-auto">
                <MachineIllustration type={selectedEq?.type || 'hydraulic_press'} status={selectedEq?.status || 'warning'} />
              </div>
              <p>Submit symptoms and optional photo to see ranked probable causes, safety warnings, and manual citations.</p>
            </div>
          ) : (
            <>
              <div className="bp-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-bold">Ranked Probable Causes</h2>
                  <span className="font-mono text-xs px-2.5 py-1 rounded border" style={{ borderColor: 'var(--accent-teal)', color: 'var(--accent-teal)' }}>
                    {result.mode === 'openai' ? 'Live GenAI' : 'Local knowledge mode'}
                  </span>
                </div>

                {result.warnings?.length > 0 && (
                  <div className="rounded-lg border p-3.5 text-[15px]" style={{ borderColor: 'var(--danger)', backgroundColor: 'rgba(255,92,92,0.08)' }}>
                    <div className="font-semibold flex items-center gap-2 mb-1" style={{ color: 'var(--danger)' }}>
                      <ShieldAlert className="w-4 h-4" /> Safety Warnings First
                    </div>
                    <ul className="list-disc pl-5 space-y-1">
                      {result.warnings.map((w: string, i: number) => <li key={i}>{w}</li>)}
                    </ul>
                  </div>
                )}

                <div className="space-y-2.5">
                  {result.rankedCauses?.map((c: any, idx: number) => (
                    <div key={idx} className="rounded-lg border p-3.5 space-y-1" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-[16px]">{idx + 1}. {c.cause}</strong>
                        <span className="font-mono text-sm font-bold" style={{ color: 'var(--accent-amber)' }}>
                          {c.confidencePct}%
                        </span>
                      </div>
                      <p className="text-sm" style={{ color: 'var(--muted)' }}>{c.evidence}</p>
                      <p className="text-sm" style={{ color: 'var(--accent-teal)' }}>Check: {c.recommendedCheck}</p>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t" style={{ borderColor: 'var(--line)' }}>
                  <MarkdownBlock content={result.diagnosis} />
                </div>

                {result.citations?.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {result.citations.map((c: any) => <CitationChip key={c.id} citation={c} />)}
                  </div>
                )}

                <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--line)' }}>
                  {createdWo ? (
                    <div className="flex flex-wrap items-center gap-3 text-sm" style={{ color: 'var(--accent-teal)' }}>
                      <span>Work Order <strong>{createdWo.id}</strong> created.</span>
                      <Link
                        to={`/safety?equipmentId=${encodeURIComponent(selectedEq.id)}&workOrderId=${encodeURIComponent(createdWo.id)}`}
                        className="underline font-semibold"
                        style={{ color: 'var(--accent-amber)' }}
                      >
                        Sign LOTO in Safety Center →
                      </Link>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        if (!selectedEq) return;
                        setBusy(true);
                        try {
                          const woRes = await api.createWorkOrder({
                            equipmentId: selectedEq.id,
                            title: `Diagnosis follow-up — ${selectedEq.name}`,
                            details: `Symptoms: ${symptoms}. Top cause: ${result.rankedCauses?.[0]?.cause || 'Inspection required'}.`,
                            priority: selectedEq.status === 'critical' ? 'critical' : 'high',
                            steps: result.rankedCauses?.map((c: any) => c.recommendedCheck),
                            faultCategory: result.rankedCauses?.[0]?.cause?.slice(0, 60),
                          });
                          setCreatedWo(woRes.workOrder);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="tap-target px-4 py-2 rounded-lg font-semibold text-sm inline-flex items-center gap-2"
                      style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
                    >
                      <Wrench className="w-4 h-4" /> Create Work Order from Diagnosis
                    </button>
                  )}
                </div>
              </div>

              {visionResult && (
                <div className="bp-card p-5 space-y-3">
                  <h3 className="font-display text-xl font-bold">
                    Photo Inspection ({visionResult.mode === 'openai-vision' ? 'Vision + RAG' : 'Guided Manual Checklist'})
                  </h3>
                  <ul className="list-disc pl-5 space-y-1 text-[15px]">
                    {visionResult.visualFindings?.map((f: string, i: number) => <li key={i}>{f}</li>)}
                  </ul>
                  <div className="space-y-1.5">
                    {visionResult.checklist?.map((item: string, i: number) => (
                      <div key={i} className="rounded border p-2.5 text-sm" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                        {item}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
