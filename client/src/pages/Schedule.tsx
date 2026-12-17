import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, CheckCircle2, DollarSign, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api.js';

export const SchedulePage: React.FC = () => {
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'gantt'>('list');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState('');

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-[44px] font-bold">Predictive Scheduler & RUL</h1>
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
                    {/* Confidence band */}
                    <div
                      className="absolute top-1.5 bottom-1.5 rounded opacity-30"
                      style={{ left: `${(low / 90) * 100}%`, width: `${Math.max(4, ((high - low) / 90) * 100)}%`, backgroundColor: barColor }}
                    />
                    {/* Expected RUL bar */}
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

                {/* RUL Countdown & Cost Calculator */}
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
