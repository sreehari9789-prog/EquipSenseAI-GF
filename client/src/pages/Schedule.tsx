import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, CheckCircle2, DollarSign, Lock, ShieldAlert, Unlock } from 'lucide-react';
import { NextStepCard } from '../components/NextStepCard.js';
import { getNextSuggestion } from '../flow/orchestrator.js';
import { useGuidedFlow } from '../hooks/useGuidedFlow.js';
import { useVoice } from '../hooks/useVoice.js';
import { api } from '../lib/api.js';
import { useAppStore } from '../lib/store.js';

export const SchedulePage: React.FC = () => {
  const { applyCaseUpdate } = useAppStore();
  const { activeCase, goToStep } = useGuidedFlow();
  const voice = useVoice();

  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'gantt'>('list');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  // Guided case schedule + LOTO gate state
  const [caseLotoSteps, setCaseLotoSteps] = useState<string[]>([]);
  const [casePpeItems, setCasePpeItems] = useState<string[]>([]);
  const [lotoChecks, setLotoChecks] = useState<boolean[]>([]);
  const [ppeChecks, setPpeChecks] = useState<boolean[]>([]);
  const [zeroEnergy, setZeroEnergy] = useState(false);
  const [signLotoNow, setSignLotoNow] = useState(false);
  const [targetDate, setTargetDate] = useState('');
  const [caseBusy, setCaseBusy] = useState(false);
  const [caseError, setCaseError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getSchedule();
      setRecommendations(res.recommendations || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!activeCase || !activeCase.equipment) return;
    api.getCaseSchedule(activeCase.id)
      .then(res => {
        applyCaseUpdate(res.case);
        setCaseLotoSteps(res.lotoSteps || []);
        setCasePpeItems(res.ppeItems || []);
        setLotoChecks((res.lotoSteps || []).map(() => Boolean(res.case.schedule?.lotoSignedOff)));
        setPpeChecks((res.ppeItems || []).map(() => Boolean(res.case.schedule?.lotoSignedOff)));
        setZeroEnergy(Boolean(res.case.schedule?.lotoSignedOff));
        if (res.case.schedule?.recommendedDate) {
          setTargetDate(res.case.schedule.recommendedDate);
        }
      })
      .catch(err => setCaseError(err?.message || 'Unable to load case schedule'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCase?.id, activeCase?.equipment?.id, activeCase?.diagnosis?.faults?.length]);

  const handleApproveCaseSchedule = async () => {
    if (!activeCase) return;
    setCaseBusy(true);
    setCaseError('');
    setMessage('');
    try {
      const res = await api.approveCaseSchedule(activeCase.id, {
        recommendedDate: targetDate || activeCase.schedule?.recommendedDate,
        signLoto: signLotoNow,
        lotoSteps: caseLotoSteps.map((step, i) => ({ step, verified: Boolean(lotoChecks[i]) })),
        ppeItems: casePpeItems.map((item, i) => ({ item, checked: Boolean(ppeChecks[i]) })),
        zeroEnergyVerified: zeroEnergy,
      });
      applyCaseUpdate(res.case);
      setMessage(
        `Approved schedule & created Work Order ${res.workOrder.id}${res.safetyChecklist ? ` (LOTO Signed: ${res.safetyChecklist.id})` : ''}.`,
      );
      voice.speak('Parts will be needed. Open spare parts?');
      await load();
    } catch (err: any) {
      setCaseError(err?.message || 'Failed to approve schedule');
    } finally {
      setCaseBusy(false);
    }
  };

  useEffect(() => {
    const onVoiceAction = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.type === 'approve_schedule') {
        void handleApproveCaseSchedule();
      }
    };
    window.addEventListener('equipsense:voice-action', onVoiceAction);
    return () => window.removeEventListener('equipsense:voice-action', onVoiceAction);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCase?.id, targetDate, signLotoNow, zeroEnergy]);

  const approveOrder = async (equipmentId: string) => {
    setBusyId(equipmentId);
    setMessage('');
    try {
      const res = await api.createWorkOrder({ equipmentId });
      setMessage(`Created work order ${res.workOrder.id} (${res.suggestedParts.length} compatible spare parts auto-suggested). Complete LOTO in Safety Center before starting.`);
      await load();
    } catch (e: any) {
      setMessage(e.message || 'Failed to schedule work order');
    } finally {
      setBusyId(null);
    }
  };

  const sched = activeCase?.schedule;
  const nextSuggestion = getNextSuggestion(activeCase, 'schedule');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-[44px] font-bold">
            {activeCase ? 'Step 4 · Predictive Schedule & LOTO Gate' : 'Predictive Scheduler & RUL'}
          </h1>
          <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
            Risk-ranked assets with Remaining Useful Life (RUL) confidence bands and Downtime Cost Calculator (Sample Data).
          </p>
        </div>
        <div className="inline-flex rounded-lg border p-1" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel)' }}>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className="tap-target px-4 rounded-md text-sm font-semibold"
            style={viewMode === 'list' ? { backgroundColor: 'var(--accent-teal)', color: '#0B1220' } : { color: 'var(--text)' }}
          >
            Risk & Cost List
          </button>
          <button
            type="button"
            onClick={() => setViewMode('gantt')}
            className="tap-target px-4 rounded-md text-sm font-semibold"
            style={viewMode === 'gantt' ? { backgroundColor: 'var(--accent-teal)', color: '#0B1220' } : { color: 'var(--text)' }}
          >
            Gantt / RUL Timeline
          </button>
        </div>
      </div>

      {/* Active Case Predictive Schedule & Inline LOTO Gate */}
      {activeCase && activeCase.equipment && sched && (
        <section className="bp-card p-5 space-y-5 border-2" style={{ borderColor: 'var(--accent-amber)' }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-mono text-xs uppercase" style={{ color: 'var(--accent-teal)' }}>
                Active Case {activeCase.id} · {activeCase.equipment.name} ({activeCase.equipment.id})
              </div>
              <h2 className="font-display text-2xl font-bold">
                {activeCase.diagnosis?.faults?.[0]?.name || 'Recommended Maintenance Window'}
              </h2>
            </div>
            <span
              className="font-mono text-xs font-bold uppercase px-3 py-1.5 rounded border"
              style={{
                borderColor: sched.urgency === 'critical' ? 'var(--danger)' : 'var(--accent-amber)',
                color: sched.urgency === 'critical' ? 'var(--danger)' : 'var(--accent-amber)',
              }}
            >
              Urgency: {sched.urgency}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-lg border p-3.5" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
              <div className="font-mono text-xs uppercase" style={{ color: 'var(--muted)' }}>Condition Score</div>
              <div className="font-mono text-2xl font-bold mt-1">{sched.conditionScore} / 100</div>
            </div>
            <div className="rounded-lg border p-3.5" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
              <div className="font-mono text-xs uppercase" style={{ color: 'var(--muted)' }}>RUL Countdown</div>
              <div className="font-mono text-2xl font-bold mt-1" style={{ color: 'var(--accent-amber)' }}>
                ~{sched.rul} days
              </div>
              {sched.confidenceBand && (
                <div className="font-mono text-xs" style={{ color: 'var(--muted)' }}>
                  Band: {sched.confidenceBand.lowDays}–{sched.confidenceBand.highDays}d
                </div>
              )}
            </div>
            <div className="rounded-lg border p-3.5" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
              <label className="block font-mono text-xs uppercase" style={{ color: 'var(--muted)' }}>
                Recommended Date
                <input
                  type="date"
                  value={targetDate || sched.recommendedDate}
                  onChange={e => setTargetDate(e.target.value)}
                  className="mt-1 w-full rounded border px-2.5 py-1 text-sm font-mono"
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel)', color: 'var(--text)' }}
                />
              </label>
            </div>
            {sched.downtimeComparison && (
              <div className="rounded-lg border p-3.5" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                <div className="font-mono text-xs uppercase" style={{ color: 'var(--muted)' }}>Fail vs Fix Comparison</div>
                <div className="font-mono text-lg font-bold mt-1" style={{ color: 'var(--accent-teal)' }}>
                  Save ${sched.downtimeComparison.netSavings.toLocaleString()}
                </div>
                <div className="font-mono text-xs" style={{ color: 'var(--muted)' }}>
                  Fix ${sched.downtimeComparison.plannedCost} vs Fail ${sched.downtimeComparison.unplannedCost}
                </div>
              </div>
            )}
          </div>

          {/* Inline Safety LOTO Gate */}
          <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: sched.lotoSignedOff ? 'var(--accent-teal)' : 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-lg font-bold">
                {sched.lotoSignedOff ? <Unlock className="w-5 h-5" style={{ color: 'var(--accent-teal)' }} /> : <Lock className="w-5 h-5" style={{ color: 'var(--accent-amber)' }} />}
                <span>Safety (LOTO) Gate Before In-Progress Execution</span>
              </div>
              {!sched.workOrderId && (
                <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={signLotoNow}
                    onChange={e => setSignLotoNow(e.target.checked)}
                  />
                  <span>Sign LOTO & move Work Order to In Progress</span>
                </label>
              )}
            </div>

            {(signLotoNow || sched.lotoSignedOff) && (
              <div className="grid md:grid-cols-2 gap-4 pt-2">
                <div className="space-y-1.5">
                  <div className="font-mono text-xs uppercase" style={{ color: 'var(--accent-amber)' }}>LOTO Isolation Steps</div>
                  {caseLotoSteps.map((step, i) => (
                    <label key={i} className="flex items-start gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={Boolean(sched.lotoSignedOff)}
                        checked={Boolean(lotoChecks[i])}
                        onChange={e => setLotoChecks(prev => prev.map((v, idx) => (idx === i ? e.target.checked : v)))}
                        className="mt-1"
                      />
                      <span>{step}</span>
                    </label>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <div className="font-mono text-xs uppercase" style={{ color: 'var(--accent-teal)' }}>Mandatory PPE & Zero Energy</div>
                  {casePpeItems.map((item, i) => (
                    <label key={i} className="flex items-start gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={Boolean(sched.lotoSignedOff)}
                        checked={Boolean(ppeChecks[i])}
                        onChange={e => setPpeChecks(prev => prev.map((v, idx) => (idx === i ? e.target.checked : v)))}
                        className="mt-1"
                      />
                      <span>{item}</span>
                    </label>
                  ))}
                  <label className="flex items-center gap-2 text-sm font-bold pt-1 cursor-pointer" style={{ color: 'var(--danger)' }}>
                    <input
                      type="checkbox"
                      disabled={Boolean(sched.lotoSignedOff)}
                      checked={zeroEnergy}
                      onChange={e => setZeroEnergy(e.target.checked)}
                    />
                    <span>Zero-Energy Try-Test Verified (0.0 V / 0.0 bar)</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {caseError && (
            <div role="alert" className="rounded-lg border px-4 py-2.5 text-sm" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
              {caseError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            {sched.workOrderId ? (
              <div className="flex flex-wrap items-center gap-3 text-sm font-semibold" style={{ color: 'var(--accent-teal)' }}>
                <CheckCircle2 className="w-5 h-5" />
                <span>
                  Work Order <strong>{sched.workOrderId}</strong> approved ({sched.lotoSignedOff ? 'LOTO Signed · In Progress' : 'Scheduled · LOTO pending'}).
                </span>
                <Link to={`/safety?equipmentId=${encodeURIComponent(activeCase.equipment.id)}&workOrderId=${encodeURIComponent(sched.workOrderId)}`} className="underline" style={{ color: 'var(--accent-amber)' }}>
                  Open Safety Center →
                </Link>
              </div>
            ) : (
              <button
                type="button"
                disabled={caseBusy}
                onClick={() => void handleApproveCaseSchedule()}
                className="tap-target px-5 py-2.5 rounded-lg font-semibold text-sm inline-flex items-center gap-2"
                style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{caseBusy ? 'Approving Work Order…' : 'Approve Schedule & Create Work Order'}</span>
              </button>
            )}
          </div>

          {nextSuggestion && sched.workOrderId && (
            <NextStepCard
              title={nextSuggestion.title}
              reason={nextSuggestion.reason}
              continueLabel="Open Spare Parts"
              onContinue={() => void goToStep('parts')}
            />
          )}
        </section>
      )}

      {message && (
        <div role="status" className="rounded-lg border px-4 py-3 text-[15px]" style={{ borderColor: 'var(--accent-teal)', backgroundColor: 'var(--panel)', color: 'var(--accent-teal)' }}>
          {message}
        </div>
      )}

      {loading ? (
        <div className="h-64 rounded-xl bp-skeleton" />
      ) : viewMode === 'gantt' ? (
        <div className="bp-card p-5 space-y-4 overflow-x-auto">
          <div className="flex items-center justify-between font-mono text-xs uppercase" style={{ color: 'var(--muted)' }}>
            <span>Asset</span>
            <span>RUL Horizon (0 — 90 Days)</span>
          </div>
          <div className="space-y-3 min-w-[600px]">
            {recommendations.map(rec => {
              const days = Math.min(90, rec.rul.estimatedDaysRemaining);
              const low = Math.min(90, rec.rul.confidenceBand.lowDays);
              const high = Math.min(90, rec.rul.confidenceBand.highDays);
              const barColor =
                rec.priority === 'critical' ? 'var(--danger)' : rec.priority === 'high' ? 'var(--accent-amber)' : 'var(--accent-teal)';
              return (
                <div key={rec.equipment.id} className="grid grid-cols-12 items-center gap-3">
                  <div className="col-span-4">
                    <Link to={`/asset/${encodeURIComponent(rec.equipment.id)}`} className="font-semibold hover:underline">
                      {rec.equipment.name}
                    </Link>
                    <div className="font-mono text-xs" style={{ color: 'var(--muted)' }}>
                      Due {rec.dueDate} · Risk {rec.riskScore}/99
                    </div>
                  </div>
                  <div className="col-span-6 relative h-7 rounded bg-black/25 border overflow-hidden" style={{ borderColor: 'var(--line)' }}>
                    <div
                      className="absolute top-1.5 bottom-1.5 rounded opacity-30"
                      style={{ left: `${(low / 90) * 100}%`, width: `${Math.max(4, ((high - low) / 90) * 100)}%`, backgroundColor: barColor }}
                    />
                    <div
                      className="h-full rounded-l flex items-center px-2 font-mono text-xs font-bold text-[#0B1220]"
                      style={{ width: `${Math.max(10, (days / 90) * 100)}%`, backgroundColor: barColor }}
                    >
                      {rec.rul.estimatedDaysRemaining}d
                    </div>
                  </div>
                  <div className="col-span-2 text-right font-mono text-xs" style={{ color: 'var(--accent-teal)' }}>
                    Save ${rec.costBreakdown.netSavings.toLocaleString()}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {recommendations.map(rec => {
            const color =
              rec.priority === 'critical' ? 'var(--danger)' : rec.priority === 'high' ? 'var(--accent-amber)' : 'var(--accent-teal)';
            return (
              <div key={rec.equipment.id} className="bp-card p-5 grid lg:grid-cols-12 gap-4 items-center">
                <div className="lg:col-span-5 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs uppercase font-bold px-2 py-0.5 rounded border" style={{ borderColor: color, color }}>
                      {rec.priority} · Risk {rec.riskScore}
                    </span>
                    <span className="font-mono text-xs" style={{ color: 'var(--muted)' }}>Due {rec.dueDate}</span>
                  </div>
                  <Link to={`/asset/${encodeURIComponent(rec.equipment.id)}`} className="font-display text-xl font-bold hover:underline block">
                    {rec.equipment.name} ({rec.equipment.id})
                  </Link>
                  <p className="text-[15px]" style={{ color: 'var(--muted)' }}>{rec.rationale}</p>
                </div>

                <div className="lg:col-span-4 grid grid-cols-2 gap-3">
                  <div className="rounded-lg border p-3" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                    <div className="font-mono text-xs uppercase flex items-center gap-1" style={{ color: 'var(--muted)' }}>
                      <CalendarClock className="w-3.5 h-3.5" /> RUL Countdown
                    </div>
                    <div className="font-mono text-xl font-bold mt-1" style={{ color }}>
                      {rec.rul.estimatedDaysRemaining}d ({rec.rul.estimatedHoursRemaining}h)
                    </div>
                    <div className="font-mono text-xs" style={{ color: 'var(--muted)' }}>
                      Band: {rec.rul.confidenceBand.lowDays}–{rec.rul.confidenceBand.highDays}d
                    </div>
                  </div>

                  <div className="rounded-lg border p-3" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                    <div className="font-mono text-xs uppercase flex items-center gap-1" style={{ color: 'var(--muted)' }}>
                      <DollarSign className="w-3.5 h-3.5" /> Est. Savings
                    </div>
                    <div className="font-mono text-xl font-bold mt-1" style={{ color: 'var(--accent-teal)' }}>
                      ${rec.costBreakdown.netSavings.toLocaleString()}
                    </div>
                    <div className="font-mono text-xs" style={{ color: 'var(--muted)' }}>
                      Plan ${rec.costBreakdown.plannedMaintenanceCost} vs Fail ${rec.costBreakdown.unplannedFailureCost}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-3 flex flex-col gap-2">
                  {rec.alreadyScheduled ? (
                    <Link
                      to={`/safety?equipmentId=${encodeURIComponent(rec.equipment.id)}`}
                      className="tap-target rounded-lg border px-3 py-2.5 text-sm font-medium inline-flex items-center justify-center gap-2 hover:opacity-90"
                      style={{ borderColor: 'var(--accent-teal)', color: 'var(--accent-teal)' }}
                    >
                      <CheckCircle2 className="w-4 h-4" /> Scheduled · Manage LOTO →
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === rec.equipment.id}
                      onClick={() => void approveOrder(rec.equipment.id)}
                      className="tap-target px-4 py-2.5 rounded-lg font-semibold text-sm"
                      style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
                    >
                      {busyId === rec.equipment.id ? 'Creating…' : 'Approve & Create Work Order'}
                    </button>
                  )}
                  <Link
                    to={`/safety?equipmentId=${encodeURIComponent(rec.equipment.id)}`}
                    className="text-xs font-mono text-center hover:underline inline-flex items-center justify-center gap-1"
                    style={{ color: 'var(--muted)' }}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" /> Pre-check LOTO Gate
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
