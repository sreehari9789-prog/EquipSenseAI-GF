---
id: playbook-cnc-press
title: Troubleshooting Playbook — CNC Machining Centers & Hydraulic Presses
type: playbook
equipmentType: hydraulic_press
model: AxisPro & ForceHydro
version: "2.4"
tags: [playbook, hydraulic-press, cnc, spindle, overheating, pressure-loss]
---

## Safety First
DANGER: Lower hydraulic press ram onto mechanical safety blocks and bleed accumulators to 0 bar before hydraulic disassembly. NEVER inspect hydraulic leaks with bare hands. Lock out CNC servo/spindle drives before touching the BT40 drawbar. All values are **Sample Data**.

## Symptom 1: Hydraulic Press H-40 Overheating (> 85°C) & Unstable Pressure
- **Probable Causes:** Clogged 10-micron return filter (FH-FLT-RET) in bypass, stuck proportional relief valve (FH-RLF-210), fouled cooler fan/fins, internal cylinder seal bypass (FH-SLK-400), or worn axial piston pump (FH-PMP-VANE).
- **Diagnostic Checks:**
  1. Check return filter ΔP gauge (trip > 2.5 bar) and reservoir oil level (FH-OIL-AW46).
  2. Use IR thermometer across relief valve and cylinder barrel: hot relief return pipe indicates stuck-open FH-RLF-210; hot cylinder wall during hold indicates bypassing piston seals FH-SLK-400.
  3. Check pump vibration (> 8.5 mm/s) and case drain temperature.
- **Corrective Action:** Apply LOTO + zero-energy bleed; replace FH-FLT-RET filter, clean cooler fins, test/replace FH-RLF-210 valve or rebuild FH-SLK-400 / FH-PMP-VANE; flush oxidized oil.

## Symptom 2: CNC Spindle Vibration (> 4.5 mm/s) & Poor Surface Finish
- **Probable Causes:** Chipped carbide cutter, contaminated BT40 taper, fatigued drawbar Belleville springs (AX-DRB-BT40), failing spindle bearing (AX-SPB-7014).
- **Diagnostic Checks:** Test spindle empty at 3,000 RPM; inspect taper for fretting; check drawbar clamping force (target 10.5–12.5 kN); verify air-oil mist unit (AX-LUB-850).
- **Corrective Action:** Clean taper, replace worn pull stud or AX-DRB-BT40 spring stack, or schedule qualified bearing cartridge rebuild (AX-SPB-7014).
