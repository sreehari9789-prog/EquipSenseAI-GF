---
id: playbook-compressor-boiler
title: Troubleshooting Playbook — Rotary Screw Compressors & Steam Boilers
type: playbook
equipmentType: compressor
model: AeroScrew & ThermoSteam
version: "2.0"
tags: [playbook, compressor, boiler, overtemperature, relief-valve, separator]
---

## Safety First
WARNING: Depressurize compressor separator tanks to 0.0 bar and verify boiler steam double-block-and-bleed isolation before opening any pressure boundary. Values are **Sample Data**.

## Symptom 1: Compressor Discharge Temp > 95°C (C-201 / C-202)
- **Probable Causes:** Stuck thermostatic oil bypass valve (AS-THM-71C), fouled oil cooler fins, low synthetic oil level (AS-OIL-SYN46), plugged spin-on oil filter (AS-OF-90).
- **Diagnostic Checks:**
  1. Verify oil level in sight glass while running loaded.
  2. Check temperature drop across oil cooler: small ΔT (< 5°C) with hot airend means oil is bypassing the cooler via AS-THM-71C.
  3. Inspect cooler core for dust/oil buildup and verify cooling fan rotation.
- **Corrective Action:** Clean cooler fins; replace AS-THM-71C thermostatic valve and AS-OF-90 filter under LOTO; top up ISO VG 46 synthetic oil.

## Symptom 2: Compressor High Separator ΔP (> 0.8 bar) & Oil Carryover
- **Probable Causes:** Saturated air-oil separator element (AS-SEP-90), plugged scavenge return line orifice, overfilled oil sump.
- **Corrective Action:** Lock out, wait 5 minutes for 0.0 bar pressure, replace AS-SEP-90 element, blow clear scavenge line, verify sump level.

## Symptom 3: Boiler Flame Failure or Pressure Hunting
- **Probable Causes:** Dirty UV flame scanner lens (TS-FLM-UV), clogged fuel strainer, drifting modulating pressure controller.
- **Corrective Action:** Lock out fuel train, clean UV scanner quartz window, verify pilot gas pressure and sight glass water level (TS-GLS-320).
