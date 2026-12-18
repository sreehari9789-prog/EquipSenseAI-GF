import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  canEnterStep,
  FLOW_STEP_META,
  getNextStep,
  getPrevStep,
  orchestratorReducer,
} from '../flow/orchestrator.js';
import { api, FlowStep, MaintenanceCase } from '../lib/api.js';
import { useAppStore } from '../lib/store.js';

export function useGuidedFlow() {
  const navigate = useNavigate();
  const {
    language,
    activeCase,
    caseHistory,
    setActiveCase,
    setCaseHistory,
    applyCaseUpdate,
  } = useAppStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refreshCases = useCallback(async () => {
    try {
      const res = await api.listCases();
      const list = res.cases || [];
      setCaseHistory(list);
      // Sync activeCase with backend truth on mount/reload so DB stays single source of truth
      if (activeCase) {
        const latest = list.find(c => c.id === activeCase.id);
        if (latest) {
          applyCaseUpdate(latest);
        }
      }
      return list;
    } catch {
      return [];
    }
  }, [activeCase, applyCaseUpdate, setCaseHistory]);

  const startGuidedFlow = useCallback(
    async (equipmentId?: string) => {
      setBusy(true);
      setError('');
      try {
        const res = await api.createCase({ language, equipmentId });
        applyCaseUpdate(res.case);
        navigate(`${FLOW_STEP_META.copilot.route}?voice=1`);
        return res.case;
      } catch (e: any) {
        setError(e?.message || 'Unable to start guided maintenance case');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [applyCaseUpdate, language, navigate],
  );

  const resumeCase = useCallback(
    async (c: MaintenanceCase, navigateToCurrent = true) => {
      setBusy(true);
      setError('');
      try {
        const res = await api.getCase(c.id);
        applyCaseUpdate(res.case);
        if (navigateToCurrent) {
          navigate(FLOW_STEP_META[res.case.currentStep]?.route || '/copilot');
        }
        return res.case;
      } catch {
        applyCaseUpdate(c);
        if (navigateToCurrent) {
          navigate(FLOW_STEP_META[c.currentStep]?.route || '/copilot');
        }
        return c;
      } finally {
        setBusy(false);
      }
    },
    [applyCaseUpdate, navigate],
  );

  const goToStep = useCallback(
    async (step: FlowStep) => {
      if (!activeCase || !canEnterStep(activeCase, step)) return;
      const nextState = orchestratorReducer({ activeCase }, { type: 'GO_TO_STEP', step });
      if (!nextState.activeCase) return;
      applyCaseUpdate(nextState.activeCase);
      navigate(FLOW_STEP_META[step].route);
      try {
        const res = await api.patchCase(activeCase.id, { currentStep: step });
        applyCaseUpdate(res.case);
      } catch {
        // local optimistic state remains valid; retry on next API action
      }
    },
    [activeCase, applyCaseUpdate, navigate],
  );

  const goBack = useCallback(async () => {
    if (!activeCase) return;
    const prev = getPrevStep(activeCase.currentStep);
    if (prev) await goToStep(prev);
  }, [activeCase, goToStep]);

  const skipStep = useCallback(async () => {
    if (!activeCase) return;
    const next = getNextStep(activeCase.currentStep);
    if (!next) return;
    const nextState = orchestratorReducer({ activeCase }, { type: 'SKIP_STEP', step: activeCase.currentStep });
    if (!nextState.activeCase) return;
    applyCaseUpdate(nextState.activeCase);
    navigate(FLOW_STEP_META[next].route);
    try {
      const res = await api.patchCase(activeCase.id, {
        currentStep: next,
        completedSteps: nextState.activeCase.completedSteps,
        timelineNote: `Skipped optional step ${FLOW_STEP_META[activeCase.currentStep].label}.`,
      });
      applyCaseUpdate(res.case);
    } catch {
      // keep optimistic
    }
  }, [activeCase, applyCaseUpdate, navigate]);

  const exitFlow = useCallback(() => {
    setActiveCase(null);
  }, [setActiveCase]);

  return {
    activeCase,
    caseHistory,
    busy,
    error,
    refreshCases,
    startGuidedFlow,
    resumeCase,
    goToStep,
    goBack,
    skipStep,
    exitFlow,
  };
}
