---
id: playbook-vibration-thermal
title: Cross-Fleet Playbook — Rapid Vibration & Thermal Anomaly Triage
type: playbook
equipmentType: all
model: Fleet-Wide
version: "2026.1"
tags: [playbook, vibration, thermal, anomaly, ewma, z-score, triage]
---

## When EquipSense AI Triggers an Anomaly Alert
EquipSense AI monitors rolling Z-score and EWMA trends across vibration (mm/s), temperature (°C), pressure (bar), and motor current (A). All thresholds are **Sample Data**.

## Rapid Triage Decision Tree
1. **Vibration Spike + Normal Temperature:**
   - Sudden step jump: loose foundation bolt, chipped CNC tool, coupling elastomer tear (FM-CPL-140), or trapped pump debris.
   - Gradual exponential climb: early rolling-element bearing spalling (BPFO/BPFI harmonics) or shaft misalignment.
2. **Temperature Climb + Normal Vibration:**
   - Cooling/lubrication failure: fouled oil cooler fins, stuck compressor thermostatic valve (AS-THM-71C), blocked motor fan cowl, or hydraulic relief bypass.
3. **Both Vibration & Temperature Rising Together (Critical):**
   - Severe bearing seizure risk, pump cavitation/dry running, or gear mesh failure. Initiate controlled production stop immediately and engage LOTO Safety Gate before inspection.
