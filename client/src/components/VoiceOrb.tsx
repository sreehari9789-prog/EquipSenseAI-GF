import React from 'react';
import { Mic, MicOff, Volume2, VolumeX, Radio } from 'lucide-react';
import { VoiceOrbState } from '../hooks/useVoice.js';

interface VoiceOrbProps {
  state: VoiceOrbState;
  sttSupported: boolean;
  interimTranscript: string;
  handsFree: boolean;
  noisyFloor: boolean;
  onStartListen: () => void;
  onStopListen: () => void;
  onStopSpeak: () => void;
  onToggleHandsFree: () => void;
  onToggleNoisyFloor: () => void;
}

export const VoiceOrb: React.FC<VoiceOrbProps> = ({
  state,
  sttSupported,
  interimTranscript,
  handsFree,
  noisyFloor,
  onStartListen,
  onStopListen,
  onStopSpeak,
  onToggleHandsFree,
  onToggleNoisyFloor,
}) => {
  const ringColor =
    state === 'listening'
      ? 'var(--accent-amber)'
      : state === 'speaking'
        ? 'var(--accent-teal)'
        : state === 'thinking'
          ? 'var(--info)'
          : 'var(--line)';

  const handleOrbClick = () => {
    if (state === 'listening') onStopListen();
    else if (state === 'speaking') onStopSpeak();
    else onStartListen();
  };

  return (
    <div className="bp-card p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleOrbClick}
            disabled={!sttSupported && state === 'idle'}
            aria-label={state === 'listening' ? 'Stop listening' : state === 'speaking' ? 'Stop speaking' : 'Push to talk'}
            className={`relative rounded-full flex items-center justify-center transition-transform active:scale-95 ${
              noisyFloor ? 'w-20 h-20' : 'w-14 h-14'
            }`}
            style={{
              border: `2.5px solid ${ringColor}`,
              backgroundColor: 'var(--panel-elevated)',
              boxShadow: state !== 'idle' ? `0 0 24px ${ringColor}` : 'none',
            }}
          >
            {state === 'listening' ? (
              <Mic className="w-6 h-6 animate-pulse" style={{ color: 'var(--accent-amber)' }} />
            ) : state === 'speaking' ? (
              <Volume2 className="w-6 h-6 animate-pulse" style={{ color: 'var(--accent-teal)' }} />
            ) : state === 'thinking' ? (
              <Radio className="w-6 h-6 animate-spin" style={{ color: 'var(--info)' }} />
            ) : sttSupported ? (
              <Mic className="w-6 h-6" style={{ color: 'var(--text)' }} />
            ) : (
              <MicOff className="w-6 h-6" style={{ color: 'var(--muted)' }} />
            )}
          </button>

          <div>
            <div className="font-display font-semibold text-base flex items-center gap-2">
              <span>Voice Copilot Orb</span>
              <span className="font-mono text-xs uppercase px-2 py-0.5 rounded border" style={{ borderColor: ringColor, color: ringColor }}>
                {state}
              </span>
            </div>
            <p className="text-[15px]" style={{ color: 'var(--muted)' }}>
              {sttSupported
                ? state === 'listening'
                  ? 'Listening… speak a question or command ("open diagnosis", "create work order", "next step")'
                  : 'Push-to-talk or enable Hands-Free mode. Audio stays in browser unless server STT is enabled.'
                : 'Browser Web Speech API unavailable — type your query below (supported in Chrome/Edge).'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleHandsFree}
            className="tap-target px-3 py-2 rounded-lg border text-[15px] font-medium"
            style={{
              borderColor: handsFree ? 'var(--accent-teal)' : 'var(--line)',
              color: handsFree ? 'var(--accent-teal)' : 'var(--text)',
              backgroundColor: 'var(--panel-elevated)',
            }}
          >
            Hands-Free: {handsFree ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={onToggleNoisyFloor}
            className="tap-target px-3 py-2 rounded-lg border text-[15px] font-medium"
            style={{
              borderColor: noisyFloor ? 'var(--accent-amber)' : 'var(--line)',
              color: noisyFloor ? 'var(--accent-amber)' : 'var(--text)',
              backgroundColor: 'var(--panel-elevated)',
            }}
          >
            Noisy-Floor: {noisyFloor ? 'ON' : 'OFF'}
          </button>
          {state === 'speaking' && (
            <button
              type="button"
              onClick={onStopSpeak}
              className="tap-target px-3 py-2 rounded-lg border text-[15px] font-medium inline-flex items-center gap-1.5"
              style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
            >
              <VolumeX className="w-4 h-4" /> Stop Audio
            </button>
          )}
        </div>
      </div>

      {/* Animated waveform bars when listening or speaking */}
      {(state === 'listening' || state === 'speaking') && (
        <div className="flex items-center gap-1.5 h-6 px-2" aria-hidden="true">
          {Array.from({ length: 18 }).map((_, i) => (
            <span
              key={i}
              className="w-1.5 rounded-full animate-pulse"
              style={{
                height: `${35 + ((i * 29) % 65)}%`,
                backgroundColor: state === 'listening' ? 'var(--accent-amber)' : 'var(--accent-teal)',
                animationDelay: `${i * 70}ms`,
              }}
            />
          ))}
        </div>
      )}

      {interimTranscript && (
        <div className="rounded-lg border px-3 py-2 font-mono text-sm" style={{ borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)' }}>
          Live transcript: {interimTranscript}
        </div>
      )}
    </div>
  );
};
