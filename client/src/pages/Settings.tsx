import React, { useEffect, useState } from 'react';
import { BarChart3, ShieldCheck, Sliders, Volume2 } from 'lucide-react';
import { useVoice } from '../hooks/useVoice.js';
import { api } from '../lib/api.js';
import { FontSizeOption, LanguageCode, useAppStore } from '../lib/store.js';

export const SettingsPage: React.FC = () => {
  const {
    theme,
    setTheme,
    fontSize,
    setFontSize,
    language,
    setLanguage,
    speechRate,
    setSpeechRate,
    voiceName,
    setVoiceName,
    noisyFloorMode,
    setNoisyFloorMode,
    handsFreeMode,
    setHandsFreeMode,
  } = useAppStore();

  const voice = useVoice();
  const [health, setHealth] = useState<any>(null);
  const [aiQuality, setAiQuality] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => undefined);
    api.getAiQuality().then(setAiQuality).catch(() => undefined);
    api.getAuditLogs().then(res => setAuditLogs(res.logs || [])).catch(() => undefined);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl md:text-[44px] font-bold">Settings & AI Quality Dashboard</h1>
        <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
          Configure accessibility, voice playback, theme, API mode status, and inspect groundedness & feedback metrics.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-6 bp-card p-5 space-y-5">
          <h2 className="font-display text-2xl font-bold flex items-center gap-2">
            <Sliders className="w-5 h-5" style={{ color: 'var(--accent-teal)' }} />
            <span>Operator & Accessibility Preferences</span>
          </h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-sm font-medium block mb-1">Language</span>
              <select
                value={language}
                onChange={e => setLanguage(e.target.value as LanguageCode)}
                className="tap-target w-full rounded-lg border px-3 py-2 text-[15px]"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
              >
                <option value="en">English (India)</option>
                <option value="hi">Hindi (हिन्दी)</option>
                <option value="ta">Tamil (தமிழ்)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium block mb-1">Root Text Size (15px–22px)</span>
              <select
                value={fontSize}
                onChange={e => setFontSize(Number(e.target.value) as FontSizeOption)}
                className="tap-target w-full rounded-lg border px-3 py-2 text-[15px]"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
              >
                <option value={15}>15px (A− Compact)</option>
                <option value={17}>17px (A Default)</option>
                <option value={19}>19px (A+ Large)</option>
                <option value={22}>22px (A++ High-Vis)</option>
              </select>
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-sm font-medium block mb-1">Theme</span>
              <select
                value={theme}
                onChange={e => setTheme(e.target.value as 'dark' | 'light')}
                className="tap-target w-full rounded-lg border px-3 py-2 text-[15px]"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
              >
                <option value="dark">Blueprint Dark (#0B1220)</option>
                <option value="light">Daylight Shop-Floor (High Contrast)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium block mb-1">Speech Rate ({speechRate.toFixed(1)}x)</span>
              <input
                type="range"
                min="0.7"
                max="1.5"
                step="0.1"
                value={speechRate}
                onChange={e => setSpeechRate(Number(e.target.value))}
                className="w-full mt-3 accent-amber-400"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-sm font-medium flex items-center gap-1.5 mb-1">
              <Volume2 className="w-4 h-4" /> TTS Voice Selection
            </span>
            <select
              value={voiceName}
              onChange={e => setVoiceName(e.target.value)}
              className="tap-target w-full rounded-lg border px-3 py-2 text-[15px]"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
            >
              <option value="">Browser Default Voice</option>
              {voice.availableVoices.map(v => (
                <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <label className="tap-target flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer" style={{ borderColor: 'var(--line)' }}>
              <input type="checkbox" checked={handsFreeMode} onChange={e => setHandsFreeMode(e.target.checked)} className="w-4 h-4" />
              <span className="text-sm font-medium">Hands-Free Continuous Voice</span>
            </label>
            <label className="tap-target flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer" style={{ borderColor: 'var(--line)' }}>
              <input type="checkbox" checked={noisyFloorMode} onChange={e => setNoisyFloorMode(e.target.checked)} className="w-4 h-4" />
              <span className="text-sm font-medium">Noisy-Floor Transcript Edit Mode</span>
            </label>
            <button
              type="button"
              onClick={() => voice.speak('EquipSense AI voice output test active. Always complete LOTO before servicing equipment.')}
              className="tap-target px-4 py-2 rounded-lg font-semibold text-sm inline-flex items-center gap-2"
              style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
            >
              <Volume2 className="w-4 h-4" /> Test Voice Playback
            </button>
          </div>

          {/* API Mode & Privacy Notice */}
          <div className="rounded-lg border p-4 space-y-2" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
            <div className="flex items-center justify-between">
              <span className="font-semibold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-teal)' }} /> API & Privacy Status
              </span>
              <span className="font-mono text-xs px-2 py-0.5 rounded border" style={{ borderColor: 'var(--accent-teal)', color: 'var(--accent-teal)' }}>
                {health?.aiMode === 'openai' ? 'Live GenAI (OpenAI)' : 'Local knowledge mode (No API Key)'}
              </span>
            </div>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              Privacy notice: Audio is processed locally by your browser’s Web Speech API or by the configured server endpoint only when Whisper/TTS is enabled. No API keys are stored in the browser.
            </p>
          </div>
        </div>

        {/* AI Quality Dashboard */}
        <div className="lg:col-span-6 bp-card p-5 space-y-4">
          <h2 className="font-display text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="w-5 h-5" style={{ color: 'var(--accent-amber)' }} />
            <span>Supervisor AI Quality Dashboard</span>
          </h2>

          {aiQuality ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono">
                <div className="rounded-lg border p-3" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                  <div className="text-xs" style={{ color: 'var(--muted)' }}>Grounded Rate</div>
                  <div className="text-2xl font-bold" style={{ color: 'var(--accent-teal)' }}>
                    {Math.round((aiQuality.summary.groundedAnswerRate || 0) * 100)}%
                  </div>
                </div>
                <div className="rounded-lg border p-3" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                  <div className="text-xs" style={{ color: 'var(--muted)' }}>Satisfaction</div>
                  <div className="text-2xl font-bold" style={{ color: 'var(--accent-amber)' }}>
                    {Math.round((aiQuality.summary.satisfactionRate || 1) * 100)}%
                  </div>
                </div>
                <div className="rounded-lg border p-3" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                  <div className="text-xs" style={{ color: 'var(--muted)' }}>Thumbs Up / Down</div>
                  <div className="text-2xl font-bold">
                    {aiQuality.summary.thumbsUp} / {aiQuality.summary.thumbsDown}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-mono text-xs uppercase" style={{ color: 'var(--muted)' }}>
                  Top Unanswered / Low-Confidence Queries (Suggested Manuals to Add)
                </div>
                {aiQuality.topUnanswered?.length ? (
                  aiQuality.topUnanswered.map((item: any, idx: number) => (
                    <div key={idx} className="rounded-lg border p-3 text-sm" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                      <div className="font-semibold">“{item.question}” ({item.count}x)</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--accent-amber)' }}>{item.suggestedAction}</div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm" style={{ color: 'var(--muted)' }}>
                    No unanswered or downvoted queries logged yet. Try asking an out-of-scope question or voting in AI Copilot.
                  </p>
                )}
              </div>

              {auditLogs.length > 0 && (
                <div className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--line)' }}>
                  <div className="font-mono text-xs uppercase" style={{ color: 'var(--muted)' }}>
                    Recent System Audit Trail ({auditLogs.length})
                  </div>
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {auditLogs.slice(0, 8).map((log: any) => (
                      <div key={log.id} className="rounded border px-3 py-2 text-xs font-mono flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                        <span className="font-bold" style={{ color: 'var(--accent-teal)' }}>{log.action}</span>
                        <span className="break-all" style={{ color: 'var(--text)' }}>{log.entity_type}: {log.entity_id}</span>
                        <span className="px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>{log.user_role || 'system'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="h-40 rounded-lg bp-skeleton" />
          )}
        </div>
      </div>
    </div>
  );
};
