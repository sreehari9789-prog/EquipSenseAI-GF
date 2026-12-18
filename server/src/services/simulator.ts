import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import { repo } from '../db/repository.js';
import { Equipment, EquipmentStatus, TelemetryReading } from '../types.js';
import { evaluateTelemetryAnomaly } from './anomaly.js';

export type FaultInjectionType = 'bearing_failure' | 'hydraulic_overheat' | 'cavitation' | 'compressor_overtemp';

interface ActiveFault {
  equipmentId: string;
  faultType: FaultInjectionType;
  step: number;
}

class TelemetrySimulator extends EventEmitter {
  private timer: NodeJS.Timeout | null = null;
  private activeFaults = new Map<string, ActiveFault>();
  private baselines = new Map<string, Pick<Equipment, 'vibration_mm_s' | 'temperature_c' | 'pressure_bar' | 'rpm' | 'current_a' | 'health_score' | 'status'>>();

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.tick();
    }, 2500);
    // Keep process exit clean in tests/scripts
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async injectFault(equipmentId: string, faultType: FaultInjectionType = 'bearing_failure'): Promise<{
    equipment: Equipment;
    reading: TelemetryReading;
    alertCreated?: unknown;
  }> {
    const eq = await repo.findEquipment(equipmentId);
    if (!eq) throw Object.assign(new Error('Equipment was not found'), { status: 404 });

    if (!this.baselines.has(equipmentId)) {
      this.baselines.set(equipmentId, {
        vibration_mm_s: eq.vibration_mm_s,
        temperature_c: eq.temperature_c,
        pressure_bar: eq.pressure_bar,
        rpm: eq.rpm,
        current_a: eq.current_a,
        health_score: eq.health_score,
        status: eq.status,
      });
    }

    this.activeFaults.set(equipmentId, { equipmentId, faultType, step: 1 });
    // Apply immediate step-1 degradation (healthy -> warning -> critical over ticks, or immediate warning spike)
    return this.stepEquipment(eq, true);
  }

  async resetEquipment(equipmentId: string): Promise<Equipment> {
    this.activeFaults.delete(equipmentId);
    const eq = await repo.findEquipment(equipmentId);
    if (!eq) throw Object.assign(new Error('Equipment was not found'), { status: 404 });

    const baseline = this.baselines.get(equipmentId);
    const restored = baseline || {
      vibration_mm_s: 2.1,
      temperature_c: eq.type === 'boiler' ? 184 : 58,
      pressure_bar: eq.pressure_bar,
      rpm: eq.rpm,
      current_a: eq.current_a,
      health_score: 92,
      status: 'healthy' as EquipmentStatus,
    };

    await repo.updateEquipmentLiveMetrics(equipmentId, restored);
    const updatedEq = (await repo.findEquipment(equipmentId))!;
    const reading: TelemetryReading = {
      id: `TEL-${updatedEq.id}-${randomUUID().slice(0, 8)}`,
      equipment_id: updatedEq.id,
      vibration_mm_s: updatedEq.vibration_mm_s,
      temperature_c: updatedEq.temperature_c,
      pressure_bar: updatedEq.pressure_bar,
      rpm: updatedEq.rpm,
      current_a: updatedEq.current_a,
      health_score: updatedEq.health_score,
      is_anomaly: false,
      anomaly_score: 0,
      recorded_at: new Date().toISOString(),
    };
    await repo.appendTelemetry(reading);
    this.emit('telemetry', {
      equipment: updatedEq,
      reading,
      anomaly: { isAnomaly: false, anomalyScore: 0 },
      alert: null,
      reset: true,
    });
    return updatedEq;
  }

  private async stepEquipment(eq: Equipment, forceEmit = false): Promise<{
    equipment: Equipment;
    reading: TelemetryReading;
    alertCreated?: unknown;
  }> {
    const fault = this.activeFaults.get(eq.id);
    const jitter = () => (Math.random() - 0.5);

    let vib = eq.vibration_mm_s;
    let temp = eq.temperature_c;
    let pressure = eq.pressure_bar;
    let rpm = eq.rpm;
    let current = eq.current_a;
    let health = eq.health_score;
    let status: EquipmentStatus = eq.status;

    if (fault) {
      fault.step += 1;
      const isWarmup = fault.step <= 3;
      if (fault.faultType === 'hydraulic_overheat') {
        temp = Number(Math.min(98, Math.max(temp + (isWarmup ? 4.8 : 2.6), 78)).toFixed(2));
        vib = Number(Math.min(12.4, vib + 0.85).toFixed(2));
        pressure = Number(Math.max(120, pressure - 7.5 + jitter() * 14).toFixed(2));
      } else if (fault.faultType === 'compressor_overtemp') {
        temp = Number(Math.min(106, Math.max(temp + 5.2, 96)).toFixed(2));
        vib = Number(Math.min(9.5, vib + 0.65).toFixed(2));
        current = Number((current + 2.4).toFixed(2));
      } else if (fault.faultType === 'cavitation') {
        vib = Number(Math.min(10.8, Math.max(vib + 1.25, 5.2)).toFixed(2));
        pressure = Number(Math.max(2.1, pressure - 0.85 + jitter() * 1.1).toFixed(2));
        temp = Number(Math.min(88, temp + 2.1).toFixed(2));
      } else {
        // bearing_failure default: step 1-2 crosses warning, step 3+ reaches critical
        vib = Number(Math.min(11.8, Math.max(vib + (isWarmup ? 1.55 : 0.9), 5.1)).toFixed(2));
        temp = Number(Math.min(93, Math.max(temp + (isWarmup ? 3.4 : 2.1), 76)).toFixed(2));
        current = Number((current + 1.3).toFixed(2));
      }

      health = Math.max(18, Math.min(health - (isWarmup ? 9 : 6), isWarmup ? 62 : 34));
      status =
        vib >= (eq.type === 'hydraulic_press' ? 8.5 : 7.1) || temp >= (eq.type === 'compressor' ? 100 : 85) || health <= 45
          ? 'critical'
          : 'warning';
    } else {
      // Gentle realistic micro-drift around current state
      vib = Number(Math.max(0.6, eq.vibration_mm_s + jitter() * 0.18).toFixed(2));
      temp = Number(Math.max(25, eq.temperature_c + jitter() * 0.45).toFixed(2));
      pressure = eq.pressure_bar > 0 ? Number(Math.max(0.5, eq.pressure_bar + jitter() * 0.25).toFixed(2)) : 0;
      rpm = eq.rpm > 0 ? Number(Math.max(10, eq.rpm + jitter() * (eq.rpm > 1000 ? 8 : 2)).toFixed(1)) : 0;
      current = Number(Math.max(1, eq.current_a + jitter() * 0.6).toFixed(2));
    }

    const anomaly = await evaluateTelemetryAnomaly(eq, {
      vibration_mm_s: vib,
      temperature_c: temp,
      pressure_bar: pressure,
      current_a: current,
    });

    const reading: TelemetryReading = {
      id: `TEL-${eq.id}-${randomUUID().slice(0, 8)}`,
      equipment_id: eq.id,
      vibration_mm_s: vib,
      temperature_c: temp,
      pressure_bar: pressure,
      rpm,
      current_a: current,
      health_score: health,
      is_anomaly: anomaly.isAnomaly,
      anomaly_score: anomaly.anomalyScore,
      recorded_at: new Date().toISOString(),
    };

    await repo.updateEquipmentLiveMetrics(eq.id, {
      status,
      health_score: health,
      vibration_mm_s: vib,
      temperature_c: temp,
      pressure_bar: pressure,
      rpm,
      current_a: current,
    });
    await repo.appendTelemetry(reading);

    const updatedEq = (await repo.findEquipment(eq.id))!;
    if (forceEmit || this.listenerCount('telemetry') > 0) {
      this.emit('telemetry', {
        equipment: updatedEq,
        reading,
        anomaly,
        alert: anomaly.alertCreated || null,
      });
    }

    return {
      equipment: updatedEq,
      reading,
      alertCreated: anomaly.alertCreated,
    };
  }

  private async tick(): Promise<void> {
    if (this.listenerCount('telemetry') === 0 && this.activeFaults.size === 0) return;
    try {
      const list = await repo.listEquipment();
      // Always tick assets with active injected faults, plus rotate 3 fleet assets per tick
      const toTick = new Set<string>(this.activeFaults.keys());
      for (const eq of list.slice(0, 5)) toTick.add(eq.id);
      for (const id of toTick) {
        const eq = list.find(e => e.id === id);
        if (eq) await this.stepEquipment(eq);
      }
    } catch (err) {
      console.warn('[Simulator] Tick failed:', (err as Error)?.message);
    }
  }
}

export const telemetrySimulator = new TelemetrySimulator();
