import React, { useEffect, useState } from 'react';
import { ArrowRight, Clock, PauseCircle, Sparkles } from 'lucide-react';
import { useAppStore } from '../lib/store.js';

interface NextStepCardProps {
  title: string;
  reason: string;
  continueLabel?: string;
  onContinue: () => void;
  onNotNow?: () => void;
}

export const NextStepCard: React.FC<NextStepCardProps> = ({
  title,
  reason,
  continueLabel = 'Continue',
  onContinue,
  onNotNow,
}) => {
  const { handsFreeMode } = useAppStore();
  const [dismissed, setDismissed] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(handsFreeMode ? 5 : null);
  const [cancelledAuto, setCancelledAuto] = useState(false);

  useEffect(() => {
    setDismissed(false);
    setCancelledAuto(false);
    setCountdown(handsFreeMode ? 5 : null);
  }, [title, handsFreeMode]);

  useEffect(() => {
    if (!handsFreeMode || cancelledAuto || dismissed || countdown === null) return;
    if (countdown <= 0) {
      onContinue();
      return;
    }
    const t = window.setTimeout(() => setCountdown(c => (c !== null ? c - 1 : null)), 1000);
    return () => window.clearTimeout(t);
  }, [handsFreeMode, cancelledAuto, dismissed, countdown, onContinue]);

  if (dismissed) return null;

  return (
    <div
      className="bp-card p-5 border-2 flex flex-col md:flex-row md:items-center justify-between gap-4"
      style={{ borderColor: 'var(--accent-teal)', backgroundColor: 'var(--panel-elevated)' }}
    >
      <div className="space-y-1">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider" style={{ color: 'var(--accent-teal)' }}>
          <Sparkles className="w-4 h-4" />
          <span>Next Step Suggestion · Say “Yes” or “Continue”</span>
        </div>
        <h3 className="font-display text-xl font-bold">{title}</h3>
        <p className="text-[15px]" style={{ color: 'var(--muted)' }}>
          {reason}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {handsFreeMode && !cancelledAuto && countdown !== null && (
          <button
            type="button"
            onClick={() => {
              setCancelledAuto(true);
              setCountdown(null);
            }}
            className="tap-target px-3.5 rounded-lg border text-sm font-mono inline-flex items-center gap-1.5"
            style={{ borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)' }}
          >
            <Clock className="w-4 h-4" />
            <span>Auto in {countdown}s · Cancel</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setCancelledAuto(true);
            setDismissed(true);
            onNotNow?.();
          }}
          className="tap-target px-4 rounded-lg border font-semibold text-sm inline-flex items-center gap-1.5"
          style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
        >
          <PauseCircle className="w-4 h-4" />
          <span>Not now</span>
        </button>
        <button
          type="button"
          onClick={onContinue}
          className="tap-target px-5 rounded-lg font-semibold text-sm inline-flex items-center gap-2"
          style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
        >
          <span>{continueLabel}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
