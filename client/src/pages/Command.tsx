import React, { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Flame,
  History,
  Mic,
  PlayCircle,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { AlertTicker } from '../components/AlertTicker.js';
import { CaseHistoryModal } from '../components/CaseHistoryModal.js';
import { HealthRing } from '../components/HealthRing.js';
import { QrAssetModal } from '../components/QrAssetModal.js';
import { ExplodedHeroMachine } from '../design/MachineArt/ExplodedHeroMachine.js';
import { MachineIllustration } from '../design/MachineArt/MachineIllustration.js';
import { useGuidedFlow } from '../hooks/useGuidedFlow.js';
import { useTelemetrySSE } from '../hooks/useSSE.js';
import { AlertItem, api, Equipment, WorkOrder } from '../lib/api.js';
import { useAppStore } from '../lib/store.js';

export const CommandPage: React.FC = () => {
  const navigate = useNavigate();
  const { setSelectedEquipmentId } = useAppStore();
  const { startGuidedFlow, activeCase, resumeCase, caseHistory, busy: flowBusy } = useGuidedFlow();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [quickPrompt, setQuickPrompt] = useState('');
  const [qrAsset, setQrAsset] = useState<Equipment | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [busyFaultId, setBusyFaultId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const { connected, liveEquipment, liveAlert } = useTelemetrySSE();

  const loadData = useCallback(async () => {
    try {
      const dash = await api.getDashboard();
      setEquipment(dash.equipment || []);
      setWorkOrders(dash.workOrders || []);
      setAlerts(dash.activeAlerts || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (liveAlert) {
      void loadData();
    }
  }, [liveAlert, loadData]);

  const mergedEquipment = useMemo(() => {
    return equipment
      .map(eq => liveEquipment.get(eq.id) || eq)
      .sort((a, b) => a.health_score - b.health_score);
  }, [equipment, liveEquipment]);

  const avgHealth = useMemo(() => {
    if (!mergedEquipment.length) return 0;
    return Math.round(mergedEquipment.reduce((s, e) => s + e.health_score, 0) / mergedEquipment.length);
  }, [mergedEquipment]);

  const downtimeRiskScore = Math.max(0, Math.min(99, 100 - avgHealth + mergedEquipment.filter(e => e.status === 'critical').length * 6));

  const simulateBearingFault = async (eq: Equipment) => {
    setBusyFaultId(eq.id);
    setToast('');
    try {
      const faultType = eq.type === 'hydraulic_press' ? 'hydraulic_overheat' : eq.type === 'compressor' ? 'compressor_overtemp' : 'bearing_failure';
      await api.simulateFault(eq.id, faultType);
      setToast(`Fault injected on ${eq.name} (${eq.id}) — telemetry ramping and anomaly alert triggered.`);
      await loadData();
    } catch (e: any) {
      setToast(e.message || 'Fault simulation failed');
    } finally {
      setBusyFaultId(null);
    }
  };

  const resetAsset = async (eq: Equipment) => {
    setBusyFaultId(eq.id);
    try {
      await api.resetTelemetry(eq.id);
      setToast(`Restored baseline telemetry on ${eq.name}.`);
      await loadData();
    } finally {
      setBusyFaultId(null);
    }
  };

  const handleQuickCopilot = (e: FormEvent) => {
    e.preventDefault();
    if (!quickPrompt.trim()) return;
    navigate(`/copilot?q=${encodeURIComponent(quickPrompt.trim())}`);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-44 rounded-xl bp-skeleton" />
        <div className="grid md:grid-cols-3 gap-4">
          <div className="h-56 rounded-xl bp-skeleton" />
          <div className="h-56 rounded-xl bp-skeleton" />
          <div className="h-56 rounded-xl bp-skeleton" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Blueprint Row */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bp-card p-5 md:p-6 grid lg:grid-cols-12 gap-6 items-center"
      >
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--accent-teal)' }}>
            <Activity className="w-4 h-4" />
            <span>SSE Stream: {connected ? 'LIVE' : 'CONNECTING'} · Sample Plant Telemetry</span>
          </div>
          <h1 className="font-display text-3xl md:text-[44px] font-bold leading-tight">
            Plant Command Center
          </h1>
          <p className="text-[17px]" style={{ color: 'var(--muted)' }}>
            Speak a fault once in Copilot and let the Guided Flow walk you through Photos, Diagnosis, Schedule, Spare Parts, and Case PDF—or inspect any asset twin below.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={flowBusy}
              onClick={() => void startGuidedFlow()}
              className="tap-target px-5 py-2.5 rounded-lg font-semibold text-[16px] inline-flex items-center gap-2 shadow-sm"
              style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
            >
              <PlayCircle className="w-5 h-5" />
              <span>Start Guided Flow</span>
            </button>
            {activeCase && (
              <button
                type="button"
                onClick={() => void resumeCase(activeCase, true)}
                className="tap-target px-4 py-2.5 rounded-lg border font-semibold text-[15px] inline-flex items-center gap-2"
                style={{ borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)' }}
              >
                <span>Resume Case #{activeCase.id}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className="tap-target px-4 py-2.5 rounded-lg border font-semibold text-[15px] inline-flex items-center gap-2"
              style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
            >
              <History className="w-4 h-4" />
              <span>Cases ({caseHistory.length})</span>
            </button>
          </div>

          {/* Quick Ask Copilot Bar */}
          <form onSubmit={handleQuickCopilot} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={quickPrompt}
              onChange={e => setQuickPrompt(e.target.value)}
              placeholder="Ask Copilot: Why is pump P-101 vibrating?"
              aria-label="Quick Ask Copilot"
              className="tap-target flex-1 rounded-lg border px-4 py-2.5 text-[16px]"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
            />
            <button
              type="button"
              onClick={() => navigate('/copilot?voice=1')}
              className="tap-target px-3.5 rounded-lg border inline-flex items-center justify-center gap-2"
              style={{ borderColor: 'var(--accent-teal)', color: 'var(--accent-teal)' }}
              aria-label="Open Voice Copilot"
              title="Open Voice Copilot"
            >
              <Mic className="w-5 h-5" />
            </button>
            <button
              type="submit"
              className="tap-target px-5 rounded-lg font-semibold text-[16px] inline-flex items-center justify-center gap-2"
              style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
            >
              <span>Ask Copilot</span>
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        <div className="lg:col-span-6 grid sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-8 rounded-xl border p-3" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
            <ExplodedHeroMachine
              onSelectHotspot={topic => navigate(`/copilot?q=${encodeURIComponent(topic)}`)}
            />
          </div>
          <div className="sm:col-span-4 flex flex-col items-center gap-3">
            <HealthRing score={avgHealth} label="Fleet Health" />
            <div className="w-full rounded-lg border p-3 text-center" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
              <div className="font-mono text-xs uppercase" style={{ color: 'var(--muted)' }}>Downtime Risk</div>
              <div className="font-mono text-2xl font-bold" style={{ color: downtimeRiskScore > 45 ? 'var(--danger)' : 'var(--accent-amber)' }}>
                {downtimeRiskScore}%
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {toast && (
        <div role="status" className="rounded-lg border px-4 py-3 text-[15px] font-medium" style={{ borderColor: 'var(--accent-amber)', backgroundColor: 'var(--panel)', color: 'var(--accent-amber)' }}>
          {toast}
        </div>
      )}

      {/* Live Alert Ticker */}
      <AlertTicker alerts={alerts} onUpdated={() => void loadData()} />

      {/* Risk-Ranked Fleet Cards */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl md:text-[32px] font-bold">
            Risk-Ranked Assets ({mergedEquipment.length})
          </h2>
          <Link to="/schedule" className="text-[16px] font-semibold inline-flex items-center gap-1" style={{ color: 'var(--accent-teal)' }}>
            Open Predictive Scheduler <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {mergedEquipment.map(eq => {
            const badgeColor =
              eq.status === 'critical' ? 'var(--danger)' : eq.status === 'warning' ? 'var(--accent-amber)' : 'var(--accent-teal)';
            return (
              <article key={eq.id} className="bp-card p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                      {eq.id} · {eq.location}
                    </div>
                    <h3 className="font-display text-xl font-bold mt-0.5">{eq.name}</h3>
                  </div>
                  <span
                    className="font-mono text-xs uppercase font-bold px-2.5 py-1 rounded border shrink-0"
                    style={{ borderColor: badgeColor, color: badgeColor }}
                  >
                    {eq.status}
                  </span>
                </div>

                <div className="h-32 rounded-lg border p-2" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                  <MachineIllustration type={eq.type} status={eq.status} />
                </div>

                <div className="grid grid-cols-3 gap-2 font-mono text-sm">
                  <div className="rounded border p-2" style={{ borderColor: 'var(--line)' }}>
                    <div className="text-[12px]" style={{ color: 'var(--muted)' }}>Health</div>
                    <div className="font-bold" style={{ color: badgeColor }}>{eq.health_score}/100</div>
                  </div>
                  <div className="rounded border p-2" style={{ borderColor: 'var(--line)' }}>
                    <div className="text-[12px]" style={{ color: 'var(--muted)' }}>Vibration</div>
                    <div className="font-bold">{eq.vibration_mm_s} mm/s</div>
                  </div>
                  <div className="rounded border p-2" style={{ borderColor: 'var(--line)' }}>
                    <div className="text-[12px]" style={{ color: 'var(--muted)' }}>Temp</div>
                    <div className="font-bold">{eq.temperature_c}°C</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    to={`/asset/${encodeURIComponent(eq.id)}`}
                    onClick={() => setSelectedEquipmentId(eq.id)}
                    className="tap-target flex-1 px-3 py-2 rounded-lg font-semibold text-sm text-center inline-flex items-center justify-center"
                    style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
                  >
                    Digital Twin
                  </Link>
                  <button
                    type="button"
                    disabled={busyFaultId === eq.id}
                    onClick={() => void simulateBearingFault(eq)}
                    className="tap-target px-3 py-2 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5"
                    style={{ borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)' }}
                    title="Inject simulated fault for live demo"
                  >
                    <Flame className="w-4 h-4" />
                    <span>Simulate fault</span>
                  </button>
                  {eq.status !== 'healthy' && (
                    <button
                      type="button"
                      disabled={busyFaultId === eq.id}
                      onClick={() => void resetAsset(eq)}
                      className="tap-target px-2.5 rounded-lg border inline-flex items-center justify-center"
                      style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
                      aria-label={`Reset ${eq.name} telemetry`}
                      title="Reset baseline telemetry"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setQrAsset(eq)}
                    className="tap-target px-2.5 rounded-lg border inline-flex items-center justify-center"
                    style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
                    aria-label={`Show QR code for ${eq.name}`}
                    title="QR Asset Tag"
                  >
                    <QrCode className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Today's Work Orders */}
      <section className="bp-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wrench className="w-5 h-5" style={{ color: 'var(--accent-amber)' }} />
            <h2 className="font-display text-2xl font-bold">Open Work Orders & Safety Gates</h2>
          </div>
          <Link to="/safety" className="text-[15px] font-semibold inline-flex items-center gap-1" style={{ color: 'var(--accent-amber)' }}>
            <ShieldAlert className="w-4 h-4" /> Safety Center
          </Link>
        </div>

        <div className="grid md:grid-cols-2 gap-3">
          {workOrders
            .filter(w => w.status !== 'completed')
            .slice(0, 6)
            .map(wo => (
              <div key={wo.id} className="rounded-lg border p-3.5 flex items-center justify-between gap-3" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                <div className="min-w-0">
                  <div className="font-mono text-xs" style={{ color: 'var(--accent-teal)' }}>
                    {wo.id} · {wo.equipment_name || wo.equipment_id} · Due {wo.due_date}
                  </div>
                  <div className="font-semibold text-[16px] truncate">{wo.title}</div>
                </div>
                <Link
                  to={`/safety?equipmentId=${encodeURIComponent(wo.equipment_id)}&workOrderId=${encodeURIComponent(wo.id)}`}
                  className="tap-target font-mono text-xs px-3 py-1.5 rounded border shrink-0 inline-flex items-center hover:opacity-90"
                  style={{
                    borderColor: wo.safety_signed_off ? 'var(--accent-teal)' : 'var(--danger)',
                    color: wo.safety_signed_off ? 'var(--accent-teal)' : 'var(--danger)',
                  }}
                >
                  {wo.safety_signed_off ? 'LOTO OK · Manage →' : 'Sign LOTO →'}
                </Link>
              </div>
            ))}
        </div>
      </section>

      {qrAsset && (
        <QrAssetModal
          equipmentId={qrAsset.id}
          equipmentName={qrAsset.name}
          onClose={() => setQrAsset(null)}
        />
      )}
      {showHistory && <CaseHistoryModal onClose={() => setShowHistory(false)} />}
    </div>
  );
};
