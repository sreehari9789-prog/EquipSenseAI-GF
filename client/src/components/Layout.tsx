import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import {
  Activity,
  BookOpen,
  Bot,
  CalendarClock,
  Camera,
  Check,
  ClipboardList,
  History,
  LogOut,
  Menu,
  Package,
  PlayCircle,
  Settings,
  ShieldAlert,
  Stethoscope,
  Sun,
  Moon,
  X,
} from 'lucide-react';
import { EquipSenseLogo } from '../design/logo.js';
import { useGuidedFlow } from '../hooks/useGuidedFlow.js';
import { api, FlowStep } from '../lib/api.js';
import { FontSizeOption, useAppStore } from '../lib/store.js';
import { CaseHistoryModal } from './CaseHistoryModal.js';
import { FloatingFlowMic } from './FloatingFlowMic.js';
import { FlowStepper } from './FlowStepper.js';

const NAV_ITEMS: { to: string; label: string; icon: React.ElementType; flowStep?: FlowStep }[] = [
  { to: '/', label: 'Command Center', icon: Activity },
  { to: '/copilot', label: 'AI Copilot', icon: Bot, flowStep: 'copilot' },
  { to: '/image', label: 'Image Inspection', icon: Camera, flowStep: 'image' },
  { to: '/diagnosis', label: 'Fault Diagnosis', icon: Stethoscope, flowStep: 'diagnosis' },
  { to: '/schedule', label: 'Predictive Scheduler', icon: CalendarClock, flowStep: 'schedule' },
  { to: '/spares', label: 'Spare Parts', icon: Package, flowStep: 'parts' },
  { to: '/reports', label: 'Reports & PDF', icon: ClipboardList, flowStep: 'report' },
  { to: '/knowledge', label: 'Knowledge Library', icon: BookOpen },
  { to: '/safety', label: 'Safety Center', icon: ShieldAlert },
  { to: '/settings', label: 'Settings & Quality', icon: Settings },
];

const FONT_STEPS: { label: string; size: FontSizeOption }[] = [
  { label: 'A−', size: 15 },
  { label: 'A', size: 17 },
  { label: 'A+', size: 19 },
  { label: 'A++', size: 22 },
];

export const Layout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { token, user, theme, fontSize, lastVoiceCaption, setTheme, setFontSize, setLastVoiceCaption, logout } = useAppStore();
  const { activeCase, caseHistory, refreshCases, startGuidedFlow, busy: flowBusy } = useGuidedFlow();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [health, setHealth] = useState<{ aiMode: string; dbMode: string; kbChunks: number } | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    document.documentElement.style.setProperty('--root-font-size', `${fontSize}px`);
  }, [theme, fontSize]);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => undefined);
    if (token) {
      api.getMe()
        .then(() => void refreshCases())
        .catch(() => {
          // Only redirect if api.request() cleared token on HTTP 401; ignore transient 429/network errors
          if (!useAppStore.getState().token) {
            navigate('/login');
          }
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, navigate]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside
        className="hidden lg:flex lg:w-72 lg:flex-col border-r shrink-0"
        style={{ backgroundColor: 'var(--panel)', borderColor: 'var(--line)' }}
        aria-label="Primary navigation"
      >
        <div className="p-5 border-b space-y-3" style={{ borderColor: 'var(--line)' }}>
          <NavLink to="/" className="inline-block">
            <EquipSenseLogo variant="animated" size={40} />
          </NavLink>
          <button
            type="button"
            disabled={flowBusy}
            onClick={() => void startGuidedFlow()}
            className="tap-target w-full rounded-lg font-semibold text-[15px] flex items-center justify-center gap-2 px-3 py-2.5 transition hover:opacity-95"
            style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
          >
            <PlayCircle className="w-4 h-4 shrink-0" />
            <span>Start Guided Flow</span>
          </button>
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            className="min-h-[38px] w-full rounded-lg border text-xs font-mono font-semibold flex items-center justify-center gap-2 px-2.5 py-1.5"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
          >
            <History className="w-3.5 h-3.5" style={{ color: 'var(--accent-amber)' }} />
            <span>Case History ({caseHistory.length})</span>
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const stepCompleted = item.flowStep ? activeCase?.completedSteps.includes(item.flowStep) : false;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `tap-target flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-[16px] font-medium transition border ${
                    isActive ? 'font-semibold' : 'border-transparent hover:opacity-90'
                  }`
                }
                style={({ isActive }) =>
                  isActive
                    ? {
                        backgroundColor: 'var(--panel-elevated)',
                        borderColor: 'var(--accent-teal)',
                        color: 'var(--accent-teal)',
                      }
                    : { color: 'var(--text)' }
                }
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {stepCompleted && (
                  <span
                    aria-label={`${item.label} completed in active case`}
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'rgba(31, 209, 181, 0.18)', color: 'var(--accent-teal)' }}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t space-y-3" style={{ borderColor: 'var(--line)' }}>
          {health && (
            <div className="rounded-lg border p-2.5 text-sm space-y-1" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--muted)' }}>AI Engine</span>
                <span className="font-mono text-xs font-semibold" style={{ color: health.aiMode === 'openai' ? 'var(--accent-teal)' : 'var(--accent-amber)' }}>
                  {health.aiMode === 'openai' ? 'Live GenAI' : 'Local Knowledge'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--muted)' }}>Database</span>
                <span className="font-mono text-xs" style={{ color: 'var(--text)' }}>
                  {health.dbMode}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--muted)' }}>KB Chunks</span>
                <span className="font-mono text-xs" style={{ color: 'var(--info)' }}>
                  {health.kbChunks}
                </span>
              </div>
            </div>
          )}

          {user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-[15px] truncate">{user.name}</div>
                <div className="font-mono text-xs uppercase" style={{ color: 'var(--accent-amber)' }}>
                  {user.role}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="tap-target px-3 rounded-lg border inline-flex items-center justify-center"
                style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <NavLink
              to="/login"
              className="tap-target w-full rounded-lg font-semibold text-[16px] flex items-center justify-center"
              style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
            >
              Sign In
            </NavLink>
          )}
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Control Header */}
        <header
          className="sticky top-0 z-30 border-b px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 backdrop-blur-md"
          style={{ backgroundColor: 'var(--panel)', borderColor: 'var(--line)' }}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(v => !v)}
              className="lg:hidden tap-target px-3 rounded-lg border inline-flex items-center justify-center"
              style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="lg:hidden">
              <EquipSenseLogo variant="icon" size={32} />
            </div>
            <span className="font-mono text-xs uppercase tracking-widest hidden sm:inline" style={{ color: 'var(--muted)' }}>
              Industrial Maintenance Intelligence · Sample Plant Data
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Text Size Control (15px - 22px, persisted) */}
            <div
              className="inline-flex items-center rounded-lg border p-0.5"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}
              role="group"
              aria-label="Text size control"
            >
              {FONT_STEPS.map(step => (
                <button
                  key={step.size}
                  type="button"
                  onClick={() => setFontSize(step.size)}
                  aria-label={`Set text size ${step.size}px`}
                  aria-pressed={fontSize === step.size}
                  className="min-h-[40px] min-w-[42px] px-2.5 rounded-md text-sm font-mono font-semibold transition"
                  style={
                    fontSize === step.size
                      ? { backgroundColor: 'var(--accent-amber)', color: '#0B1220' }
                      : { color: 'var(--text)' }
                  }
                >
                  {step.label}
                </button>
              ))}
            </div>

            {/* Theme Toggle (Dark Blueprint vs Daylight Shop-Floor) */}
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="tap-target px-3.5 rounded-lg border inline-flex items-center gap-2 text-[15px] font-medium"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
              aria-label={`Switch to ${theme === 'dark' ? 'daylight light' : 'blueprint dark'} theme`}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" style={{ color: 'var(--accent-amber)' }} /> : <Moon className="w-4 h-4" style={{ color: 'var(--info)' }} />}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Daylight' : 'Blueprint'}</span>
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b p-3 space-y-1" style={{ backgroundColor: 'var(--panel)', borderColor: 'var(--line)' }}>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                void startGuidedFlow();
              }}
              className="tap-target w-full rounded-lg font-semibold text-[15px] flex items-center justify-center gap-2 px-3 py-2.5 mb-2"
              style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
            >
              <PlayCircle className="w-4 h-4" />
              <span>Start Guided Flow</span>
            </button>
            {NAV_ITEMS.map(item => {
              const Icon = item.icon;
              const stepCompleted = item.flowStep ? activeCase?.completedSteps.includes(item.flowStep) : false;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileMenuOpen(false)}
                  className="tap-target flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-[16px] font-medium"
                  style={({ isActive }) =>
                    isActive
                      ? { backgroundColor: 'var(--panel-elevated)', color: 'var(--accent-teal)' }
                      : { color: 'var(--text)' }
                  }
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </span>
                  {stepCompleted && <Check className="w-4 h-4" style={{ color: 'var(--accent-teal)' }} />}
                </NavLink>
              );
            })}
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="tap-target w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[16px] font-medium"
                style={{ color: 'var(--danger)' }}
              >
                <LogOut className="w-5 h-5" />
                <span>Sign out ({user.name})</span>
              </button>
            )}
          </div>
        )}

        {/* Voice Caption Live Region */}
        {lastVoiceCaption && (
          <div
            role="status"
            aria-live="polite"
            className="mx-4 mt-3 px-4 py-2.5 rounded-lg border flex items-center justify-between gap-3 text-[15px]"
            style={{ backgroundColor: 'var(--panel)', borderColor: 'var(--accent-teal)', color: 'var(--text)' }}
          >
            <span>
              <strong className="font-mono text-xs uppercase mr-2" style={{ color: 'var(--accent-teal)' }}>
                Voice Caption:
              </strong>
              {lastVoiceCaption.slice(0, 260)}
            </span>
            <button
              type="button"
              onClick={() => setLastVoiceCaption('')}
              className="text-sm font-mono px-2 py-1 rounded border"
              style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 md:p-6 max-w-[1440px] w-full mx-auto">
          <MotionConfig reducedMotion="user">
            <FlowStepper onOpenHistory={() => setShowHistory(true)} />
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
            >
              <Outlet />
            </motion.div>
          </MotionConfig>
        </main>
      </div>
      <FloatingFlowMic />
      {showHistory && <CaseHistoryModal onClose={() => setShowHistory(false)} />}
    </div>
  );
};
