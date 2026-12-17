import { useEffect, useRef, useState } from 'react';
import { AlertItem, Equipment } from '../lib/api.js';

export function useTelemetrySSE(equipmentId?: string) {
  const [connected, setConnected] = useState(false);
  const [liveEquipment, setLiveEquipment] = useState<Map<string, Equipment>>(new Map());
  const [latestReading, setLatestReading] = useState<any | null>(null);
  const [liveAlert, setLiveAlert] = useState<AlertItem | null>(null);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const url = equipmentId
      ? `/api/telemetry/stream?equipmentId=${encodeURIComponent(equipmentId)}`
      : '/api/telemetry/stream';

    const es = new EventSource(url);
    esRef.current = es;

    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);

    es.addEventListener('snapshot', (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data);
        if (Array.isArray(data.equipment)) {
          setLiveEquipment(prev => {
            const next = new Map(prev);
            for (const eq of data.equipment) next.set(eq.id, eq);
            return next;
          });
        }
      } catch {
        // ignore parse error
      }
    });

    es.addEventListener('telemetry', (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data);
        if (data.equipment) {
          setLiveEquipment(prev => {
            const next = new Map(prev);
            next.set(data.equipment.id, data.equipment);
            return next;
          });
        }
        if (data.reading) setLatestReading(data.reading);
        if (data.alert) setLiveAlert(data.alert);
      } catch {
        // ignore
      }
    });

    return () => {
      es.close();
      esRef.current = null;
      setConnected(false);
    };
  }, [equipmentId]);

  return { connected, liveEquipment, latestReading, liveAlert };
}
