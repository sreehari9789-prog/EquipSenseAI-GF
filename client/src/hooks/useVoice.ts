import { useCallback, useEffect, useRef, useState } from 'react';
import { LanguageCode, useAppStore } from '../lib/store.js';

export type VoiceOrbState = 'idle' | 'listening' | 'thinking' | 'speaking';

export type VoiceCommandIntent =
  | { type: 'navigate'; path: string; label: string }
  | { type: 'show_asset'; assetQuery: string }
  | { type: 'create_work_order' }
  | { type: 'read_safety_warnings' }
  | { type: 'next_step' }
  | { type: 'repeat_step' }
  | { type: 'stop_speaking' }
  | { type: 'flow_next' }
  | { type: 'flow_back' }
  | { type: 'flow_skip' }
  | { type: 'flow_take_photo' }
  | { type: 'flow_upload_photo' }
  | { type: 'flow_approve_schedule' }
  | { type: 'flow_confirm_parts' }
  | { type: 'flow_generate_report' }
  | { type: 'flow_new_case' }
  | { type: 'query'; text: string };

const LANG_TO_BCP47: Record<LanguageCode, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
};

export function parseVoiceIntent(rawText: string): VoiceCommandIntent {
  const lower = rawText.trim().toLowerCase();

  if (/^(stop|stop speaking|be quiet|silence|cancel)\b/.test(lower)) {
    return { type: 'stop_speaking' };
  }
  if (/^(repeat|repeat step|say again)\b/.test(lower)) {
    return { type: 'repeat_step' };
  }
  if (/^(start new case|new case|restart flow|restart case)\b/.test(lower)) {
    return { type: 'flow_new_case' };
  }
  if (/^(go back|previous step|back)\b/.test(lower)) {
    return { type: 'flow_back' };
  }
  if (/^(skip|skip step|skip this)\b/.test(lower)) {
    return { type: 'flow_skip' };
  }
  if (/\b(take photo|open camera|take a photo|camera capture)\b/.test(lower)) {
    return { type: 'flow_take_photo' };
  }
  if (/\b(upload photo|open image|image inspection|upload image)\b/.test(lower)) {
    return { type: 'flow_upload_photo' };
  }
  if (/\b(approve schedule|confirm schedule|approve work order)\b/.test(lower)) {
    return { type: 'flow_approve_schedule' };
  }
  if (/\b(confirm parts|confirm spares|confirm order list|order parts)\b/.test(lower)) {
    return { type: 'flow_confirm_parts' };
  }
  if (/\b(generate report|compile report|create report|export report)\b/.test(lower)) {
    return { type: 'flow_generate_report' };
  }
  if (/^(next step)\b/.test(lower)) {
    return { type: 'next_step' };
  }
  if (/^(next|continue|yes|yes continue|proceed)\b/.test(lower)) {
    return { type: 'flow_next' };
  }
  if (/\bopen diagnosis\b|\bgo to diagnosis\b|\bfault diagnosis\b/.test(lower)) {
    return { type: 'navigate', path: '/diagnosis', label: 'Fault Diagnosis' };
  }
  if (/\bopen schedule\b|\bpredictive scheduler\b/.test(lower)) {
    return { type: 'navigate', path: '/schedule', label: 'Predictive Scheduler' };
  }
  if (/\bopen safety\b|\bsafety center\b/.test(lower)) {
    return { type: 'navigate', path: '/safety', label: 'Safety Center' };
  }
  if (/\bcreate work order\b|\bmake work order\b/.test(lower)) {
    return { type: 'create_work_order' };
  }
  if (/\bread safety warnings?\b|\bsafety warnings?\b/.test(lower)) {
    return { type: 'read_safety_warnings' };
  }

  const assetMatch = lower.match(/\bshow\s+(?:pump\s+|press\s+|motor\s+|compressor\s+)?([a-z]+-\d+|\d+|[a-z0-9-]+)\s+status\b/);
  if (assetMatch) {
    return { type: 'show_asset', assetQuery: assetMatch[1].toUpperCase() };
  }

  return { type: 'query', text: rawText.trim() };
}

function playTone(freq = 660, durationMs = 90) {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      void ctx.close();
    }, durationMs);
  } catch {
    // ignore AudioContext restriction
  }
}

export function useVoice(options?: {
  onIntent?: (intent: VoiceCommandIntent) => void;
}) {
  const {
    language,
    speechRate,
    voiceName,
    handsFreeMode,
    noisyFloorMode,
    setLastVoiceCaption,
  } = useAppStore();

  const [orbState, setOrbState] = useState<VoiceOrbState>('idle');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [stepQueue, setStepQueue] = useState<string[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const recognitionRef = useRef<any>(null);
  const onIntentRef = useRef(options?.onIntent);
  onIntentRef.current = options?.onIntent;

  const SpeechRecCtor =
    typeof window !== 'undefined'
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;

  const sttSupported = Boolean(SpeechRecCtor);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setAvailableVoices(list);
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [ttsSupported]);

  const stopSpeaking = useCallback(() => {
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    setOrbState('idle');
  }, [ttsSupported]);

  const speak = useCallback(
    (text: string, onEnd?: () => void) => {
      const clean = text.replace(/\[S\d+\]/g, '').replace(/[*#>`]/g, '').trim();
      setLastVoiceCaption(clean);
      if (!ttsSupported || !clean) {
        onEnd?.();
        return;
      }

      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = LANG_TO_BCP47[language];
      utter.rate = speechRate;
      if (voiceName) {
        const chosen = availableVoices.find(v => v.name === voiceName);
        if (chosen) utter.voice = chosen;
      }

      setOrbState('speaking');
      utter.onend = () => {
        setOrbState('idle');
        onEnd?.();
      };
      utter.onerror = () => {
        setOrbState('idle');
      };
      window.speechSynthesis.speak(utter);
    },
    [ttsSupported, language, speechRate, voiceName, availableVoices, setLastVoiceCaption],
  );

  const startStepByStep = useCallback(
    (steps: string[]) => {
      if (!steps.length) return;
      setStepQueue(steps);
      setStepIndex(0);
      speak(`Step 1 of ${steps.length}: ${steps[0]}`);
    },
    [speak],
  );

  const nextStep = useCallback(() => {
    if (!stepQueue.length) return;
    const nextIdx = stepIndex + 1;
    if (nextIdx >= stepQueue.length) {
      speak('All repair steps completed.');
      return;
    }
    setStepIndex(nextIdx);
    speak(`Step ${nextIdx + 1} of ${stepQueue.length}: ${stepQueue[nextIdx]}`);
  }, [stepQueue, stepIndex, speak]);

  const repeatStep = useCallback(() => {
    if (!stepQueue.length) return;
    speak(`Repeating step ${stepIndex + 1}: ${stepQueue[stepIndex]}`);
  }, [stepQueue, stepIndex, speak]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setOrbState(prev => (prev === 'listening' ? 'idle' : prev));
  }, []);

  const startListening = useCallback(() => {
    setErrorMsg('');
    if (!SpeechRecCtor) {
      setErrorMsg('Web Speech API is not supported in this browser (best in Chrome/Edge). Please type your question below.');
      return;
    }

    stopSpeaking();
    playTone(720, 80);

    const rec = new SpeechRecCtor();
    recognitionRef.current = rec;
    rec.lang = LANG_TO_BCP47[language];
    rec.interimResults = true;
    rec.continuous = handsFreeMode;

    rec.onstart = () => setOrbState('listening');

    rec.onresult = (event: any) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) finalChunk += res[0].transcript;
        else interim += res[0].transcript;
      }
      if (interim) setInterimTranscript(interim);
      if (finalChunk.trim()) {
        const cleaned = finalChunk.trim();
        setFinalTranscript(cleaned);
        setInterimTranscript('');
        playTone(520, 70);
        const intent = parseVoiceIntent(cleaned);
        if (intent.type === 'stop_speaking') {
          stopSpeaking();
        } else if (intent.type === 'next_step') {
          if (stepQueue.length > 0) nextStep();
          else onIntentRef.current?.({ type: 'flow_next' });
        } else if (intent.type === 'repeat_step') {
          repeatStep();
        } else if (!noisyFloorMode || intent.type !== 'query') {
          onIntentRef.current?.(intent);
        }
      }
    };

    rec.onerror = (ev: any) => {
      setOrbState('idle');
      if (ev.error === 'not-allowed') {
        setErrorMsg('Microphone permission denied. Allow mic access or type below.');
      } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setErrorMsg(`Voice recognition error: ${ev.error}. You can type below.`);
      }
    };

    rec.onend = () => {
      setOrbState(prev => (prev === 'listening' ? 'idle' : prev));
    };

    rec.start();
  }, [SpeechRecCtor, language, handsFreeMode, noisyFloorMode, stopSpeaking, nextStep, repeatStep]);

  return {
    sttSupported,
    ttsSupported,
    orbState,
    setOrbState,
    interimTranscript,
    finalTranscript,
    setFinalTranscript,
    availableVoices,
    stepQueue,
    stepIndex,
    errorMsg,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    startStepByStep,
    nextStep,
    repeatStep,
  };
}
