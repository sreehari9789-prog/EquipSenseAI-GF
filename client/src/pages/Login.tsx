import React, { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Wrench, ClipboardCheck, UserCog } from 'lucide-react';
import { EquipSenseLogo } from '../design/logo.js';
import { MachineIllustration } from '../design/MachineArt/MachineIllustration.js';
import { useAuth } from '../hooks/useAuth.js';

const DEMO_ROLES: {
  role: 'technician' | 'supervisor' | 'admin';
  name: string;
  email: string;
  desc: string;
  icon: React.ElementType;
  accent: string;
}[] = [
  {
    role: 'technician',
    name: 'Arjun Nair',
    email: 'tech@equipsense.local',
    desc: 'Field diagnostics, Copilot, Digital Twins, LOTO checklists & repair execution',
    icon: Wrench,
    accent: 'var(--accent-teal)',
  },
  {
    role: 'supervisor',
    name: 'Priya Menon',
    email: 'supervisor@equipsense.local',
    desc: 'Predictive scheduler approval, shift handover reports & AI Quality metrics',
    icon: ClipboardCheck,
    accent: 'var(--accent-amber)',
  },
  {
    role: 'admin',
    name: 'Vikram Rao',
    email: 'admin@equipsense.local',
    desc: 'Full control + Knowledge Library manual upload & system administration',
    icon: UserCog,
    accent: 'var(--info)',
  },
];

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { loginDemo, loginCredentials } = useAuth();
  const [email, setEmail] = useState('tech@equipsense.local');
  const [password, setPassword] = useState('EquipSense#2026');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleDemo = async (role: 'technician' | 'supervisor' | 'admin') => {
    setBusy(true);
    setError('');
    try {
      await loginDemo(role);
      navigate('/');
    } catch (e: any) {
      setError(e.message || 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await loginCredentials(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen blueprint-bg flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Brand & Machine Preview */}
        <div className="lg:col-span-5 bp-card p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <EquipSenseLogo variant="animated" size={48} />
            <h1 className="font-display text-3xl md:text-4xl font-bold leading-tight">
              Blueprint Control Room
            </h1>
            <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
              Grounded RAG maintenance copilot, live digital twin telemetry, voice troubleshooting, and LOTO-gated repair workflows.
            </p>
          </div>

          <div className="rounded-xl border p-4" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}>
            <div className="h-36">
              <MachineIllustration type="pump" status="healthy" />
            </div>
            <div className="mt-2 flex items-center justify-between font-mono text-xs" style={{ color: 'var(--muted)' }}>
              <span>CENTRIFUGAL PUMP P-101</span>
              <span style={{ color: 'var(--accent-teal)' }}>SAMPLE TELEMETRY</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--muted)' }}>
            <ShieldCheck className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-teal)' }} />
            <span>JWT-protected write APIs · Zero-hallucination manual citations · Sample plant data</span>
          </div>
        </div>

        {/* Right Demo Roles & Credentials */}
        <div className="lg:col-span-7 bp-card p-6 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-bold">Select Role (Demo Mode)</h2>
            <p className="text-[15px] mt-1" style={{ color: 'var(--muted)' }}>
              One-click sign in with seeded demo accounts, or enter credentials below.
            </p>
          </div>

          {error && (
            <div className="rounded-lg border p-3 text-sm" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
              {error}
            </div>
          )}

          <div className="grid gap-3">
            {DEMO_ROLES.map(item => {
              const Icon = item.icon;
              return (
                <button
                  key={item.role}
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDemo(item.role)}
                  className="tap-target w-full text-left rounded-xl border p-4 flex items-center justify-between gap-4 transition hover:translate-y-[-1px]"
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)' }}
                >
                  <div className="flex items-start gap-3.5">
                    <div className="p-2.5 rounded-lg border" style={{ borderColor: item.accent, color: item.accent }}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-display font-semibold text-lg flex items-center gap-2">
                        <span>{item.name}</span>
                        <span className="font-mono text-xs uppercase px-2 py-0.5 rounded border" style={{ borderColor: item.accent, color: item.accent }}>
                          {item.role}
                        </span>
                      </div>
                      <div className="text-sm mt-0.5" style={{ color: 'var(--muted)' }}>
                        {item.desc}
                      </div>
                      <div className="font-mono text-xs mt-1" style={{ color: 'var(--info)' }}>
                        {item.email}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-semibold shrink-0" style={{ color: 'var(--accent-amber)' }}>
                    Enter →
                  </span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="pt-4 border-t space-y-3" style={{ borderColor: 'var(--line)' }}>
            <div className="font-mono text-xs uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              Or Sign In With Email & Password
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-sm font-medium block mb-1">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  className="tap-target w-full rounded-lg border px-3.5 py-2 text-[16px]"
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium block mb-1">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  className="tap-target w-full rounded-lg border px-3.5 py-2 text-[16px]"
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="tap-target px-5 py-2.5 rounded-lg font-semibold text-[16px]"
              style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
            >
              {busy ? 'Signing in…' : 'Sign In with Credentials'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
