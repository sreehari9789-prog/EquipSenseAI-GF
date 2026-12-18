import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MaintenanceCase } from './api.js';

export type ThemeMode = 'dark' | 'light';
export type FontSizeOption = 15 | 17 | 19 | 22;
export type LanguageCode = 'en' | 'hi' | 'ta';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'technician' | 'supervisor' | 'admin';
  department: string;
}

interface AppState {
  token: string | null;
  user: AuthUser | null;
  theme: ThemeMode;
  fontSize: FontSizeOption;
  language: LanguageCode;
  speechRate: number;
  voiceName: string;
  noisyFloorMode: boolean;
  handsFreeMode: boolean;
  selectedEquipmentId: string;
  lastVoiceCaption: string;

  setAuth: (token: string, user: AuthUser) => void;
  logout: () => void;
  setTheme: (theme: ThemeMode) => void;
  setFontSize: (size: FontSizeOption) => void;
  setLanguage: (lang: LanguageCode) => void;
  setSpeechRate: (rate: number) => void;
  setVoiceName: (name: string) => void;
  setNoisyFloorMode: (on: boolean) => void;
  setHandsFreeMode: (on: boolean) => void;
  setSelectedEquipmentId: (id: string) => void;
  setLastVoiceCaption: (caption: string) => void;
  activeCase: MaintenanceCase | null;
  caseHistory: MaintenanceCase[];
  setActiveCase: (c: MaintenanceCase | null) => void;
  setCaseHistory: (list: MaintenanceCase[]) => void;
  applyCaseUpdate: (c: MaintenanceCase) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    set => ({
      token: null,
      user: null,
      theme: 'dark',
      fontSize: 17,
      language: 'en',
      speechRate: 1.0,
      voiceName: '',
      noisyFloorMode: false,
      handsFreeMode: false,
      selectedEquipmentId: 'P-101',
      lastVoiceCaption: '',
      activeCase: null,
      caseHistory: [],

      setAuth: (token, user) => set({ token, user }),
      logout: () => set({ token: null, user: null, activeCase: null, caseHistory: [] }),
      setTheme: theme => {
        document.documentElement.setAttribute('data-theme', theme);
        if (theme === 'dark') document.documentElement.classList.add('dark');
        else document.documentElement.classList.remove('dark');
        set({ theme });
      },
      setFontSize: fontSize => {
        document.documentElement.style.setProperty('--root-font-size', `${fontSize}px`);
        set({ fontSize });
      },
      setLanguage: language => set({ language }),
      setSpeechRate: speechRate => set({ speechRate }),
      setVoiceName: voiceName => set({ voiceName }),
      setNoisyFloorMode: noisyFloorMode => set({ noisyFloorMode }),
      setHandsFreeMode: handsFreeMode => set({ handsFreeMode }),
      setSelectedEquipmentId: selectedEquipmentId => set({ selectedEquipmentId }),
      setLastVoiceCaption: lastVoiceCaption => set({ lastVoiceCaption }),
      setActiveCase: activeCase =>
        set(state => ({
          activeCase,
          selectedEquipmentId: activeCase?.equipment?.id || state.selectedEquipmentId,
        })),
      setCaseHistory: caseHistory => set({ caseHistory }),
      applyCaseUpdate: updated =>
        set(state => ({
          activeCase: updated,
          selectedEquipmentId: updated.equipment?.id || state.selectedEquipmentId,
          caseHistory: [updated, ...state.caseHistory.filter(i => i.id !== updated.id)].slice(0, 30),
        })),
    }),
    {
      name: 'equipsense-control-room-v2',
      partialize: state => ({
        token: state.token,
        user: state.user,
        theme: state.theme,
        fontSize: state.fontSize,
        language: state.language,
        speechRate: state.speechRate,
        voiceName: state.voiceName,
        noisyFloorMode: state.noisyFloorMode,
        handsFreeMode: state.handsFreeMode,
        selectedEquipmentId: state.selectedEquipmentId,
        activeCase: state.activeCase,
      }),
    },
  ),
);
