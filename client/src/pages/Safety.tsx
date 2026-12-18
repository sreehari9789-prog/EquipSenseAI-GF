import React, { FormEvent, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Lock, ShieldAlert, Unlock, Wrench } from 'lucide-react';
import { RepairWizardModal } from '../components/RepairWizardModal.js';
import { api, Equipment, WorkOrder } from '../lib/api.js';
import { useAppStore } from '../lib/store.js';

const DEFAULT_LOTO_STEPS = [
  'Notify line operator and perform normal HMI machine shutdown',
  'Open main MCC disconnect / isolation valve and apply personal padlock & danger tag',
  'Release stored energy (bleed hydraulic/air pressure to 0.0 bar, discharge VFD capacitors)',
  'Perform try-test & live-dead-live voltage check confirming zero energy',
];

const DEFAULT_PPE = [
  'ANSI Z87.1 Safety Glasses with side shields',
  'Steel-toe puncture-resistant footwear',
  'Voltage-rated / thermal / oil-resistant gloves as hazard requires',
  'Hearing protection (>85 dBA zones)',
];

export const SafetyPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { selectedEquipmentId, setSelectedEquipmentId } = useAppStore();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [checklists, setChecklists] = useState<any[]>([]);
  const [targetEqId, setTargetEqId] = useState(searchParams.get('equipmentId') || selectedEquipmentId || 'EQ-1003');
  const [targetWoId, setTargetWoId] = useState(searchParams.get('workOrderId') || '');
  const [lotoChecked, setLotoChecked] = useState<boolean[]>(DEFAULT_LOTO_STEPS.map(() => false));
  const [ppeChecked, setPpeChecked] = useState<boolean[]>(DEFAULT_PPE.map(() => false));
  const [zeroEnergy, setZeroEnergy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wizardWo, setWizardWo] = useState<WorkOrder | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const [eqRes, woRes, scRes] = await Promise.all([
      api.getEquipmentList(),
      api.getWorkOrders(),
      api.getSafetyChecklists(),
    ]);
    setEquipment(eqRes.equipment || []);
    setWorkOrders(woRes.workOrders || []);
    setChecklists(scRes.checklists || []);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSignLoto = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setStatusMsg('');
    try {
      const res = await api.signSafetyChecklist({
        equipmentId: targetEqId,
        workOrderId: targetWoId || null,
        checklistType: 'loto',
        lotoSteps: DEFAULT_LOTO_STEPS.map((step, i) => ({ step, verified: lotoChecked[i] })),
        ppeItems: DEFAULT_PPE.map((item, i) => ({ item, checked: ppeChecked[i] })),
        hazards: ['Electrical supply', 'Stored fluid/mechanical energy'],
        zeroEnergyVerified: zeroEnergy,
      });
      setStatusMsg(`LOTO Checklist ${res.checklist.id} signed off! Associated work order Safety Gate is now unlocked.`);
      setLotoChecked(DEFAULT_LOTO_STEPS.map(() => false));
      setPpeChecked(DEFAULT_PPE.map(() => false));
      setZeroEnergy(false);
      await load();
    } catch (err: any) {
      setError(err.message || 'LOTO sign-off failed');
    } finally {
      setBusy(false);
    }
  };

  const updateWoStatus = async (wo: WorkOrder, nextStatus: WorkOrder['status']) => {
    setError('');
    setStatusMsg('');
    try {
      await api.updateWorkOrderStatus(wo.id, nextStatus);
      setStatusMsg(`Work order ${wo.id} moved to ${nextStatus.replace('_', ' ')}.`);
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const openOrders = workOrders.filter(w => w.status !== 'completed');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl md:text-[44px] font-bold">Safety Center & Smart LOTO Gate</h1>
        <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
          Work orders cannot move to “In Progress” until Lockout/Tagout and Zero-Energy Verification are signed off.
        </p>
      </div>

      {statusMsg && (
        <div role="status" className="rounded-lg border p-3.5 text-[15px]" style={{ borderColor: 'var(--accent-teal)', color: 'var(--accent-teal)' }}>
          {statusMsg}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-lg border p-3.5 text-[15px]" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* LOTO Wizard */}
        <form onSubmit={handleSignLoto} className="lg:col-span-6 bp-card p-5 space-y-4">
          <h2 className="font-display text-2xl font-bold flex items-center gap-2">
            <ShieldAlert className="w-6 h-6" style={{ color: 'var(--accent-amber)' }} />
            <span>Pre-Task LOTO Checklist Wizard</span>
          </h2>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-sm font-medium block mb-1">Equipment</span>
              <select
                value={targetEqId}
                onChange={e => {
                  setTargetEqId(e.target.value);
                  setSelectedEquipmentId(e.target.value);
                }}
                className="tap-target w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
              >
                {equipment.map(eq => (
                  <option key={eq.id} value={eq.id}>{eq.id} — {eq.name}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium block mb-1">Link Work Order (unlocks Safety Gate)</span>
              <select
                value={targetWoId}
                onChange={e => setTargetWoId(e.target.value)}
                className="tap-target w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
              >
                <option value="">General Asset LOTO (no WO link)</option>
                {openOrders.map(wo => (
                  <option key={wo.id} value={wo.id}>
                    {wo.id} — {wo.equipment_id} ({wo.safety_signed_off ? 'Signed' : 'Locked'})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-2">
            <div className="font-mono text-xs uppercase" style={{ color: 'var(--accent-teal)' }}>
              1. Mandatory LOTO Isolation Steps
            </div>
            {DEFAULT_LOTO_STEPS.map((step, idx) => (
              <label
                key={step}
                className="tap-target flex items-start gap-3 rounded-lg border p-3 cursor-pointer"
                style={{ borderColor: lotoChecked[idx] ? 'var(--accent-teal)' : 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}
              >
                <input
                  type="checkbox"
                  checked={lotoChecked[idx]}
                  onChange={() => setLotoChecked(prev => prev.map((v, i) => (i === idx ? !v : v)))}
                  className="mt-1 w-5 h-5"
                />
                <span className="text-[15px]">{step}</span>
              </label>
            ))}
          </div>

          <div className="space-y-2">
            <div className="font-mono text-xs uppercase" style={{ color: 'var(--accent-amber)' }}>
              2. Required PPE Matrix
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {DEFAULT_PPE.map((item, idx) => (
                <label
                  key={item}
                  className="tap-target flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer text-sm"
                  style={{ borderColor: ppeChecked[idx] ? 'var(--accent-teal)' : 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}
                >
                  <input
                    type="checkbox"
                    checked={ppeChecked[idx]}
                    onChange={() => setPpeChecked(prev => prev.map((v, i) => (i === idx ? !v : v)))}
                    className="mt-0.5 w-4 h-4"
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>

          <label
            className="tap-target flex items-center gap-3 rounded-lg border p-3.5 cursor-pointer font-semibold"
            style={{ borderColor: zeroEnergy ? 'var(--accent-teal)' : 'var(--danger)', backgroundColor: 'rgba(255,176,32,0.08)' }}
          >
            <input
              type="checkbox"
              checked={zeroEnergy}
              onChange={e => setZeroEnergy(e.target.checked)}
              className="w-5 h-5"
            />
            <span>I confirm ZERO ENERGY (0 VAC & 0.0 bar) verified on the equipment.</span>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="tap-target w-full rounded-lg font-semibold text-[16px] py-3"
            style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
          >
            {busy ? 'Signing Checklist…' : 'Sign LOTO & Unlock Work Order'}
          </button>
        </form>

        {/* Work Order Safety Gate Monitor */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bp-card p-5 space-y-3">
            <h2 className="font-display text-2xl font-bold">Work Order Safety Gate</h2>
            <div className="space-y-2.5">
              {openOrders.map(wo => (
                <div
                  key={wo.id}
                  className="rounded-lg border p-3.5 flex flex-wrap items-center justify-between gap-3"
                  style={{ borderColor: wo.safety_signed_off ? 'var(--accent-teal)' : 'var(--danger)', backgroundColor: 'var(--panel-elevated)' }}
                >
                  <div className="min-w-[170px] flex-1">
                    <div className="font-mono text-xs flex flex-wrap items-center gap-2">
                      <span style={{ color: 'var(--accent-teal)' }}>{wo.id}</span>
                      <span>· {wo.equipment_name || wo.equipment_id}</span>
                      <span className="uppercase" style={{ color: 'var(--muted)' }}>({wo.status})</span>
                    </div>
                    <div className="font-semibold text-[15px]">{wo.title}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {wo.safety_signed_off ? (
                      <span className="font-mono text-xs px-2 py-1 rounded border inline-flex items-center gap-1" style={{ borderColor: 'var(--accent-teal)', color: 'var(--accent-teal)' }}>
                        <Unlock className="w-3.5 h-3.5" /> Signed
                      </span>
                    ) : (
                      <span className="font-mono text-xs px-2 py-1 rounded border inline-flex items-center gap-1" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
                        <Lock className="w-3.5 h-3.5" /> Gate Locked
                      </span>
                    )}
                    {wo.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => void updateWoStatus(wo, 'in_progress')}
                        className="tap-target px-3 py-1.5 rounded-lg text-sm font-semibold"
                        style={{ backgroundColor: wo.safety_signed_off ? 'var(--accent-teal)' : 'var(--panel)', color: wo.safety_signed_off ? '#0B1220' : 'var(--muted)', border: '1px solid var(--line)' }}
                      >
                        Start Work
                      </button>
                    )}
                    {wo.status === 'in_progress' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setWizardWo(wo)}
                          className="tap-target px-3 py-1.5 rounded-lg text-sm font-semibold inline-flex items-center gap-1"
                          style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
                        >
                          <Wrench className="w-3.5 h-3.5" /> Repair Wizard
                        </button>
                        <button
                          type="button"
                          onClick={() => void updateWoStatus(wo, 'completed')}
                          className="tap-target px-3 py-1.5 rounded-lg text-sm font-semibold"
                          style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
                        >
                          Complete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bp-card p-4 space-y-2">
            <h3 className="font-display text-lg font-bold">Recent Signed LOTO Logs ({checklists.length})</h3>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {checklists.map(sc => (
                <div key={sc.id} className="rounded border p-2.5 text-sm flex items-center justify-between" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--accent-teal)' }} />
                    <span><strong>{sc.id}</strong> · {sc.equipment_id} {sc.work_order_id ? `(${sc.work_order_id})` : ''}</span>
                  </div>
                  <span className="font-mono text-xs" style={{ color: 'var(--muted)' }}>{sc.signed_by}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {wizardWo && (
        <RepairWizardModal
          equipmentId={wizardWo.equipment_id}
          equipmentName={wizardWo.equipment_name || wizardWo.equipment_id}
          suggestedSteps={wizardWo.steps?.map(s => s.instruction) || []}
          warnings={['LOTO Zero-Energy Verification confirmed for this work order.']}
          existingWorkOrder={wizardWo}
          onUpdated={() => void load()}
          onClose={() => setWizardWo(null)}
        />
      )}
    </div>
  );
};
