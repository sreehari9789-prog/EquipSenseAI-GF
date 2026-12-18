import React, { useCallback, useState } from 'react';
import { HelpCircle, Mic, MicOff, Volume2 } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { canEnterStep, FLOW_STEP_META, FLOW_STEPS, getNextStep } from '../flow/orchestrator.js';
import { useGuidedFlow } from '../hooks/useGuidedFlow.js';
import { useVoice, VoiceCommandIntent } from '../hooks/useVoice.js';

export const FloatingFlowMic: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeCase, goToStep, goBack, skipStep, startGuidedFlow } = useGuidedFlow();
  const [showHints, setShowHints] = useState(false);

  const handleIntent = useCallback(
    (intent: VoiceCommandIntent) => {
      switch (intent.type) {
        case 'flow_next': {
          if (!activeCase) return;
          const activeRouteStep =
            FLOW_STEPS.find(s => FLOW_STEP_META[s].route === location.pathname) || activeCase.currentStep;
          const next = getNextStep(activeRouteStep);
          if (next && canEnterStep(activeCase, next)) {
            void goToStep(next);
          }
          return;
        }
        case 'flow_back':
          void goBack();
          return;
        case 'flow_skip':
          void skipStep();
          return;
        case 'flow_new_case':
          void startGuidedFlow();
          return;
        case 'flow_take_photo':
          navigate('/image');
          window.setTimeout(() => window.dispatchEvent(new CustomEvent('equipsense:voice-action', { detail: { type: 'take_photo' } })), 120);
          return;
        case 'flow_upload_photo':
          navigate('/image');
          window.setTimeout(() => window.dispatchEvent(new CustomEvent('equipsense:voice-action', { detail: { type: 'upload_photo' } })), 120);
          return;
        case 'flow_approve_schedule':
          navigate('/schedule');
          window.setTimeout(() => window.dispatchEvent(new CustomEvent('equipsense:voice-action', { detail: { type: 'approve_schedule' } })), 150);
          return;
        case 'flow_confirm_parts':
          navigate('/spares');
          window.setTimeout(() => window.dispatchEvent(new CustomEvent('equipsense:voice-action', { detail: { type: 'confirm_parts' } })), 150);
          return;
        case 'flow_generate_report':
          navigate('/reports');
          window.setTimeout(() => window.dispatchEvent(new CustomEvent('equipsense:voice-action', { detail: { type: 'generate_report' } })), 150);
          return;
        case 'navigate':
          navigate(intent.path);
          return;
        default:
          return;
      }
    },
    [activeCase, goBack, goToStep, location.pathname, navigate, skipStep, startGuidedFlow],
  );

  const voice = useVoice({ onIntent: handleIntent });

  // Requirement: if browser lacks speech support, hide the floating mic completely
  if (!voice.sttSupported) {
    return null;
  }

  const toggleMic = () => {
    if (voice.orbState === 'listening') voice.stopListening();
    else if (voice.orbState === 'speaking') voice.stopSpeaking();
    else voice.startListening();
  };

  return (
    <div className="fixed bottom-24 right-5 z-30 flex flex-col items-end gap-2">
      {showHints && (
        <div
          className="bp-card p-3.5 max-w-xs text-xs space-y-1.5 shadow-xl border"
          style={{ borderColor: 'var(--accent-teal)' }}
        >
          <div className="font-mono font-bold uppercase" style={{ color: 'var(--accent-teal)' }}>
            Flow Voice Commands
          </div>
          <p style={{ color: 'var(--muted)' }}>
            Say: <strong>“next”</strong>, <strong>“go back”</strong>, <strong>“skip”</strong>, <strong>“repeat”</strong>,{' '}
            <strong>“stop”</strong>, <strong>“take photo”</strong>, <strong>“upload photo”</strong>,{' '}
            <strong>“approve schedule”</strong>, <strong>“confirm parts”</strong>,{' '}
            <strong>“generate report”</strong>, <strong>“start new case”</strong>.
          </p>
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowHints(v => !v)}
          aria-label="Toggle voice command hints"
          className="min-h-[42px] px-2.5 rounded-full border shadow-md inline-flex items-center gap-1 text-xs font-mono"
          style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel)', color: 'var(--text)' }}
        >
          <HelpCircle className="w-4 h-4" style={{ color: 'var(--accent-amber)' }} />
          <span className="hidden sm:inline">Voice Hints</span>
        </button>

        <button
          type="button"
          onClick={toggleMic}
          aria-label={voice.orbState === 'listening' ? 'Stop flow voice command' : 'Activate flow voice command'}
          className="w-14 h-14 rounded-full border-2 shadow-lg flex items-center justify-center transition-transform active:scale-95"
          style={{
            borderColor: voice.orbState === 'listening' ? 'var(--accent-amber)' : 'var(--accent-teal)',
            backgroundColor: 'var(--panel-elevated)',
            color: voice.orbState === 'listening' ? 'var(--accent-amber)' : 'var(--accent-teal)',
          }}
        >
          {voice.orbState === 'listening' ? (
            <Mic className="w-6 h-6 animate-pulse" />
          ) : voice.orbState === 'speaking' ? (
            <Volume2 className="w-6 h-6" />
          ) : (
            <MicOff className="w-5 h-5" />
          )}
        </button>
      </div>
    </div>
  );
};
