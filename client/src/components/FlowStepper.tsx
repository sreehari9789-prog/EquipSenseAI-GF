import React from 'react';
import { useLocation } from 'react-router-dom';
import { AlertTriangle, Check, ChevronLeft, History, Lock, PlusCircle, SkipForward, X } from 'lucide-react';
import {
  canEnterStep,
  FLOW_STEP_META,
  FLOW_STEPS,
  getStepStatus,
} from '../flow/orchestrator.js';
import { useGuidedFlow } from '../hooks/useGuidedFlow.js';

interface FlowStepperProps {
  onOpenHistory: () => void;
}

export const FlowStepper: React.FC<FlowStepperProps> = ({ onOpenHistory }) => {
  const location = useLocation();
  const { activeCase, goToStep, goBack, skipStep, startGuidedFlow, exitFlow, busy } = useGuidedFlow();

  if (!activeCase) return null;

  const activeRouteStep = FLOW_STEPS.find(s => FLOW_STEP_META[s].route === location.pathname) || activeCase.currentStep;
  const isStaleHere = activeCase.staleSteps.includes(activeRouteStep);
  const canGoBack = FLOW_STEPS.indexOf(activeRouteStep) > 0;
  const canSkip = FLOW_STEPS.indexOf(activeRouteStep) < FLOW_STEPS.length - 1;

  return (
    <section
      aria-label="Guided maintenance flow progress"
      className="bp-card p-3.5 md:p-4 mb-5 space-y-3 border-l-4"
      style={{ borderLeftColor: 'var(--accent-teal)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="px-2.5 py-1 rounded-md font-mono text-xs font-bold uppercase tracking-wider"
            style={{ backgroundColor: 'rgba(31, 209, 181, 0.16)', color: 'var(--accent-teal)' }}
          >
            Case #{activeCase.id}: {activeCase.equipment ? `${activeCase.equipment.name} (${activeCase.equipment.id})` : 'Identify Machine'}
          </span>
          <span className="font-mono text-xs uppercase" style={{ color: 'var(--muted)' }}>
            Status: {activeCase.status.replace('_', ' ')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {canGoBack && (
            <button
              type="button"
              onClick={() => void goBack()}
              className="min-h-[38px] px-2.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1"
              style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
              title="Go back one step"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          )}
          {canSkip && (
            <button
              type="button"
              onClick={() => void skipStep()}
              className="min-h-[38px] px-2.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1"
              style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
              title="Skip this step"
            >
              <span>Skip</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenHistory}
            className="min-h-[38px] px-2.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1"
            style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
          >
            <History className="w-3.5 h-3.5" />
            <span>History</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void startGuidedFlow()}
            className="min-h-[38px] px-2.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1"
            style={{ borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)' }}
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>New Case</span>
          </button>
          <button
            type="button"
            onClick={exitFlow}
            aria-label="Hide flow bar"
            className="min-h-[38px] px-2 rounded-md border inline-flex items-center"
            style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 6 Numbered Steps */}
      <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {FLOW_STEPS.map(step => {
          const meta = FLOW_STEP_META[step];
          const visualStatus = location.pathname === meta.route ? 'current' : getStepStatus(activeCase, step);
          const unlocked = canEnterStep(activeCase, step);
          const isStale = activeCase.staleSteps.includes(step);
          const isDone = activeCase.completedSteps.includes(step);

          let borderColor = 'var(--line)';
          let bg = 'var(--panel-elevated)';
          let textColor = 'var(--muted)';
          if (visualStatus === 'current') {
            borderColor = 'var(--accent-amber)';
            bg = 'rgba(255, 176, 32, 0.14)';
            textColor = 'var(--text)';
          } else if (isStale) {
            borderColor = 'var(--accent-amber)';
            textColor = 'var(--accent-amber)';
          } else if (isDone || unlocked) {
            borderColor = 'var(--accent-teal)';
            textColor = 'var(--text)';
          }

          return (
            <li key={step}>
              <button
                type="button"
                disabled={!unlocked}
                onClick={() => void goToStep(step)}
                className="w-full min-h-[48px] px-2.5 py-2 rounded-lg border text-left flex items-center gap-2 transition disabled:opacity-45 disabled:cursor-not-allowed"
                style={{ borderColor, backgroundColor: bg, color: textColor }}
              >
                <span
                  className="w-6 h-6 rounded-full text-xs font-mono font-bold flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: isDone && !isStale ? 'var(--accent-teal)' : visualStatus === 'current' ? 'var(--accent-amber)' : 'var(--line)',
                    color: (isDone && !isStale) || visualStatus === 'current' ? '#0B1220' : 'var(--text)',
                  }}
                >
                  {isDone && !isStale ? <Check className="w-3.5 h-3.5" /> : meta.number}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate">{meta.shortLabel}</div>
                  <div className="font-mono text-[10px] uppercase truncate" style={{ color: isStale ? 'var(--accent-amber)' : 'var(--muted)' }}>
                    {isStale ? 'Needs refresh' : visualStatus === 'current' ? 'Active' : isDone ? 'Done' : unlocked ? 'Ready' : 'Locked'}
                  </div>
                </div>
                {!unlocked && <Lock className="w-3.5 h-3.5 shrink-0" />}
                {isStale && <AlertTriangle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-amber)' }} />}
              </button>
            </li>
          );
        })}
      </ol>

      {isStaleHere && (
        <div
          role="status"
          className="rounded-lg border px-3 py-2 text-xs font-medium flex items-center gap-2"
          style={{ borderColor: 'var(--accent-amber)', backgroundColor: 'rgba(255,176,32,0.1)', color: 'var(--accent-amber)' }}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>An earlier step was edited. Re-run this step to refresh downstream findings with your latest updates.</span>
        </div>
      )}
    </section>
  );
};
