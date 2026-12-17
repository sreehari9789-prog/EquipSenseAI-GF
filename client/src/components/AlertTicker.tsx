import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, Clock, AlertTriangle } from 'lucide-react';
import { AlertItem, api } from '../lib/api.js';

interface AlertTickerProps {
  alerts: AlertItem[];
  onUpdated: () => void;
}

export const AlertTicker: React.FC<AlertTickerProps> = ({ alerts, onUpdated }) => {
  const active = alerts.filter(a => a.status === 'active');

  if (active.length === 0) {
    return (
      <div className="bp-card px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-[15px]" style={{ color: 'var(--accent-teal)' }}>
          <Bell className="w-5 h-5" />
          <span>All anomaly alerts acknowledged — live Z-score & EWMA monitoring active.</span>
        </div>
      </div>
    );
  }

  const ack = async (id: string) => {
    await api.ackAlert(id);
    onUpdated();
  };

  const snooze = async (id: string) => {
    await api.snoozeAlert(id, 60);
    onUpdated();
  };

  return (
    <div className="bp-card p-3.5 space-y-2.5" aria-label="Active anomaly alerts">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-display font-semibold text-base" style={{ color: 'var(--accent-amber)' }}>
          <AlertTriangle className="w-5 h-5" />
          <span>Live Anomaly Ticker ({active.length} active)</span>
        </div>
        <span className="font-mono text-xs uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
          Rolling Z-Score + EWMA
        </span>
      </div>

      <div className="grid gap-2.5 md:grid-cols-2">
        {active.slice(0, 4).map(alert => (
          <div
            key={alert.id}
            className="rounded-lg border p-3 flex flex-col justify-between gap-2.5"
            style={{
              backgroundColor: 'var(--panel-elevated)',
              borderColor: alert.severity === 'critical' ? 'var(--danger)' : 'var(--accent-amber)',
            }}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <Link
                  to={`/asset/${encodeURIComponent(alert.equipment_id)}`}
                  className="font-semibold text-[15px] underline-offset-2 hover:underline"
                  style={{ color: alert.severity === 'critical' ? 'var(--danger)' : 'var(--accent-amber)' }}
                >
                  {alert.equipment_name || alert.equipment_id}
                </Link>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-black/20" style={{ color: 'var(--muted)' }}>
                  Z={alert.z_score}
                </span>
              </div>
              <p className="text-[15px] font-medium mt-1" style={{ color: 'var(--text)' }}>
                {alert.title}
              </p>
              <p className="text-sm mt-0.5" style={{ color: 'var(--muted)' }}>
                {alert.message}
              </p>
              {alert.recommended_doc_id && (
                <Link
                  to={`/knowledge?doc=${encodeURIComponent(alert.recommended_doc_id)}`}
                  className="inline-block text-sm mt-1 hover:underline"
                  style={{ color: 'var(--accent-teal)' }}
                >
                  Manual: {alert.recommended_section || alert.recommended_doc_id} →
                </Link>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void ack(alert.id)}
                className="tap-target px-3 py-1.5 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5 hover:opacity-90"
                style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
              >
                <Check className="w-4 h-4" /> Acknowledge
              </button>
              <button
                type="button"
                onClick={() => void snooze(alert.id)}
                className="tap-target px-3 py-1.5 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5 hover:opacity-90"
                style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
              >
                <Clock className="w-4 h-4" /> Snooze 1h
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
