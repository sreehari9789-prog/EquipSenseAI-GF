---
id: fmea-thermal-fluid-systems
title: FMEA Failure-Mode Library — Fluid & Thermal Systems (Hydraulic Presses, Compressors, Boilers)
type: fmea
equipmentType: all
model: Fleet-Wide
version: "2026.1"
tags: [fmea, hydraulic-press, compressor, boiler, relief-valve, thermal]
---

## Fluid & Thermal System Failure Modes (Sample Data)
All risk scores and thresholds below are **Sample Data** for reliability triage.

| Asset Class | Failure Mode | Potential Effect | Severity (S) | Detection Method | Recommended Mitigation |
|---|---|---|---|---|---|
| Hydraulic Press (H-40) | Clogged return filter + cooler fouling (FH-FLT-RET) | Oil > 85°C, viscosity breakdown, pump cavitation | 9 | Filter ΔP > 2.5 bar, reservoir temp Z-score > 2.5, dark oil | Replace FH-FLT-RET promptly; clean cooler fins weekly; verify ISO 4406 18/16/13. |
| Hydraulic Press (H-40) | Proportional relief valve stuck open (FH-RLF-210) | Pressure droop, erratic ram force, severe heating | 8 | Pressure ripple > ±12 bar, hot relief return pipe | Bleed accumulator under LOTO; test/replace FH-RLF-210 and check oil contamination. |
| Screw Compressor (C-202) | Thermostatic bypass valve stuck open (AS-THM-71C) | Airend > 100°C thermal trip, oil varnishing | 9 | Cooler inlet/outlet ΔT < 5°C while discharge > 95°C | Replace AS-THM-71C valve element; flush synthetic oil AS-OIL-SYN46. |
| Screw Compressor (C-201) | Saturated air-oil separator (AS-SEP-90) | High oil carryover, high motor amps, fire risk | 8 | Separator ΔP > 0.8 bar | Depressurize to 0.0 bar under LOTO; replace AS-SEP-90 and clean scavenge line. |
| Steam Boiler (ST-12) | Low water level + LWCO failure | Tube overheating, catastrophic vessel damage | 10 | Sight glass blowdown check, LWCO weekly trip test | Blow down TS-GLS-320 every shift; test LWCO weekly; never feed cold water to dry hot boiler. |
