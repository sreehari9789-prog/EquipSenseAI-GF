import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Info, Mic, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { NextStepCard } from '../components/NextStepCard.js';
import { MachineIllustration } from '../design/MachineArt/MachineIllustration.js';
import { getNextSuggestion } from '../flow/orchestrator.js';
import { useGuidedFlow } from '../hooks/useGuidedFlow.js';
import { useVoice } from '../hooks/useVoice.js';
import { api, Equipment } from '../lib/api.js';
import { compressImageFile } from '../lib/imageCompression.js';
import { useAppStore } from '../lib/store.js';

interface QueuedPhoto {
  localId: string;
  file: File;
  previewUrl: string;
  note: string;
}

const DEFAULT_TIPS: Record<string, string[]> = {
  compressor: [
    'Capture the airend housing, oil cooler fins, and sight-glass level.',
    'Photograph intake air filter DP gauge and belt/coupling guard.',
    'Include discharge temperature gauge or HMI alarm readout if visible.',
  ],
  pump: [
    'Capture mechanical seal housing and baseplate drip pan for weeping.',
    'Photograph coupling guard and suction strainer differential gauge.',
  ],
  hydraulic_press: [
    'Photograph cylinder rod seals and hose manifolds (use cardboard—never bare hands under pressure).',
    'Include reservoir sight glass and return filter bypass indicator.',
  ],
};

export const ImageInspectionPage: React.FC = () => {
  const { selectedEquipmentId, setSelectedEquipmentId, applyCaseUpdate } = useAppStore();
  const { activeCase, startGuidedFlow, goToStep } = useGuidedFlow();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [queued, setQueued] = useState<QueuedPhoto[]>([]);
  const [photoTips, setPhotoTips] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [dragging, setDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [dictateTargetId, setDictateTargetId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const voice = useVoice({
    onIntent: intent => {
      if (intent.type === 'query' && dictateTargetId) {
        const text = intent.text;
        setQueued(prev => prev.map(q => (q.localId === dictateTargetId ? { ...q, note: text } : q)));
        if (activeCase?.images.some(im => im.id === dictateTargetId)) {
          void api.updateCaseImageNote(activeCase.id, dictateTargetId, text).then(r => applyCaseUpdate(r.case));
        }
        setDictateTargetId(null);
      }
    },
  });

  useEffect(() => {
    api.getEquipmentList().then(r => setEquipment(r.equipment || [])).catch(() => undefined);
  }, []);

  useEffect(() => {
    const type = activeCase?.equipment?.type || equipment.find(e => e.id === selectedEquipmentId)?.type;
    if (activeCase) {
      api.getCase(activeCase.id)
        .then(r => {
          applyCaseUpdate(r.case);
          setPhotoTips(r.photoTips || []);
        })
        .catch(() => {
          setPhotoTips(DEFAULT_TIPS[type || ''] || [
            'Take one wide shot showing overall machine housing and guards.',
            'Take a close-up of bearings, seals, couplings, or leaks.',
            'Capture any hot spots, belt fraying, or alarm indicators.',
          ]);
        });
    } else {
      setPhotoTips(DEFAULT_TIPS[type || ''] || [
        'Take one wide shot showing overall machine housing and guards.',
        'Take a close-up of bearings, seals, couplings, or leaks.',
        'Capture any gauge or fault code.',
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCase?.id, activeCase?.equipment?.type]);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => () => stopCameraStream(), []);

  useEffect(() => {
    const onVoiceAction = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.type === 'take_photo') void openLiveCamera();
      else if (detail?.type === 'upload_photo') fileInputRef.current?.click();
    };
    window.addEventListener('equipsense:voice-action', onVoiceAction);
    return () => window.removeEventListener('equipsense:voice-action', onVoiceAction);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addFiles = async (fileList: FileList | File[]) => {
    setError('');
    const incoming = Array.from(fileList);
    const prepared: QueuedPhoto[] = [];

    for (const file of incoming) {
      if (!file.type.startsWith('image/')) {
        setError(`"${file.name}" is not a supported image (use PNG, JPG, JPEG, or WEBP).`);
        continue;
      }
      if (file.size > 15 * 1024 * 1024) {
        setError(`"${file.name}" exceeds the 15 MB pre-compression limit.`);
        continue;
      }
      try {
        const compressed = await compressImageFile(file);
        if (compressed.size > 5 * 1024 * 1024) {
          setError(`"${file.name}" remained over 5 MB after compression.`);
          continue;
        }
        prepared.push({
          localId: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          file: compressed,
          previewUrl: URL.createObjectURL(compressed),
          note: '',
        });
      } catch (err: any) {
        setError(err?.message || 'Unable to process image.');
      }
    }

    if (prepared.length > 0) {
      setQueued(prev => [...prev, ...prepared].slice(0, 6));
    }
  };

  const openLiveCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 60);
    } catch {
      setError('Camera permission was denied or unavailable. Use "Upload / Choose Photos" or mobile camera file input instead.');
      cameraInputRef.current?.click();
    }
  };

  const captureFromVideo = async () => {
    if (!videoRef.current) return;
    const v = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth || 1280;
    canvas.height = v.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(async blob => {
      if (!blob) return;
      const file = new File([blob], `inspection-${Date.now()}.jpg`, { type: 'image/jpeg' });
      await addFiles([file]);
      stopCameraStream();
    }, 'image/jpeg', 0.85);
  };

  const uploadQueuedPhotos = async () => {
    if (queued.length === 0) return;
    setUploading(true);
    setProgressPct(20);
    setError('');
    setStatusMsg('');

    try {
      let targetCase = activeCase;
      if (!targetCase) {
        const res = await api.createCase({ equipmentId: selectedEquipmentId || equipment[0]?.id });
        targetCase = res.case;
        applyCaseUpdate(res.case);
      }

      setProgressPct(55);
      const fd = new FormData();
      queued.forEach(q => fd.append('images', q.file));
      fd.append('notesJson', JSON.stringify(queued.map(q => q.note)));

      const res = await api.uploadCaseImages(targetCase.id, fd);
      setProgressPct(100);
      applyCaseUpdate(res.case);
      queued.forEach(q => URL.revokeObjectURL(q.previewUrl));
      setQueued([]);
      setStatusMsg(`Uploaded ${res.uploadedImages.length} photo(s) cleanly. Ready for Fault Diagnosis.`);
    } catch (err: any) {
      setError(err?.message || 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const currentEq = activeCase?.equipment || equipment.find(e => e.id === selectedEquipmentId) || equipment[0];
  const nextSuggestion = getNextSuggestion(activeCase, 'image');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-[44px] font-bold">
            {activeCase ? 'Step 2 · Visual Fault Capture' : 'Image Inspection Capture'}
          </h1>
          <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
            Take or drop inspection photos, add fault area notes by typing or voice, and compress before upload.
          </p>
        </div>

        {!activeCase && (
          <div className="flex items-center gap-3">
            <select
              value={selectedEquipmentId}
              onChange={e => setSelectedEquipmentId(e.target.value)}
              className="tap-target rounded-lg border px-3 py-2 text-[15px]"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel)', color: 'var(--text)' }}
            >
              {equipment.map(eq => (
                <option key={eq.id} value={eq.id}>{eq.id} — {eq.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void startGuidedFlow(selectedEquipmentId)}
              className="tap-target px-4 py-2 rounded-lg font-semibold text-sm"
              style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
            >
              Start Guided Case
            </button>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Guided Photo Tips */}
        <div className="lg:col-span-4 bp-card p-5 space-y-4">
          <div className="flex items-center gap-2 font-mono text-xs uppercase" style={{ color: 'var(--accent-teal)' }}>
            <Info className="w-4 h-4" />
            <span>What to Photograph</span>
          </div>
          {currentEq && (
            <div className="rounded-xl border p-3 flex items-center gap-3" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
              <div className="w-20 h-16 shrink-0">
                <MachineIllustration type={currentEq.type as any} status={(currentEq.status as any) || 'warning'} />
              </div>
              <div className="min-w-0">
                <div className="font-mono text-xs font-bold" style={{ color: 'var(--accent-amber)' }}>{currentEq.id}</div>
                <div className="font-semibold text-sm truncate">{currentEq.name}</div>
              </div>
            </div>
          )}
          <ul className="space-y-2.5 text-[15px]">
            {photoTips.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full text-xs font-mono font-bold flex items-center justify-center shrink-0 mt-0.5" style={{ backgroundColor: 'rgba(31,209,181,0.16)', color: 'var(--accent-teal)' }}>
                  {idx + 1}
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Right: Capture, Drag-and-Drop, Notes & Previews */}
        <div className="lg:col-span-8 space-y-4">
          <div
            onDragOver={e => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={e => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files?.length) void addFiles(e.dataTransfer.files);
            }}
            className="bp-card p-6 border-2 border-dashed text-center space-y-4 transition"
            style={{
              borderColor: dragging ? 'var(--accent-teal)' : 'var(--line)',
              backgroundColor: dragging ? 'rgba(31,209,181,0.08)' : 'var(--panel)',
            }}
          >
            <Upload className="w-10 h-10 mx-auto" style={{ color: 'var(--accent-amber)' }} />
            <div className="space-y-1">
              <div className="font-display text-xl font-bold">Take Photo or Drag & Drop Fault Images</div>
              <p className="text-sm" style={{ color: 'var(--muted)' }}>
                Supports PNG, JPG, JPEG, WEBP (auto-compressed client-side before upload, up to 6 photos per case).
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void openLiveCamera()}
                className="tap-target px-5 py-2.5 rounded-lg font-semibold text-sm inline-flex items-center gap-2"
                style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
              >
                <Camera className="w-4 h-4" />
                <span>Take Camera Photo</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="tap-target px-5 py-2.5 rounded-lg border font-semibold text-sm inline-flex items-center gap-2"
                style={{ borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)' }}
              >
                <Upload className="w-4 h-4" />
                <span>Choose / Upload Photos</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
              multiple
              className="sr-only"
              aria-label="Upload fault photos"
              onChange={e => {
                if (e.target.files?.length) void addFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              aria-label="Capture photo from mobile camera"
              onChange={e => {
                if (e.target.files?.length) void addFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>

          {/* Live Camera Preview */}
          {cameraOpen && (
            <div className="bp-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <strong className="font-display text-lg">Live Camera Capture</strong>
                <button type="button" onClick={stopCameraStream} className="tap-target px-3 rounded-lg border text-sm inline-flex items-center gap-1" style={{ borderColor: 'var(--line)' }}>
                  <X className="w-4 h-4" /> Close Camera
                </button>
              </div>
              <video ref={videoRef} autoPlay playsInline className="w-full max-h-72 rounded-lg bg-black object-cover" />
              <button
                type="button"
                onClick={() => void captureFromVideo()}
                className="tap-target w-full rounded-lg font-semibold py-2.5"
                style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
              >
                Capture Frame
              </button>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-lg border px-4 py-3 text-sm font-medium" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
              {error}
            </div>
          )}
          {statusMsg && (
            <div role="status" className="rounded-lg border px-4 py-3 text-sm font-medium flex items-center gap-2" style={{ borderColor: 'var(--accent-teal)', color: 'var(--accent-teal)' }}>
              <CheckCircle2 className="w-4 h-4" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* Queued Pre-Upload Previews */}
          {queued.length > 0 && (
            <div className="bp-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold">Ready to Upload ({queued.length})</h2>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => void uploadQueuedPhotos()}
                  className="tap-target px-5 py-2 rounded-lg font-semibold text-sm inline-flex items-center gap-2"
                  style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
                >
                  <Upload className="w-4 h-4" />
                  <span>{uploading ? `Uploading ${progressPct}%…` : `Upload ${queued.length} Photo(s)`}</span>
                </button>
              </div>

              {uploading && (
                <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--panel-elevated)' }}>
                  <div className="h-full transition-all" style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent-teal)' }} />
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                {queued.map((q, idx) => (
                  <div key={q.localId} className="rounded-xl border p-3 space-y-2.5" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                    <img src={q.previewUrl} alt={`Queued inspection #${idx + 1}`} className="w-full h-40 object-cover rounded-lg" />
                    <div className="flex items-center justify-between text-xs font-mono" style={{ color: 'var(--muted)' }}>
                      <span>{(q.file.size / 1024).toFixed(0)} KB</span>
                      <button
                        type="button"
                        onClick={() => {
                          URL.revokeObjectURL(q.previewUrl);
                          setQueued(prev => prev.filter(item => item.localId !== q.localId));
                        }}
                        className="text-red-400 hover:underline inline-flex items-center gap-1"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Retake / Remove
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={q.note}
                        onChange={e => setQueued(prev => prev.map(item => (item.localId === q.localId ? { ...item, note: e.target.value } : item)))}
                        placeholder='Annotation note (e.g., "oil weeping from cooler")'
                        className="tap-target flex-1 rounded-lg border px-3 py-1.5 text-sm"
                        style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel)', color: 'var(--text)' }}
                      />
                      {voice.sttSupported && (
                        <button
                          type="button"
                          onClick={() => {
                            setDictateTargetId(q.localId);
                            voice.startListening();
                          }}
                          aria-label="Speak photo annotation note"
                          className="tap-target px-2.5 rounded-lg border"
                          style={{ borderColor: dictateTargetId === q.localId ? 'var(--accent-amber)' : 'var(--line)', color: 'var(--accent-amber)' }}
                        >
                          <Mic className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Uploaded Case Photos */}
          {activeCase && activeCase.images.length > 0 && (
            <div className="bp-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">Case Photos ({activeCase.images.length})</h2>
                <button
                  type="button"
                  onClick={() => void goToStep('diagnosis')}
                  className="tap-target px-4 py-2 rounded-lg font-semibold text-sm"
                  style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
                >
                  Run Multimodal Diagnosis →
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                {activeCase.images.map((im, idx) => (
                  <div key={im.id} className="rounded-xl border p-3 space-y-2.5" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
                    <img src={im.url} alt={`Case inspection photo #${idx + 1}`} className="w-full h-40 object-cover rounded-lg" />
                    <div className="flex items-center justify-between text-xs font-mono" style={{ color: 'var(--muted)' }}>
                      <span>Photo #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => void api.deleteCaseImage(activeCase.id, im.id).then(r => applyCaseUpdate(r.case))}
                        className="text-red-400 hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        defaultValue={im.notes}
                        onBlur={e => {
                          if (e.target.value !== im.notes) {
                            void api.updateCaseImageNote(activeCase.id, im.id, e.target.value).then(r => applyCaseUpdate(r.case));
                          }
                        }}
                        placeholder="Add fault area observation…"
                        className="tap-target flex-1 rounded-lg border px-3 py-1.5 text-sm"
                        style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel)', color: 'var(--text)' }}
                      />
                      {voice.sttSupported && (
                        <button
                          type="button"
                          onClick={() => {
                            setDictateTargetId(im.id);
                            voice.startListening();
                          }}
                          aria-label="Speak note for uploaded photo"
                          className="tap-target px-2.5 rounded-lg border"
                          style={{ borderColor: dictateTargetId === im.id ? 'var(--accent-amber)' : 'var(--line)', color: 'var(--accent-amber)' }}
                        >
                          <Mic className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {nextSuggestion && (
            <NextStepCard
              title={nextSuggestion.title}
              reason={nextSuggestion.reason}
              continueLabel="Run Fault Diagnosis"
              onContinue={() => void goToStep('diagnosis')}
            />
          )}
        </div>
      </div>
    </div>
  );
};
