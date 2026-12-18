import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, AlertTriangle, ArrowLeft, Flame, QrCode, RefreshCw, Send } from 'lucide-react';
import { QrAssetModal } from '../components/QrAssetModal.js';
import { MachineIllustration } from '../design/MachineArt/MachineIllustration.js';
import { useTelemetrySSE } from '../hooks/useSSE.js';
import { api, Equipment } from '../lib/api.js';

export const AssetTwinPage: React.FC = () => {
  const { id = 'P-101' } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<any>(null);
  const [showQr, setShowQr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  const { connected, liveEquipment, latestReading } = useTelemetrySSE(id);

  const load = async () => {
    const res = await api.getEquipmentDetail(id);
    setDetail(res);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!latestReading || latestReading.equipment_id !== id) return;
    setDetail((prev: any) => {
      if (!prev) return prev;
      const prevHist = prev.history || [];
      if (prevHist.some((h: any) => h.id === latestReading.id)) return prev;
      return {
        ...prev,
        history: [...prevHist.slice(-59), latestReading],
      };
    });
  }, [latestReading, id]);

  const equipment: Equipment | undefined = liveEquipment.get(id) || detail?.equipment;

  const injectFault = async () => {
    if (!equipment) return;
    setBusy(true);
    try {
      const faultType = equipment.type === 'hydraulic_press' ? 'hydraulic_overheat' : equipment.type === 'compressor' ? 'compressor_overtemp' : 'bearing_failure';
      await api.simulateFault(equipment.id, faultType);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const resetFault = async () => {
    if (!equipment) return;
    setBusy(true);
    try {
      await api.resetTelemetry(equipment.id);
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (!detail || !equipment) {
    return <div className="h-72 rounded-xl bp-skeleton" />;
  }

  const chartData = (detail.history || []).slice(-24).map((h: any) => ({
    time: String(h.recorded_at).slice(5, 16).replace('T', ' '),
    vibration: h.vibration_mm_s,
    temperature: h.temperature_c,
    health: h.health_score,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/" className="tap-target px-3 rounded-lg border inline-flex items-center justify-center" style={{ borderColor: 'var(--line)' }} aria-label="Back to Command Center">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="font-mono text-xs uppercase flex items-center gap-2" style={{ color: 'var(--accent-teal)' }}>
              <Activity className="w-3.5 h-3.5" />
              <span>Digital Twin · {equipment.id} · SSE {connected ? 'LIVE' : 'SYNC'}</span>
            </div>
            <h1 className="font-display text-3xl font-bold">{equipment.name}</h1>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void injectFault()}
            className="tap-target px-4 rounded-lg font-semibold text-sm inline-flex items-center gap-2"
            style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
          >
            <Flame className="w-4 h-4" /> Simulate Bearing Failure
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void resetFault()}
            className="tap-target px-3.5 rounded-lg border text-sm inline-flex items-center gap-1.5"
            style={{ borderColor: 'var(--line)' }}
          >
            <RefreshCw className="w-4 h-4" /> Reset Baseline
          </button>
          <button
            type="button"
            onClick={() => setShowQr(true)}
            className="tap-target px-3.5 rounded-lg border text-sm inline-flex items-center gap-1.5"
            style={{ borderColor: 'var(--accent-teal)', color: 'var(--accent-teal)' }}
          >
            <QrCode className="w-4 h-4" /> QR Tag
          </button>
        </div>
      </div>

      {/* Recurring Fault Detection Banner */}
      {detail.recurringFaults?.length > 0 && (
        <div className="bp-card p-4 border-l-4 flex items-center gap-3" style={{ borderLeftColor: 'var(--danger)' }}>
          <AlertTriangle className="w-5 h-5 shrink-0" style={{ color: 'var(--danger)' }} />
          <div>
            <div className="font-semibold text-[16px]" style={{ color: 'var(--danger)' }}>
              Recurring Fault Detected
            </div>
            {detail.recurringFaults.map((rf: any, i: number) => (
              <p key={i} className="text-sm">{rf.message}</p>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Twin + Live Gauges */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bp-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">Interactive Blueprint Twin</h2>
            <span className="font-mono text-xs" style={{ color: 'var(--muted)' }}>Click a glowing hotspot to ask Copilot</span>
          </div>
          <div className="h-64 rounded-xl border p-4" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
            <MachineIllustration
              type={equipment.type}
              status={equipment.status}
              interactive
              onHotspotClick={part =>
                navigate(`/copilot?equipmentId=${encodeURIComponent(equipment.id)}&q=${encodeURIComponent(`Inspect ${part} on ${equipment.name} (${equipment.id})`)}`)
              }
            />
          </div>
          <div className="grid grid-cols-5 gap-2 font-mono text-center text-xs">
            <div className="rounded border p-2" style={{ borderColor: 'var(--line)' }}>
              <div style={{ color: 'var(--muted)' }}>TEMP</div>
              <div className="text-base font-bold mt-0.5">{equipment.temperature_c}°C</div>
            </div>
            <div className="rounded border p-2" style={{ borderColor: 'var(--line)' }}>
              <div style={{ color: 'var(--muted)' }}>VIB</div>
              <div className="text-base font-bold mt-0.5">{equipment.vibration_mm_s} mm/s</div>
            </div>
            <div className="rounded border p-2" style={{ borderColor: 'var(--line)' }}>
              <div style={{ color: 'var(--muted)' }}>PRESS</div>
              <div className="text-base font-bold mt-0.5">{equipment.pressure_bar} bar</div>
            </div>
            <div className="rounded border p-2" style={{ borderColor: 'var(--line)' }}>
              <div style={{ color: 'var(--muted)' }}>RPM</div>
              <div className="text-base font-bold mt-0.5">{equipment.rpm}</div>
            </div>
            <div className="rounded border p-2" style={{ borderColor: 'var(--line)' }}>
              <div style={{ color: 'var(--muted)' }}>AMPS</div>
              <div className="text-base font-bold mt-0.5">{equipment.current_a}A</div>
            </div>
          </div>
        </div>

        {/* RUL + Trend Chart */}
        <div className="lg:col-span-6 bp-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold">Telemetry Trend & RUL Projection</h2>
            <span className="font-mono text-sm font-bold" style={{ color: 'var(--accent-amber)' }}>
              RUL ~{detail.rul.estimatedDaysRemaining}d ({detail.rul.confidenceBand.lowDays}–{detail.rul.confidenceBand.highDays}d)
            </span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <XAxis dataKey="time" hide />
                <YAxis stroke="#8FA3C0" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: '#121B2E', borderColor: '#22304A', color: '#E8EEF8' }} />
                <Line type="monotone" dataKey="vibration" stroke="#FFB020" strokeWidth={2} dot={false} name="Vibration (mm/s)" />
                <Line type="monotone" dataKey="temperature" stroke="#FF5C5C" strokeWidth={2} dot={false} name="Temp (°C)" />
                <Line type="monotone" dataKey="health" stroke="#1FD1B5" strokeWidth={2} dot={false} name="Health" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <form
            onSubmit={e => {
              e.preventDefault();
              if (!quickQuery.trim()) return;
              navigate(`/copilot?equipmentId=${encodeURIComponent(equipment.id)}&q=${encodeURIComponent(quickQuery.trim())}`);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={quickQuery}
              onChange={e => setQuickQuery(e.target.value)}
              placeholder={`Ask Copilot about ${equipment.name}…`}
              className="tap-target flex-1 rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
            />
            <button type="submit" className="tap-target px-4 rounded-lg font-semibold text-sm inline-flex items-center gap-1.5" style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}>
              <Send className="w-4 h-4" /> Ask
            </button>
          </form>
        </div>
      </div>

      {/* Maintenance History Timeline */}
      <div className="bp-card p-5 space-y-3">
        <h2 className="font-display text-2xl font-bold">90-Day Maintenance History Timeline</h2>
        <div className="space-y-2.5">
          {detail.workOrders?.map((wo: any) => (
            <div key={wo.id} className="rounded-lg border p-3.5 flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
              <div>
                <div className="font-mono text-xs" style={{ color: 'var(--accent-teal)' }}>
                  {wo.id} · {wo.due_date} · {wo.fault_category || 'Maintenance'}
                </div>
                <div className="font-semibold text-[16px]">{wo.title}</div>
                <div className="text-sm" style={{ color: 'var(--muted)' }}>{wo.details}</div>
              </div>
              <span className="font-mono text-xs uppercase px-2.5 py-1 rounded border" style={{ borderColor: wo.status === 'completed' ? 'var(--accent-teal)' : 'var(--accent-amber)', color: wo.status === 'completed' ? 'var(--accent-teal)' : 'var(--accent-amber)' }}>
                {wo.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {showQr && <QrAssetModal equipmentId={equipment.id} equipmentName={equipment.name} onClose={() => setShowQr(false)} />}
    </div>
  );
};
