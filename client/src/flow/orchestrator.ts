import { FlowStep, MaintenanceCase } from '../lib/api.js';

export const FLOW_STEPS: FlowStep[] = ['copilot', 'image', 'diagnosis', 'schedule', 'parts', 'report'];

export interface FlowStepMeta {
  step: FlowStep;
  number: number;
  label: string;
  shortLabel: string;
  route: string;
  description: string;
}

export const FLOW_STEP_META: Record<FlowStep, FlowStepMeta> = {
  copilot: {
    step: 'copilot',
    number: 1,
    label: 'AI Copilot',
    shortLabel: 'Copilot',
    route: '/copilot',
    description: 'Speak or describe symptoms to identify the asset and retrieve grounded manual guidance.',
  },
  image: {
    step: 'image',
    number: 2,
    label: 'Image Input',
    shortLabel: 'Photos',
    route: '/image',
    description: 'Capture or upload inspection photos with optional spoken or typed notes.',
  },
  diagnosis: {
    step: 'diagnosis',
    number: 3,
    label: 'Fault Diagnosis',
    shortLabel: 'Diagnosis',
    route: '/diagnosis',
    description: 'Inspect multimodal evidence, safety warnings first, and ranked probable faults.',
  },
  schedule: {
    step: 'schedule',
    number: 4,
    label: 'Predictive Schedule',
    shortLabel: 'Schedule',
    route: '/schedule',
    description: 'Review RUL countdown, urgency, downtime savings, and LOTO-gated work order.',
  },
  parts: {
    step: 'parts',
    number: 5,
    label: 'Spare Parts',
    shortLabel: 'Spares',
    route: '/spares',
    description: 'Verify stock vs scheduled lead time and confirm required parts / purchase requests.',
  },
  report: {
    step: 'report',
    number: 6,
    label: 'Case Report',
    shortLabel: 'Report',
    route: '/reports',
    description: 'Compile full case report, listen aloud, and export PDF or Markdown.',
  },
};

export type VisualStepStatus = 'done' | 'current' | 'needs_refresh' | 'locked';

export function canEnterStep(caseObj: MaintenanceCase | null, target: FlowStep): boolean {
  if (!caseObj) return target === 'copilot';
  if (target === 'copilot') return true;
  if (caseObj.completedSteps.includes(target)) return true;

  const hasMachine = Boolean(caseObj.equipment);
  if (target === 'image') return hasMachine || caseObj.completedSteps.includes('copilot');
  if (target === 'diagnosis') return hasMachine;
  if (target === 'schedule') return hasMachine && (Boolean(caseObj.diagnosis) || caseObj.completedSteps.includes('diagnosis') || caseObj.completedSteps.includes('image'));
  if (target === 'parts') return hasMachine && (Boolean(caseObj.diagnosis) || Boolean(caseObj.schedule) || caseObj.completedSteps.includes('schedule'));
  if (target === 'report') return hasMachine;
  return false;
}

export function getStepStatus(caseObj: MaintenanceCase | null, step: FlowStep): VisualStepStatus {
  if (!caseObj) return step === 'copilot' ? 'current' : 'locked';
  if (caseObj.staleSteps.includes(step)) return 'needs_refresh';
  if (caseObj.currentStep === step) return 'current';
  if (caseObj.completedSteps.includes(step)) return 'done';
  return canEnterStep(caseObj, step) ? 'done' : 'locked';
}

export function getNextStep(step: FlowStep): FlowStep | null {
  const idx = FLOW_STEPS.indexOf(step);
  if (idx < 0 || idx >= FLOW_STEPS.length - 1) return null;
  return FLOW_STEPS[idx + 1];
}

export function getPrevStep(step: FlowStep): FlowStep | null {
  const idx = FLOW_STEPS.indexOf(step);
  if (idx <= 0) return null;
  return FLOW_STEPS[idx - 1];
}

export interface NextSuggestionInfo {
  title: string;
  reason: string;
  voicePrompt: string;
  nextStep: FlowStep;
  targetRoute: string;
}

export function getNextSuggestion(caseObj: MaintenanceCase | null, currentStep: FlowStep): NextSuggestionInfo | null {
  if (!caseObj) return null;

  if (currentStep === 'copilot' && caseObj.copilotAnswer) {
    if (!caseObj.equipment) return null;
    return {
      title: 'Open Image Inspection?',
      reason: `I need a photo of the fault area on ${caseObj.equipment.name} to confirm visual evidence.`,
      voicePrompt: 'I need a photo of the fault area. Shall I open image inspection?',
      nextStep: 'image',
      targetRoute: FLOW_STEP_META.image.route,
    };
  }

  if (currentStep === 'image' && caseObj.equipment) {
    return {
      title: 'Run Fault Diagnosis?',
      reason: caseObj.images.length > 0
        ? `Analyze ${caseObj.images.length} photo(s) together with live telemetry and operator symptoms.`
        : 'Continue to fault diagnosis using symptoms, telemetry, and guided visual checklist.',
      voicePrompt: 'Photos are ready. Shall I run fault diagnosis?',
      nextStep: 'diagnosis',
      targetRoute: FLOW_STEP_META.diagnosis.route,
    };
  }

  if (currentStep === 'diagnosis' && caseObj.diagnosis?.faults?.length) {
    const topFault = caseObj.diagnosis.faults[0];
    return {
      title: 'Check Maintenance Schedule?',
      reason: `Fault found: ${topFault.name} (${topFault.confidence}% confidence). Compute RUL and LOTO schedule window.`,
      voicePrompt: `Fault found: ${topFault.name}. Shall I check the maintenance schedule?`,
      nextStep: 'schedule',
      targetRoute: FLOW_STEP_META.schedule.route,
    };
  }

  if (currentStep === 'schedule' && caseObj.schedule) {
    return {
      title: 'Open Spare Parts?',
      reason: 'Review fault-matched parts, bin stock, and lead-time fit against your service date.',
      voicePrompt: 'Parts will be needed. Open spare parts?',
      nextStep: 'parts',
      targetRoute: FLOW_STEP_META.parts.route,
    };
  }

  if (currentStep === 'parts' && caseObj.parts.length > 0) {
    return {
      title: 'Compile Case Report?',
      reason: 'Generate the complete PDF & Markdown case report with photos, LOTO status, and parts BOM.',
      voicePrompt: 'Parts list ready. Shall I compile the maintenance case report?',
      nextStep: 'report',
      targetRoute: FLOW_STEP_META.report.route,
    };
  }

  return null;
}

export interface FlowOrchestratorState {
  activeCase: MaintenanceCase | null;
}

export type FlowAction =
  | { type: 'LOAD_CASE'; payload: MaintenanceCase | null }
  | { type: 'GO_TO_STEP'; step: FlowStep }
  | { type: 'COMPLETE_STEP'; step: FlowStep }
  | { type: 'SKIP_STEP'; step: FlowStep }
  | { type: 'EDIT_EARLIER_STEP'; step: FlowStep }
  | { type: 'GO_BACK' }
  | { type: 'RESTART'; payload: MaintenanceCase };

export function orchestratorReducer(state: FlowOrchestratorState, action: FlowAction): FlowOrchestratorState {
  if (action.type === 'LOAD_CASE' || action.type === 'RESTART') {
    return { activeCase: action.payload };
  }
  const current = state.activeCase;
  if (!current) return state;

  switch (action.type) {
    case 'GO_TO_STEP': {
      if (!canEnterStep(current, action.step)) return state;
      return {
        activeCase: {
          ...current,
          currentStep: action.step,
        },
      };
    }
    case 'COMPLETE_STEP': {
      const done = Array.from(new Set([...current.completedSteps, action.step]));
      const stale = current.staleSteps.filter(s => s !== action.step);
      const next = getNextStep(action.step);
      return {
        activeCase: {
          ...current,
          completedSteps: done,
          staleSteps: stale,
          currentStep: next || action.step,
        },
      };
    }
    case 'SKIP_STEP': {
      const next = getNextStep(action.step);
      if (!next) return state;
      const done = Array.from(new Set([...current.completedSteps, action.step]));
      return {
        activeCase: {
          ...current,
          completedSteps: done,
          currentStep: next,
        },
      };
    }
    case 'EDIT_EARLIER_STEP': {
      const idx = FLOW_STEPS.indexOf(action.step);
      const stale = new Set(current.staleSteps);
      for (let i = idx + 1; i < FLOW_STEPS.length; i++) {
        stale.add(FLOW_STEPS[i]);
      }
      return {
        activeCase: {
          ...current,
          currentStep: action.step,
          staleSteps: Array.from(stale),
        },
      };
    }
    case 'GO_BACK': {
      const prev = getPrevStep(current.currentStep);
      if (!prev) return state;
      return {
        activeCase: {
          ...current,
          currentStep: prev,
        },
      };
    }
    default:
      return state;
  }
}
