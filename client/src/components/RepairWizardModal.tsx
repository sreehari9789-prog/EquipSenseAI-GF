import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldAlert, Wrench, X } from 'lucide-react';
import { api, SparePart, WorkOrder, WorkOrderStep } from '../lib/api.js';
import { MarkdownBlock } from './MarkdownBlock.js';

interface RepairWizardModalProps {
  equipmentId: string;
  equipmentName: string;
  suggestedSteps: string[];
  warnings: string[];
  existingWorkOrder?: WorkOrder | null;
  onUpdated?: () => void;
  onClose: () => void;
}

export const RepairWizardModal: React.FC<RepairWizardModalProps> = ({
  equipmentId,
  equipmentName,
  suggestedSteps,
  warnings,
  existingWorkOrder = null,
  onUpdated,
  onClose,
}) => {
  const [workOrder, setWorkOrder] = useState<WorkOrder | null>(existingWorkOrder);
  const [steps, setSteps] = useState<WorkOrderStep[]>(existingWorkOrder?.steps || []);
  const [parts, setParts] = useState<SparePart[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (existingWorkOrder) {
      api.getSpares(equipmentId).then(r => setParts(r.recommendations.slice(0, 4))).catch(() => undefined);
    }
  }, [existingWorkOrder, equipmentId]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const initializeWizard = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.createWorkOrder({
        equipmentId,
        title: `Guided repair — ${equipmentName}`,
        details: `Created from AI Copilot guided repair procedure. Safety gate required before execution.`,
        steps: suggestedSteps.length > 0 ? suggestedSteps : undefined,
      });
      setWorkOrder(res.workOrder);
      setSteps(res.steps);
      setParts(res.suggestedParts);
      onUpdated?.();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleStep = async (step: WorkOrderStep) => {
    if (!workOrder) return;
    setError('');
    try {
      const res = await api.updateWorkOrderStep(workOrder.id, step.id, !step.completed);
      setSteps(res.steps);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const refreshOrder = async () => {
    if (!workOrder) return;
    const res = await api.getWorkOrders(equipmentId);
    const latest = res.workOrders.find(w => w.id === workOrder.id);
    if (latest) {
      setWorkOrder(latest);
      if (latest.steps) setSteps(latest.steps);
    }
  };

  const markComplete = async () => {
    if (!workOrder) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.updateWorkOrderStatus(workOrder.id, 'completed');
      setWorkOrder(res.workOrder);
      onUpdated?.();
      setTimeout(() => onClose(), 700);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" role="dialog" aria-modal="true" aria-label="Guided repair wizard">
      <div className="bp-card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Wrench className="w-5 h-5" style={{ color: 'var(--accent-amber)' }} />
            <h2 className="font-display text-2xl font-bold">Guided Repair Wizard</h2>
          </div>
          <button type="button" onClick={onClose} className="tap-target px-3 rounded-lg border" style={{ borderColor: 'var(--line)' }} aria-label="Close wizard">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-lg border p-3.5 text-[15px]" style={{ borderColor: 'var(--danger)', backgroundColor: 'rgba(255,92,92,0.08)' }}>
          <div className="font-semibold flex items-center gap-2 mb-1" style={{ color: 'var(--danger)' }}>
            <ShieldAlert className="w-4 h-4" /> Safety Warnings First
          </div>
          <ul className="list-disc pl-5 space-y-1">
            {warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </div>

        {!workOrder ? (
          <div className="space-y-4">
            <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
              Convert this Copilot procedure into a tracked work order for <strong>{equipmentName}</strong> with step checkboxes, required parts, and LOTO safety gate enforcement.
            </p>
            <div className="space-y-2">
              {suggestedSteps.map((s, idx) => (
                <div key={idx} className="rounded-lg border p-2.5 text-[15px] flex items-start gap-2" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                  <span className="font-mono font-bold shrink-0" style={{ color: 'var(--accent-teal)' }}>#{idx + 1}</span>
                  <MarkdownBlock content={s} className="text-[15px] flex-1" />
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void initializeWizard()}
              disabled={busy}
              className="tap-target w-full rounded-lg font-semibold text-[16px] px-4 py-3"
              style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
            >
              {busy ? 'Creating Work Order…' : 'Create Tracked Work Order & Start Wizard'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
              <div>
                <div className="font-mono text-sm" style={{ color: 'var(--accent-teal)' }}>{workOrder.id}</div>
                <div className="font-semibold">{workOrder.title}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs px-2.5 py-1 rounded border" style={{ borderColor: workOrder.safety_signed_off ? 'var(--accent-teal)' : 'var(--danger)', color: workOrder.safety_signed_off ? 'var(--accent-teal)' : 'var(--danger)' }}>
                  LOTO Gate: {workOrder.safety_signed_off ? 'SIGNED' : 'LOCKED'}
                </span>
                {!workOrder.safety_signed_off && (
                  <Link
                    to={`/safety?equipmentId=${encodeURIComponent(equipmentId)}&workOrderId=${encodeURIComponent(workOrder.id)}`}
                    className="tap-target px-3 py-1.5 rounded-lg text-sm font-semibold inline-flex items-center"
                    style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
                  >
                    Sign LOTO Now →
                  </Link>
                )}
                <button type="button" onClick={() => void refreshOrder()} className="text-xs font-mono underline" style={{ color: 'var(--info)' }}>
                  Refresh
                </button>
              </div>
            </div>

            {parts.length > 0 && (
              <div>
                <div className="text-sm font-mono uppercase mb-1.5" style={{ color: 'var(--muted)' }}>Auto-Suggested Spare Parts</div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {parts.map(p => (
                    <div key={p.id} className="rounded-lg border p-2.5 text-sm" style={{ borderColor: 'var(--line)' }}>
                      <div className="font-semibold">{p.name}</div>
                      <div className="font-mono text-xs" style={{ color: 'var(--muted)' }}>
                        {p.part_number} · Stock: {p.stock} · Bin {p.location_bin}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              {steps.map(st => (
                <label
                  key={st.id}
                  className="tap-target flex items-start gap-3 rounded-lg border p-3 cursor-pointer"
                  style={{ borderColor: st.completed ? 'var(--accent-teal)' : 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}
                >
                  <input
                    type="checkbox"
                    checked={st.completed}
                    onChange={() => void toggleStep(st)}
                    className="mt-1 w-5 h-5 accent-teal-400"
                  />
                  <div className="flex-1">
                    <div className={`text-[15px] flex items-start gap-1.5 ${st.completed ? 'line-through opacity-70' : ''}`}>
                      <span className="font-mono font-bold shrink-0">Step {st.step_order}:</span>
                      <MarkdownBlock content={st.instruction} className="text-[15px] flex-1" />
                    </div>
                    {st.safety_note && (
                      <div className="text-xs mt-1" style={{ color: 'var(--accent-amber)' }}>
                        {st.safety_note}
                      </div>
                    )}
                  </div>
                </label>
              ))}
            </div>

            {error && (
              <div className="rounded-lg border p-3 text-sm" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => void markComplete()}
                disabled={busy || workOrder.status === 'completed'}
                className="tap-target px-4 py-2.5 rounded-lg font-semibold inline-flex items-center gap-2"
                style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
              >
                <CheckCircle2 className="w-5 h-5" />
                {workOrder.status === 'completed' ? 'Completed & Logged' : 'Complete & Log Repair'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
