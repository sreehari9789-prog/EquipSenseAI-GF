import React, { useEffect } from 'react';
import { Clock, FolderOpen, PlusCircle, X } from 'lucide-react';
import { FLOW_STEP_META } from '../flow/orchestrator.js';
import { useGuidedFlow } from '../hooks/useGuidedFlow.js';

interface CaseHistoryModalProps {
  onClose: () => void;
}

export const CaseHistoryModal: React.FC<CaseHistoryModalProps> = ({ onClose }) => {
  const { activeCase, caseHistory, refreshCases, resumeCase, startGuidedFlow } = useGuidedFlow();

  useEffect(() => {
    void refreshCases();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, refreshCases]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-label="Maintenance Case History"
    >
      <div className="bp-card w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: 'var(--line)' }}>
          <div>
            <h2 className="font-display text-2xl font-bold">Maintenance Case History</h2>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              Resume an open guided workflow or review completed diagnosis and PDF reports.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close case history"
            className="tap-target px-3 rounded-lg border inline-flex items-center"
            style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          {caseHistory.length === 0 ? (
            <div className="text-center py-8 space-y-3" style={{ color: 'var(--muted)' }}>
              <Clock className="w-8 h-8 mx-auto" />
              <p>No maintenance cases saved yet. Start your first Guided Flow case.</p>
            </div>
          ) : (
            caseHistory.map(c => {
              const isCurrent = activeCase?.id === c.id;
              return (
                <div
                  key={c.id}
                  className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{
                    borderColor: isCurrent ? 'var(--accent-teal)' : 'var(--line)',
                    backgroundColor: 'var(--panel-elevated)',
                  }}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold" style={{ color: 'var(--accent-teal)' }}>
                        {c.id}
                      </span>
                      <span className="font-semibold">
                        {c.equipment ? `${c.equipment.name} (${c.equipment.id})` : 'Unassigned Machine'}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded font-mono text-[11px] uppercase"
                        style={{
                          backgroundColor: c.status === 'completed' ? 'rgba(31,209,181,0.16)' : 'rgba(255,176,32,0.16)',
                          color: c.status === 'completed' ? 'var(--accent-teal)' : 'var(--accent-amber)',
                        }}
                      >
                        {c.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-sm" style={{ color: 'var(--muted)' }}>
                      Step: {FLOW_STEP_META[c.currentStep]?.label || c.currentStep} · {c.completedSteps.length}/6 completed · Updated{' '}
                      {new Date(c.updatedAt).toLocaleString()}
                    </div>
                    {c.symptoms.length > 0 && (
                      <div className="text-xs font-mono" style={{ color: 'var(--text)' }}>
                        Symptoms: {c.symptoms.join(', ')}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      await resumeCase(c, true);
                      onClose();
                    }}
                    className="tap-target px-4 rounded-lg font-semibold text-sm inline-flex items-center gap-1.5 shrink-0"
                    style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
                  >
                    <FolderOpen className="w-4 h-4" />
                    <span>{c.status === 'completed' ? 'Review' : 'Resume'}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="p-4 border-t flex items-center justify-between" style={{ borderColor: 'var(--line)' }}>
          <button
            type="button"
            onClick={async () => {
              await startGuidedFlow();
              onClose();
            }}
            className="tap-target px-4 rounded-lg font-semibold text-sm inline-flex items-center gap-2"
            style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Start New Guided Case</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="tap-target px-4 rounded-lg border text-sm font-semibold"
            style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
