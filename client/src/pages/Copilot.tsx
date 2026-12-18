import React, { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bot,
  Camera,
  CheckCircle2,
  PlayCircle,
  RotateCcw,
  Send,
  ShieldAlert,
  SkipForward,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  Wrench,
} from 'lucide-react';
import { CitationChip } from '../components/CitationChip.js';
import { MarkdownBlock } from '../components/MarkdownBlock.js';
import { NextStepCard } from '../components/NextStepCard.js';
import { RepairWizardModal } from '../components/RepairWizardModal.js';
import { VoiceOrb } from '../components/VoiceOrb.js';
import { MachineIllustration } from '../design/MachineArt/MachineIllustration.js';
import { getNextSuggestion } from '../flow/orchestrator.js';
import { useGuidedFlow } from '../hooks/useGuidedFlow.js';
import { useVoice, VoiceCommandIntent } from '../hooks/useVoice.js';
import { api, CopilotResponse, Equipment } from '../lib/api.js';
import { LanguageCode, useAppStore } from '../lib/store.js';

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  questionText?: string;
  content: string;
  response?: CopilotResponse;
  feedbackGiven?: 'up' | 'down';
}

const SAMPLE_QUESTIONS = [
  'The compressor is making a loud noise and getting hot',
  'Why is pump P-101 vibrating?',
  'How do I safely troubleshoot Hydraulic Press H-40 overheating?',
  'What are the 6 steps of Lockout/Tagout LOTO?',
];

export const CopilotPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    user,
    language,
    setLanguage,
    handsFreeMode,
    setHandsFreeMode,
    noisyFloorMode,
    setNoisyFloorMode,
    selectedEquipmentId,
    setSelectedEquipmentId,
    applyCaseUpdate,
  } = useAppStore();
  const { activeCase, startGuidedFlow, goToStep } = useGuidedFlow();

  const [equipmentList, setEquipmentList] = useState<Equipment[]>([]);
  const [sessionId] = useState(() => `sess-${Date.now().toString(36)}`);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [clarificationCandidates, setClarificationCandidates] = useState<Equipment[]>([]);
  const [clarificationQuestion, setClarificationQuestion] = useState<string | null>(null);
  const [wizardTarget, setWizardTarget] = useState<{ steps: string[]; warnings: string[] } | null>(null);
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'I am your EquipSense AI Copilot. Describe what you observe by voice or text—every answer is grounded strictly in OEM manuals and safety procedures.',
    },
  ]);

  const initialQueryTriggered = useRef(false);

  useEffect(() => {
    api.getEquipmentList().then(res => setEquipmentList(res.equipment || [])).catch(() => undefined);
  }, []);

  // Rehydrate transcript + grounded answer when resuming or refreshing inside a Guided Case
  useEffect(() => {
    if (!activeCase || activeCase.transcript.length === 0) return;
    const restored: ChatEntry[] = activeCase.transcript.map((tr, idx) => {
      const isLastAssistant = tr.role === 'assistant' && idx === activeCase.transcript.length - 1;
      const response: CopilotResponse | undefined =
        isLastAssistant && activeCase.copilotAnswer
          ? {
              answer: activeCase.copilotAnswer.text,
              steps: activeCase.copilotAnswer.steps,
              warnings: activeCase.copilotAnswer.warnings,
              citations: activeCase.copilotAnswer.citations,
              confidence: activeCase.copilotAnswer.confidence,
              followUps: [],
              mode: activeCase.copilotAnswer.mode || 'local-knowledge',
              grounded: !activeCase.copilotAnswer.insufficientEvidence,
              insufficientEvidence: Boolean(activeCase.copilotAnswer.insufficientEvidence),
            }
          : undefined;
      return {
        id: tr.id,
        role: tr.role,
        content: tr.text,
        response,
      };
    });
    setMessages(restored);
    if (!activeCase.equipment && activeCase.transcript.length > 0 && equipmentList.length > 0) {
      setClarificationQuestion('Which machine is this?');
      setClarificationCandidates(equipmentList.slice(0, 6));
    }
  }, [activeCase, equipmentList]);

  const sendQuestion = useCallback(
    async (questionText: string, speakResult = false, explicitEquipmentId?: string) => {
      const trimmed = questionText.trim();
      if (!trimmed || streaming) return;

      // In Guided Flow mode, extract structured equipment + symptoms + KB guidance into activeCase
      if (activeCase) {
        const userEntryId = `u-${Date.now()}`;
        const botEntryId = `a-${Date.now()}`;
        setMessages(prev => [
          ...prev,
          { id: userEntryId, role: 'user', content: trimmed },
          { id: botEntryId, role: 'assistant', questionText: trimmed, content: 'Extracting asset context & searching manuals…' },
        ]);
        setInput('');
        setStreaming(true);
        voice.setOrbState('thinking');

        try {
          const res = await api.extractCase(activeCase.id, {
            transcript: trimmed,
            language,
            equipmentId: explicitEquipmentId,
          });
          applyCaseUpdate(res.case);
          setClarificationQuestion(res.clarificationQuestion);
          setClarificationCandidates(res.needsClarification ? res.candidates : []);

          const ca = res.case.copilotAnswer;
          const respObj: CopilotResponse | undefined = ca
            ? {
                answer: ca.text,
                steps: ca.steps,
                warnings: ca.warnings,
                citations: ca.citations,
                confidence: ca.confidence,
                followUps: [],
                mode: ca.mode || res.mode,
                grounded: !ca.insufficientEvidence,
                insufficientEvidence: Boolean(ca.insufficientEvidence),
              }
            : undefined;

          setMessages(prev =>
            prev.map(m =>
              m.id === botEntryId
                ? {
                    ...m,
                    content: ca?.text || 'Context extracted.',
                    response: respObj,
                  }
                : m,
            ),
          );

          if (res.needsClarification) {
            voice.speak('Which machine is this? Please tap one of the machine cards or state the asset number.');
          } else {
            const firstWarn = ca?.warnings?.[0] ? `Safety warning first: ${ca.warnings[0]}. ` : '';
            const promptLine = ca?.nextSuggestion || 'I need a photo of the fault area. Shall I open image inspection?';
            if (speakResult) {
              voice.speak(`${firstWarn}${promptLine}`);
            } else {
              voice.setOrbState('idle');
            }
          }
        } catch (err: any) {
          setMessages(prev =>
            prev.map(m => (m.id === botEntryId ? { ...m, content: `Extraction failed: ${err.message}` } : m)),
          );
          voice.setOrbState('idle');
        } finally {
          setStreaming(false);
        }
        return;
      }

      // Standalone Copilot mode
      const lowerQ = trimmed.toLowerCase();
      const matchedAsset = equipmentList.find(
        eq => lowerQ.includes(eq.id.toLowerCase()) || (eq.name.length > 6 && lowerQ.includes(eq.name.toLowerCase())),
      );
      const effectiveEqId = explicitEquipmentId || (matchedAsset ? matchedAsset.id : selectedEquipmentId);
      if (matchedAsset && matchedAsset.id !== selectedEquipmentId) {
        setSelectedEquipmentId(matchedAsset.id);
      }

      const userEntryId = `u-${Date.now()}`;
      const botEntryId = `a-${Date.now()}`;

      setMessages(prev => [
        ...prev,
        { id: userEntryId, role: 'user', content: trimmed },
        { id: botEntryId, role: 'assistant', questionText: trimmed, content: 'Searching manuals…' },
      ]);
      setInput('');
      setStreaming(true);
      voice.setOrbState('thinking');

      let streamedText = '';

      try {
        await api.streamCopilot(
          {
            question: trimmed,
            equipmentId: effectiveEqId || undefined,
            sessionId,
            language,
          },
          {
            onToken: tok => {
              streamedText += tok;
              setMessages(prev =>
                prev.map(m => (m.id === botEntryId ? { ...m, content: streamedText } : m)),
              );
            },
            onDone: resp => {
              setMessages(prev =>
                prev.map(m => (m.id === botEntryId ? { ...m, content: resp.answer, response: resp } : m)),
              );
              voice.setOrbState('idle');
              if (speakResult) {
                const spokenIntro = resp.warnings[0]
                  ? `Safety warning: ${resp.warnings[0]}. ${resp.answer.split('\n').slice(0, 4).join(' ')}`
                  : resp.answer;
                voice.speak(spokenIntro);
              }
            },
            onError: errMsg => {
              setMessages(prev =>
                prev.map(m => (m.id === botEntryId ? { ...m, content: `Error: ${errMsg}` } : m)),
              );
              voice.setOrbState('idle');
            },
          },
        );
      } catch {
        try {
          const resp = await api.askCopilot({
            question: trimmed,
            equipmentId: effectiveEqId || undefined,
            sessionId,
            language,
          });
          setMessages(prev =>
            prev.map(m => (m.id === botEntryId ? { ...m, content: resp.answer, response: resp } : m)),
          );
          if (speakResult) voice.speak(resp.answer);
        } catch (err: any) {
          setMessages(prev =>
            prev.map(m => (m.id === botEntryId ? { ...m, content: `Request failed: ${err.message}` } : m)),
          );
        } finally {
          voice.setOrbState('idle');
        }
      } finally {
        setStreaming(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeCase, applyCaseUpdate, equipmentList, selectedEquipmentId, sessionId, language, streaming],
  );

  const handleVoiceIntent = useCallback(
    (intent: VoiceCommandIntent) => {
      if (intent.type === 'navigate') {
        navigate(intent.path);
      } else if (intent.type === 'show_asset') {
        const match = equipmentList.find(
          e => e.id.toUpperCase() === intent.assetQuery || e.name.toUpperCase().includes(intent.assetQuery),
        );
        if (match) navigate(`/asset/${encodeURIComponent(match.id)}`);
        else void sendQuestion(`Show status and maintenance checks for ${intent.assetQuery}`, true);
      } else if (intent.type === 'create_work_order') {
        const lastBot = [...messages].reverse().find(m => m.response && !m.response.insufficientEvidence);
        setWizardTarget({
          steps: lastBot?.response?.steps || ['Complete LOTO isolation', 'Inspect equipment per manual'],
          warnings: lastBot?.response?.warnings || ['Follow site LOTO procedure'],
        });
      } else if (intent.type === 'read_safety_warnings') {
        const lastBot = [...messages].reverse().find(m => m.response?.warnings?.length);
        voice.speak(lastBot?.response?.warnings.join('. ') || 'Always complete Lockout Tagout before servicing.');
      } else if (intent.type === 'query') {
        // Confirm yes/continue moves into Image Inspection when Next Step suggestion is ready
        const low = intent.text.toLowerCase();
        if (activeCase?.equipment && /^(yes|yeah|yep|sure|ok|okay|open image inspection|take photo)\b/.test(low)) {
          void goToStep('image');
          return;
        }
        setInput(intent.text);
        void sendQuestion(intent.text, true);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeCase, equipmentList, goToStep, messages, navigate, sendQuestion],
  );

  const voice = useVoice({ onIntent: handleVoiceIntent });

  // Live interim transcript editable before sending
  useEffect(() => {
    if (voice.interimTranscript) {
      setInput(voice.interimTranscript);
    }
  }, [voice.interimTranscript]);

  useEffect(() => {
    if (voice.finalTranscript && noisyFloorMode) {
      setInput(voice.finalTranscript);
    }
  }, [voice.finalTranscript, noisyFloorMode]);

  useEffect(() => {
    const q = searchParams.get('q');
    const eq = searchParams.get('equipmentId');
    if (eq) setSelectedEquipmentId(eq);
    if (q && !initialQueryTriggered.current) {
      initialQueryTriggered.current = true;
      void sendQuestion(q, false);
    }
  }, [searchParams, setSelectedEquipmentId, sendQuestion]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input, Boolean(activeCase));
  };

  const selectClarifiedMachine = async (eq: Equipment) => {
    if (!activeCase) return;
    const lastUser = [...activeCase.transcript].reverse().find(t => t.role === 'user')?.text || `Inspect ${eq.name}`;
    setClarificationQuestion(null);
    setClarificationCandidates([]);
    await sendQuestion(lastUser, true, eq.id);
  };

  const giveFeedback = async (entry: ChatEntry, rating: 'up' | 'down') => {
    if (!entry.response) return;
    await api.submitFeedback({
      messageId: entry.response.messageId,
      sessionId,
      question: entry.questionText || 'Copilot question',
      equipmentId: selectedEquipmentId || undefined,
      rating,
      confidence: entry.response.confidence,
    });
    setMessages(prev => prev.map(m => (m.id === entry.id ? { ...m, feedbackGiven: rating } : m)));
  };

  const selectedEqObj =
    equipmentList.find(e => e.id === (activeCase?.equipment?.id || selectedEquipmentId)) || equipmentList[0];
  const nextSuggestion = getNextSuggestion(activeCase, 'copilot');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-[44px] font-bold leading-tight">
            {activeCase ? 'Step 1 · AI Copilot Intake' : 'AI Maintenance Copilot'}
          </h1>
          <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
            Speak or type the problem. Answers are grounded strictly in manuals with citations and safety warnings first.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!activeCase && (
            <button
              type="button"
              onClick={() => void startGuidedFlow(selectedEquipmentId || undefined)}
              className="tap-target px-4 py-2 rounded-lg font-semibold text-sm inline-flex items-center gap-2"
              style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
            >
              <PlayCircle className="w-4 h-4" />
              <span>Start Guided Case</span>
            </button>
          )}
          <label className="flex flex-col text-sm">
            <span className="font-mono text-xs uppercase mb-1" style={{ color: 'var(--muted)' }}>Equipment Scope</span>
            <select
              value={activeCase?.equipment?.id || selectedEquipmentId}
              onChange={async e => {
                const nextId = e.target.value;
                setSelectedEquipmentId(nextId);
                if (activeCase && nextId) {
                  const res = await api.patchCase(activeCase.id, { equipmentId: nextId });
                  applyCaseUpdate(res.case);
                }
              }}
              className="tap-target rounded-lg border px-3 py-2 text-[15px]"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel)', color: 'var(--text)' }}
            >
              <option value="">Auto-detect / Fleet Manuals</option>
              {equipmentList.map(eq => (
                <option key={eq.id} value={eq.id}>
                  {eq.id} — {eq.name} ({eq.status})
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col text-sm">
            <span className="font-mono text-xs uppercase mb-1" style={{ color: 'var(--muted)' }}>Language</span>
            <select
              value={language}
              onChange={e => setLanguage(e.target.value as LanguageCode)}
              className="tap-target rounded-lg border px-3 py-2 text-[15px]"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel)', color: 'var(--text)' }}
            >
              <option value="en">English (India)</option>
              <option value="hi">Hindi (हिन्दी)</option>
              <option value="ta">Tamil (தமிழ்)</option>
            </select>
          </label>
        </div>
      </div>

      {/* Extracted Case Summary Strip */}
      {activeCase && (activeCase.equipment || activeCase.symptoms.length > 0) && (
        <div className="bp-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {activeCase.equipment && (
              <span className="px-3 py-1 rounded-lg font-mono text-xs font-bold" style={{ backgroundColor: 'rgba(31,209,181,0.16)', color: 'var(--accent-teal)' }}>
                Asset: {activeCase.equipment.name} ({activeCase.equipment.id})
              </span>
            )}
            <span className="px-2.5 py-1 rounded font-mono text-xs uppercase border" style={{ borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)' }}>
              Urgency: {activeCase.urgency}
            </span>
            {activeCase.symptoms.map(sym => (
              <span key={sym} className="px-2.5 py-1 rounded text-xs border" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                {sym}
              </span>
            ))}
          </div>
          {activeCase.equipment && (
            <button
              type="button"
              onClick={() => void goToStep('image')}
              className="tap-target px-4 py-1.5 rounded-lg font-semibold text-sm inline-flex items-center gap-2"
              style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
            >
              <Camera className="w-4 h-4" />
              <span>Photo Inspection →</span>
            </button>
          )}
        </div>
      )}

      {/* Voice Orb */}
      <VoiceOrb
        state={voice.orbState}
        sttSupported={voice.sttSupported}
        interimTranscript={voice.interimTranscript}
        handsFree={handsFreeMode}
        noisyFloor={noisyFloorMode}
        onStartListen={voice.startListening}
        onStopListen={voice.stopListening}
        onStopSpeak={voice.stopSpeaking}
        onToggleHandsFree={() => setHandsFreeMode(!handsFreeMode)}
        onToggleNoisyFloor={() => setNoisyFloorMode(!noisyFloorMode)}
      />

      {voice.errorMsg && (
        <div className="rounded-lg border px-4 py-2.5 text-sm" style={{ borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)' }}>
          {voice.errorMsg}
        </div>
      )}

      {/* Machine Disambiguation Tappable Cards when unclear */}
      {clarificationQuestion && clarificationCandidates.length > 0 && (
        <div className="bp-card p-5 space-y-3 border-2" style={{ borderColor: 'var(--accent-amber)' }}>
          <h2 className="font-display text-xl font-bold">{clarificationQuestion}</h2>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Tap the machine experiencing these symptoms so the Guided Flow pulls the right manuals and telemetry:
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {clarificationCandidates.map(eq => (
              <button
                key={eq.id}
                type="button"
                onClick={() => void selectClarifiedMachine(eq)}
                className="bp-card p-3 text-left flex items-center gap-3 hover:border-teal-400 transition"
                style={{ backgroundColor: 'var(--panel-elevated)' }}
              >
                <div className="w-16 h-14 shrink-0">
                  <MachineIllustration type={eq.type} status={eq.status} />
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-xs font-bold" style={{ color: 'var(--accent-teal)' }}>{eq.id}</div>
                  <div className="font-semibold text-sm truncate">{eq.name}</div>
                  <div className="text-xs uppercase font-mono" style={{ color: eq.status === 'critical' ? 'var(--danger)' : 'var(--accent-amber)' }}>
                    {eq.status} · {eq.health_score}/100
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {SAMPLE_QUESTIONS.map(q => (
          <button
            key={q}
            type="button"
            onClick={() => void sendQuestion(q, Boolean(activeCase))}
            className="tap-target px-3 py-1.5 rounded-lg border text-sm font-medium hover:opacity-90"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel)', color: 'var(--text)' }}
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Transcript */}
      <div className="space-y-4">
        {messages.map(entry => (
          <div
            key={entry.id}
            className={`bp-card p-5 space-y-3 ${entry.role === 'user' ? 'ml-auto max-w-3xl' : 'w-full'}`}
            style={{
              backgroundColor: entry.role === 'user' ? 'var(--panel-elevated)' : 'var(--panel)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider" style={{ color: entry.role === 'user' ? 'var(--accent-amber)' : 'var(--accent-teal)' }}>
                <Bot className="w-4 h-4" />
                <span>{entry.role === 'user' ? `${user?.name || 'Operator'} (${user?.role || 'technician'})` : 'EquipSense Copilot'}</span>
                {entry.response && (
                  <span className="px-2 py-0.5 rounded border" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
                    {entry.response.mode === 'openai' ? 'Live GenAI' : 'Local knowledge mode'} · Conf {(entry.response.confidence * 100).toFixed(0)}%
                  </span>
                )}
              </div>

              {entry.response && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => voice.speak(entry.content)}
                    className="tap-target px-3 py-1.5 rounded-lg border text-sm inline-flex items-center gap-1.5"
                    style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
                  >
                    <Volume2 className="w-4 h-4" /> Read Aloud
                  </button>
                  {entry.response.steps.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => voice.startStepByStep(entry.response!.steps)}
                        className="tap-target px-3 py-1.5 rounded-lg border text-sm inline-flex items-center gap-1.5"
                        style={{ borderColor: 'var(--accent-teal)', color: 'var(--accent-teal)' }}
                      >
                        <SkipForward className="w-4 h-4" /> Read Steps 1-by-1
                      </button>
                      {voice.stepQueue.length > 0 && (
                        <>
                          <button type="button" onClick={voice.nextStep} className="tap-target px-2.5 py-1.5 rounded-lg border text-sm" style={{ borderColor: 'var(--line)' }}>
                            Next Step
                          </button>
                          <button type="button" onClick={voice.repeatStep} className="tap-target px-2.5 py-1.5 rounded-lg border text-sm inline-flex items-center gap-1" style={{ borderColor: 'var(--line)' }}>
                            <RotateCcw className="w-3.5 h-3.5" /> Repeat
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {entry.response && entry.response.warnings.length > 0 && (
              <div className="rounded-lg border p-3 text-[15px]" style={{ borderColor: 'var(--danger)', backgroundColor: 'rgba(255,92,92,0.08)' }}>
                <div className="font-semibold flex items-center gap-2 mb-1" style={{ color: 'var(--danger)' }}>
                  <ShieldAlert className="w-4 h-4" /> Safety Warnings First
                </div>
                <ul className="list-disc pl-5 space-y-1">
                  {entry.response.warnings.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              </div>
            )}

            <MarkdownBlock content={entry.content} />

            {entry.response && entry.response.citations.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {entry.response.citations.map(c => (
                  <CitationChip key={c.id} citation={c} />
                ))}
              </div>
            )}

            {entry.response && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--line)' }}>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void giveFeedback(entry, 'up')}
                    disabled={Boolean(entry.feedbackGiven)}
                    aria-label="Thumbs up helpful answer"
                    className="tap-target px-3 py-1.5 rounded-lg border inline-flex items-center gap-1.5 text-sm"
                    style={{
                      borderColor: entry.feedbackGiven === 'up' ? 'var(--accent-teal)' : 'var(--line)',
                      color: entry.feedbackGiven === 'up' ? 'var(--accent-teal)' : 'var(--muted)',
                    }}
                  >
                    <ThumbsUp className="w-4 h-4" /> Helpful
                  </button>
                  <button
                    type="button"
                    onClick={() => void giveFeedback(entry, 'down')}
                    disabled={Boolean(entry.feedbackGiven)}
                    aria-label="Thumbs down unhelpful answer"
                    className="tap-target px-3 py-1.5 rounded-lg border inline-flex items-center gap-1.5 text-sm"
                    style={{
                      borderColor: entry.feedbackGiven === 'down' ? 'var(--danger)' : 'var(--line)',
                      color: entry.feedbackGiven === 'down' ? 'var(--danger)' : 'var(--muted)',
                    }}
                  >
                    <ThumbsDown className="w-4 h-4" /> Needs Manual
                  </button>
                </div>

                {!entry.response.insufficientEvidence && selectedEqObj && !activeCase && (
                  <button
                    type="button"
                    onClick={() =>
                      setWizardTarget({
                        steps: entry.response!.steps,
                        warnings: entry.response!.warnings,
                      })
                    }
                    className="tap-target px-4 py-2 rounded-lg font-semibold text-sm inline-flex items-center gap-2"
                    style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
                  >
                    <Wrench className="w-4 h-4" /> Create Work Order from Answer
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Next Step Suggestion Card (Step 1 -> Step 2) */}
      {nextSuggestion && (
        <NextStepCard
          title={nextSuggestion.title}
          reason={nextSuggestion.reason}
          continueLabel="Open Image Inspection"
          onContinue={() => void goToStep('image')}
        />
      )}

      {/* Editable Interim / Text Input Form */}
      <form onSubmit={handleSubmit} className="bp-card p-3 flex flex-col sm:flex-row gap-3 sticky bottom-3 z-20">
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder={
            activeCase
              ? 'Speak or describe the problem (e.g., "The compressor is making a loud noise and getting hot")…'
              : 'Ask about vibration, overheating, torque specs, LOTO, or spare parts…'
          }
          aria-label="Ask maintenance copilot"
          className="tap-target flex-1 rounded-lg border px-4 py-2.5 text-[16px]"
          style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
        />
        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="tap-target px-6 py-2.5 rounded-lg font-semibold text-[16px] inline-flex items-center justify-center gap-2 disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
        >
          {activeCase ? <CheckCircle2 className="w-4 h-4" /> : <Send className="w-4 h-4" />}
          <span>{streaming ? 'Thinking…' : activeCase ? 'Extract & Ask' : 'Send'}</span>
        </button>
      </form>

      {wizardTarget && selectedEqObj && (
        <RepairWizardModal
          equipmentId={selectedEqObj.id}
          equipmentName={selectedEqObj.name}
          suggestedSteps={wizardTarget.steps}
          warnings={wizardTarget.warnings}
          onClose={() => setWizardTarget(null)}
        />
      )}
    </div>
  );
};
