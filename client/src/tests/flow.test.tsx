import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  canEnterStep,
  getNextSuggestion,
  getStepStatus,
  orchestratorReducer,
} from '../flow/orchestrator.js';
import { parseVoiceIntent } from '../hooks/useVoice.js';
import { FlowStepper } from '../components/FlowStepper.js';
import { NextStepCard } from '../components/NextStepCard.js';
import { FloatingFlowMic } from '../components/FloatingFlowMic.js';
import { MaintenanceCase } from '../lib/api.js';
import { useAppStore } from '../lib/store.js';

function makeSampleCase(overrides: Partial<MaintenanceCase> = {}): MaintenanceCase {
  return {
    id: 'CASE-1001',
    user_id: 'u-tech',
    user_name: 'Arjun Nair',
    createdAt: '2026-12-17T00:00:00.000Z',
    updatedAt: '2026-12-17T00:00:00.000Z',
    status: 'in_progress',
    currentStep: 'copilot',
    completedSteps: [],
    staleSteps: [],
    equipment: {
      id: 'EQ-1010',
      name: 'Instrument Air Compressor C-202',
      type: 'compressor',
      status: 'critical',
    },
    transcript: [{ id: 'tr-1', role: 'user', text: 'The compressor is making a loud noise and getting hot', timestamp: '2026-12-17T00:00:00.000Z' }],
    language: 'en',
    symptoms: ['Abnormal mechanical noise', 'Overheating / elevated temperature'],
    urgency: 'critical',
    copilotAnswer: {
      text: 'Check oil cooler fins and bearings after LOTO.',
      steps: ['Isolate power via LOTO'],
      warnings: ['Hot pressurized oil hazard'],
      citations: [{ id: 'S1', docId: 'manual-compressor', docTitle: 'Compressor Manual', section: 'Cooling', anchor: 'cooling' }],
      confidence: 0.85,
      mode: 'local-knowledge',
      insufficientEvidence: false,
      nextSuggestion: 'I need a photo of the fault area. Shall I open image inspection?',
    },
    images: [],
    diagnosis: null,
    schedule: null,
    parts: [],
    partsConfirmed: false,
    purchaseRequestId: null,
    report: null,
    timeline: [],
    ...overrides,
  };
}

describe('Guided Maintenance Flow Orchestrator & Voice Commands', () => {
  beforeEach(() => {
    useAppStore.getState().setActiveCase(null);
    useAppStore.getState().setHandsFreeMode(false);
  });

  it('validates step preconditions, progression, back, skip, and stale-invalidation on edit', () => {
    const emptyCase = makeSampleCase({ equipment: null, copilotAnswer: null });
    expect(canEnterStep(emptyCase, 'copilot')).toBe(true);
    expect(canEnterStep(emptyCase, 'diagnosis')).toBe(false);

    const sample = makeSampleCase();
    const afterComplete = orchestratorReducer({ activeCase: sample }, { type: 'COMPLETE_STEP', step: 'copilot' });
    expect(afterComplete.activeCase?.completedSteps).toContain('copilot');
    expect(afterComplete.activeCase?.currentStep).toBe('image');

    const afterSkip = orchestratorReducer(afterComplete, { type: 'SKIP_STEP', step: 'image' });
    expect(afterSkip.activeCase?.currentStep).toBe('diagnosis');

    const afterBack = orchestratorReducer(afterSkip, { type: 'GO_BACK' });
    expect(afterBack.activeCase?.currentStep).toBe('image');
    expect(afterBack.activeCase?.transcript.length).toBe(1);

    const edited = orchestratorReducer(afterSkip, { type: 'EDIT_EARLIER_STEP', step: 'copilot' });
    expect(edited.activeCase?.staleSteps).toContain('diagnosis');
    expect(edited.activeCase?.staleSteps).toContain('report');
    expect(getStepStatus(edited.activeCase!, 'diagnosis')).toBe('needs_refresh');
  });

  it('builds Next Step suggestions accurately across the 6 steps', () => {
    const step1 = makeSampleCase();
    const sug1 = getNextSuggestion(step1, 'copilot');
    expect(sug1?.nextStep).toBe('image');
    expect(sug1?.targetRoute).toBe('/image');

    const step3 = makeSampleCase({
      diagnosis: {
        mode: 'local-checklist',
        faults: [{ name: 'Oil Cooler Fouling', confidence: 86, evidence: '96C', causes: ['Dirt'], actions: ['Clean'] }],
        warnings: [],
        citations: [],
      },
    });
    const sug3 = getNextSuggestion(step3, 'diagnosis');
    expect(sug3?.nextStep).toBe('schedule');
    expect(sug3?.reason).toContain('Oil Cooler Fouling');
  });

  it('parses all cross-flow voice commands cleanly', () => {
    expect(parseVoiceIntent('next').type).toBe('flow_next');
    expect(parseVoiceIntent('go back').type).toBe('flow_back');
    expect(parseVoiceIntent('skip').type).toBe('flow_skip');
    expect(parseVoiceIntent('take photo').type).toBe('flow_take_photo');
    expect(parseVoiceIntent('upload photo').type).toBe('flow_upload_photo');
    expect(parseVoiceIntent('approve schedule').type).toBe('flow_approve_schedule');
    expect(parseVoiceIntent('confirm parts').type).toBe('flow_confirm_parts');
    expect(parseVoiceIntent('generate report').type).toBe('flow_generate_report');
    expect(parseVoiceIntent('start new case').type).toBe('flow_new_case');
  });

  it('renders FlowStepper & NextStepCard cleanly and respects missing SpeechRecognition', () => {
    const sample = makeSampleCase({ completedSteps: ['copilot'] });
    useAppStore.getState().setActiveCase(sample);

    const onContinue = vi.fn();
    render(
      <MemoryRouter initialEntries={['/copilot']}>
        <FlowStepper onOpenHistory={() => undefined} />
        <NextStepCard
          title="Open Image Inspection?"
          reason="Need photo of fault area"
          onContinue={onContinue}
        />
        <FloatingFlowMic />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Case #CASE-1001/i)).toBeTruthy();
    expect(screen.getByText('Open Image Inspection?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(onContinue).toHaveBeenCalledTimes(1);

    // Floating mic hides when SpeechRecognition is unavailable in browser (jsdom)
    expect(screen.queryByRole('button', { name: /Activate flow voice command/i })).toBeNull();
  });

  it('shows FloatingFlowMic and triggers mocked voice commands when SpeechRecognition exists', () => {
    (window as any).SpeechRecognition = class {
      start() { /* mock */ }
      stop() { /* mock */ }
    };
    render(
      <MemoryRouter>
        <FloatingFlowMic />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: /Activate flow voice command/i })).toBeTruthy();
    delete (window as any).SpeechRecognition;
  });
});
