import React, { FormEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckSquare, RefreshCw, ShieldAlert, Stethoscope, Wrench } from 'lucide-react';
import { CitationChip } from '../components/CitationChip.js';
import { MarkdownBlock } from '../components/MarkdownBlock.js';
import { NextStepCard } from '../components/NextStepCard.js';
import { MachineIllustration } from '../design/MachineArt/MachineIllustration.js';
import { getNextSuggestion } from '../flow/orchestrator.js';
import { useGuidedFlow } from '../hooks/useGuidedFlow.js';
import { useVoice } from '../hooks/useVoice.js';
import { api, Equipment } from '../lib/api.js';
import { useAppStore } from '../lib/store.js';

export const DiagnosisPage: React.FC = () => {
  const { selectedEquipmentId, setSelectedEquipmentId, applyCaseUpdate } = useAppStore();
  const { activeCase, goToStep } = useGuidedFlow();
  const voice = useVoice();

  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [symptoms, setSymptoms] = useState('High bearing vibration and rising oil temperature during load.');
  const [photo, setPhoto] = useState<File | null>(null);
  const [checkedItems, setCheckedItems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [visionResult, setVisionResult] = useState<any>(null);
  const [createdWo, setCreatedWo] = useState<any>(null);
  const [error, setError] = useState('');
  const autoRanForCaseRef = useRef<string | null>(null);

  useEffect(() => {
    api.getEquipmentList().then(res => setEquipment(res.equipment || [])).catch(() => undefined);
  }, []);

  const isDiagStale = Boolean(activeCase?.staleSteps.includes('diagnosis'));
  const diagImageCount = activeCase?.images.length || 0;

  // Sync guided case data & run multimodal/checklist triage automatically when entering Step 3
  useEffect(() => {
    if (!activeCase || !activeCase.equipment) return;
    if (activeCase.symptoms.length > 0) {
      setSymptoms(activeCase.symptoms.join('; '));
    }
    if (activeCase.diagnosis?.checkedItems) {
      setCheckedItems(activeCase.diagnosis.checkedItems);
    }

    const needsRun = !activeCase.diagnosis || isDiagStale;
    const runKey = `${activeCase.id}-${isDiagStale ? 'stale' : 'fresh'}-${diagImageCount}`;
    if (needsRun && autoRanForCaseRef.current !== runKey) {
      autoRanForCaseRef.current = runKey;
      setBusy(true);
      setError('');
      api.diagnoseCase(activeCase.id, { checkedChecklistItems: activeCase.diagnosis?.checkedItems || [] })
        .then(res => {
          applyCaseUpdate(res.case);
          const top = res.case.diagnosis?.faults?.[0];
          if (top) {
            voice.speak(`Fault found: ${top.name}. Shall I check the maintenance schedule?`);
          }
        })
        .catch(err => setError(err?.message || 'Case diagnosis failed'))
        .finally(() => setBusy(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCase?.id, activeCase?.equipment?.id, isDiagStale, diagImageCount]);

  const selectedEq = equipment.find(e => e.id === (activeCase?.equipment?.id || selectedEquipmentId)) || equipment[0];

  const handleGuidedRecompute = async (items = checkedItems) => {
    if (!activeCase) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.diagnoseCase(activeCase.id, {
        checkedChecklistItems: items,
        symptoms,
      });
      applyCaseUpdate(res.case);
      const top = res.case.diagnosis?.faults?.[0];
      if (top) {
        voice.speak(`Updated diagnosis: ${top.name}. Shall I check the maintenance schedule?`);
      }
    } catch (err: any) {
      setError(err?.message || 'Diagnosis failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDiagnoseStandalone = async (e: FormEvent) => {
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

  // GUIDED CASE VIEW (Step 3)
  if (activeCase && activeCase.equipment) {
    const diag = activeCase.diagnosis;
    const nextSuggestion = getNextSuggestion(activeCase, 'diagnosis');

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl md:text-[44px] font-bold">Step 3 · Multimodal Fault Diagnosis</h1>
            <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
              Combining {activeCase.images.length} inspection photo(s), operator transcript, live sensor telemetry, and manual citations.
            </p>
          </div>
          {diag && (
            <span className="font-mono text-xs px-3 py-1.5 rounded-lg border font-semibold" style={{ borderColor: 'var(--accent-teal)', color: 'var(--accent-teal)' }}>
              Mode: {diag.mode === 'openai-vision' ? 'OpenAI Vision + RAG' : 'Local Knowledge Guided Checklist'}
            </span>
          )}
        </div>

        {error && (
          <div role="alert" className="rounded-lg border px-4 py-3 text-sm" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
            {error}
          </div>
        )}

        {busy && !diag ? (
          <div className="h-64 rounded-xl bp-skeleton" />
        ) : (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Left column: Photos side-by-side + Interactive Local Checklist */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bp-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <strong className="font-display text-lg">Evidence Inputs ({activeCase.equipment.name})</strong>
                  <span className="font-mono text-xs" style={{ color: 'var(--accent-amber)' }}>{activeCase.equipment.id}</span>
                </div>
                {selectedEq && (
                  <div className="grid grid-cols-3 gap-2 font-mono text-xs rounded-lg border p-2.5" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                    <div>Health: <strong>{selectedEq.health_score}/100</strong></div>
                    <div>Vib: <strong>{selectedEq.vibration_mm_s} mm/s</strong></div>
                    <div>Temp: <strong>{selectedEq.temperature_c}°C</strong></div>
                  </div>
                )}

                {activeCase.images.length > 0 ? (
                  <div className="space-y-3">
                    {activeCase.images.map((im, idx) => (
                      <div key={im.id} className="rounded-lg border p-2.5 space-y-1.5" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                        <div className="relative">
                          <img src={im.url} alt={`Evidence #${idx + 1}`} className="w-full h-36 object-cover rounded" />
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded font-mono text-xs font-bold" style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}>
                            Finding #{idx + 1}
                          </span>
                        </div>
                        {im.notes && <p className="text-xs" style={{ color: 'var(--muted)' }}>Note: {im.notes}</p>}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border p-3 text-sm" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
                    No photos uploaded yet — using live telemetry and guided visual inspection checklist.{' '}
                    <button type="button" onClick={() => void goToStep('image')} className="underline font-semibold" style={{ color: 'var(--accent-teal)' }}>
                      Add photo →
                    </button>
                  </div>
                )}
              </div>

              {/* Guided Inspection Checklist (interactive in local mode or supplemental) */}
              {diag?.checklist && diag.checklist.length > 0 && (
                <div className="bp-card p-5 space-y-3">
                  <div className="flex items-center gap-2 font-display text-lg font-bold">
                    <CheckSquare className="w-5 h-5" style={{ color: 'var(--accent-teal)' }} />
                    <span>Guided Visual Inspection Checklist</span>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>
                    {diag.mode === 'local-checklist'
                      ? 'Local knowledge mode is active: tick physical cues observed on the machine and recompute ranked faults.'
                      : 'Supplemental manual inspection items:'}
                  </p>
                  <div className="space-y-2">
                    {diag.checklist.map((item, idx) => {
                      const checked = checkedItems.includes(item);
                      return (
                        <label
                          key={idx}
                          className="flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer text-sm"
                          style={{ borderColor: checked ? 'var(--accent-teal)' : 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={e => {
                              const next = e.target.checked
                                ? [...checkedItems, item]
                                : checkedItems.filter(x => x !== item);
                              setCheckedItems(next);
                            }}
                            className="mt-1"
                          />
                          <span>{item}</span>
                        </label>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGuidedRecompute(checkedItems)}
                    className="tap-target w-full rounded-lg font-semibold text-sm py-2.5 inline-flex items-center justify-center gap-2"
                    style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>{busy ? 'Recomputing…' : 'Recompute Diagnosis'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Right column: Warnings First + Ranked Probable Faults + Citations + Next Step */}
            <div className="lg:col-span-7 space-y-4">
              {diag && (
                <div className="bp-card p-5 space-y-4">
                  <div className="rounded-lg border p-3.5 text-[15px]" style={{ borderColor: 'var(--danger)', backgroundColor: 'rgba(255,92,92,0.08)' }}>
                    <div className="font-semibold flex items-center gap-2 mb-1" style={{ color: 'var(--danger)' }}>
                      <ShieldAlert className="w-4 h-4" /> Safety Warnings First
                    </div>
                    <ul className="list-disc pl-5 space-y-1">
                      {(diag.warnings.length ? diag.warnings : ['Apply LOTO isolation and verify zero energy before physical contact.']).map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-3">
                    <h2 className="font-display text-2xl font-bold">Ranked Probable Faults</h2>
                    {diag.faults.map((f, idx) => (
                      <div key={idx} className="rounded-xl border p-4 space-y-2" style={{ borderColor: idx === 0 ? 'var(--accent-amber)' : 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {typeof f.imageIndex === 'number' && activeCase.images.length > 0 && (
                              <span className="px-2 py-0.5 rounded font-mono text-xs font-bold" style={{ backgroundColor: 'rgba(255,176,32,0.2)', color: 'var(--accent-amber)' }}>
                                Photo #{f.imageIndex + 1}
                              </span>
                            )}
                            <strong className="text-[17px]">{idx + 1}. {f.name}</strong>
                          </div>
                          <span className="font-mono text-sm font-bold" style={{ color: 'var(--accent-amber)' }}>
                            {f.confidence}% confidence
                          </span>
                        </div>
                        <p className="text-sm" style={{ color: 'var(--text)' }}>
                          <strong>Evidence:</strong> {f.evidence}
                        </p>
                        <p className="text-sm" style={{ color: 'var(--muted)' }}>
                          <strong>Probable Causes:</strong> {f.causes.join('; ')}
                        </p>
                        <p className="text-sm" style={{ color: 'var(--accent-teal)' }}>
                          <strong>Recommended Safe Actions:</strong> {f.actions.join(' ')}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-lg border px-3.5 py-2.5 text-xs font-mono" style={{ borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)' }}>
                    Advisory Notice: Grounded hypothesis only — verify all fault measurements with qualified personnel before teardown.
                  </div>

                  {diag.citations.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {diag.citations.map(c => <CitationChip key={c.id} citation={c} />)}
                    </div>
                  )}
                </div>
              )}

              {nextSuggestion && (
                <NextStepCard
                  title={nextSuggestion.title}
                  reason={nextSuggestion.reason}
                  continueLabel="Open Maintenance Schedule"
                  onContinue={() => void goToStep('schedule')}
                />
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // STANDALONE DIAGNOSIS VIEW (when accessed directly without an active Guided Case)
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl md:text-[44px] font-bold">Fault Diagnosis & Photo Inspection</h1>
        <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
          Combines live sensor telemetry, reported symptoms, optional photo inspection, and OEM manual triage.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleDiagnoseStandalone} className="lg:col-span-5 bp-card p-5 space-y-4">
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
