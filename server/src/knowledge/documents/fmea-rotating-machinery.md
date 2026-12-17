---
id: fmea-rotating-machinery
title: FMEA Failure-Mode Library — Rotating Machinery (Pumps, Motors, CNC, Gearboxes, Conveyors)
type: fmea
equipmentType: all
model: Fleet-Wide
version: "2026.1"
tags: [fmea, failure-mode, severity, detection, bearing, alignment, cavitation]
---

## FMEA Scoring Key (Sample Data)
Severity (S: 1–10), Occurrence (O: 1–10), Detection Method, and Preventive Mitigation. Verify all actions with qualified reliability personnel.

## Rotating Equipment Failure Modes
| Asset Class | Failure Mode | Potential Effect | Severity (S) | Detection Method | Recommended Mitigation |
|---|---|---|---|---|---|
| Pump (P-101) | Mechanical seal face dry-run / thermal fracture (FM-MS-300) | Process leak, bearing contamination, unplanned stop | 8 | Seal flush ΔP drop, visual weeping > 2 drops/min, high casing temp | Never dead-head > 15s; bleed air before start; maintain flush +1.2 bar above suction. |
| Pump (P-101) | Bearing raceway spalling (FM-BRG-6308) | Shaft seizure, impeller rub, motor trip | 9 | RMS vibration > 4.5 mm/s, BPFO/BPFI peaks, housing temp > 75°C | Laser align <= 0.05 mm; inspect oil bath monthly; replace bearings at 4.5–7.1 mm/s watch. |
| Motor (M-104) | VFD shaft current bearing fluting (VD-BRG-6312) | High acoustic whine, rapid bearing failure | 8 | 2–5 kHz vibration spike, DE bearing temp > 80°C | Install insulated bearings (VD-BRG-6312) and check shaft grounding brush. |
| CNC (VMC-850) | Drawbar Belleville spring fatigue (AX-DRB-BT40) | Tool chatter, poor finish, taper fretting | 8 | Pull force < 9.0 kN, spindle vibration > 4.5 mm/s | Measure clamping force monthly; replace spring stack AX-DRB-BT40. |
| Gearbox (GB-07) | Water ingress / oil breakdown | Tooth pitting, bearing corrosion, thermal trip | 9 | Milky sight glass, sump > 80°C, Fe > 100 ppm | Replace pink desiccant breather TM-BRTH-DES quarterly; change EP 320 oil annually. |
| Conveyor (CV-01) | Seized carry idler roller (BL-IDR-108) | Belt edge wear, belt tracking trip, fire friction | 7 | Squealing noise, IR hot spot > 65°C on roller shell, drift > ±15 mm | Daily acoustic/IR walkdown; replace seized rollers under LOTO. |
