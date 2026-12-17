---
id: playbook-pump-motor
title: Troubleshooting Playbook — Centrifugal Pumps & Electric Motors
type: playbook
equipmentType: pump
model: FlowMax & VoltDrive
version: "2.1"
tags: [playbook, pump, motor, cavitation, seal-leak, bearing-failure]
---

## Safety First
WARNING: Always lock out (LOTO) and depressurize pump casings before opening seals, couplings, or motor terminal covers. All values are **Sample Data**.

## Symptom 1: Pump P-101 High Vibration (> 4.5 mm/s) & Bearing Heat
- **Probable Causes:** Shaft misalignment, worn deep-groove bearings (FM-BRG-6308), impeller debris unbalance, cavitation from clogged suction strainer.
- **Diagnostic Checks:**
  1. Compare suction pressure vs design (> 0.8 bar abs) and listen for crackling gravel sound (cavitation).
  2. Measure vibration phase/frequency: 2x axial = misalignment; 1x radial = unbalance; high-frequency noise = cavitation or bearing spall.
  3. After LOTO, rotate shaft by hand to feel roughness and check coupling spider (FM-CPL-140) wear.
- **Corrective Action:** Clean suction strainer; laser-align shaft to <= 0.05 mm; replace FM-BRG-6308 bearings and FM-MS-300 mechanical seal if weeping.

## Symptom 2: Motor Overheating (> 105°C Winding RTD) or Tripping
- **Probable Causes:** Blocked fan cowl, failed cooling fan (VD-FAN-45), phase voltage imbalance (> 2%), mechanical overload from driven equipment.
- **Diagnostic Checks:** Check airflow at fan shroud; measure 3-phase currents with clamp meter; perform 500V megohmmeter test after LOTO.
- **Corrective Action:** Clear cooling fins; replace damaged fan; balance supply legs or tighten terminal lugs (VD-TBX-45); decouple motor to isolate mechanical vs electrical load.
