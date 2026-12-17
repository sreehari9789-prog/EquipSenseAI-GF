---
id: manual-gearbox
title: TorqueMaster HG-220 / HG-310 Helical Gearbox Maintenance Manual
type: manual
equipmentType: gearbox
model: TorqueMaster HG-220
version: "2.0"
tags: [gearbox, helical, gear-oil, bearing, vibration, backlash]
---

## Safety Warnings and Stored Torque
WARNING: Driven conveyors, crushers, and mills can back-drive a gearbox even after the motor is shut off. Apply LOTO to the primary motor breaker AND engage mechanical backstop/sprag lock or block the driven load before removing inspection covers or drain plugs. Hot gear oil (> 70°C) can cause severe burns.

> Note: All gear ratios, oil volumes, and tolerances are **Sample Data**.

## Operating Limits (Sample Data)
- Input speed: 1,480 RPM; output speed: 310 to 380 RPM; splash/forced lubrication.
- Gear oil sump temperature: Normal 50–72°C; Warning > 80°C; Critical > 92°C.
- Housing vibration at pinion bearing: Healthy < 2.8 mm/s; Warning > 4.5 mm/s; Critical > 7.1 mm/s.
- Oil grade: Synthetic EP Gear Oil ISO VG 320 (part TM-OIL-CLP320), fill to center of sight gauge (TM-SG-12).

## Gear Mesh, Bearing, and Thermal Diagnostics
1. Check oil level and color through the sight gauge at idle/stopped state; milky oil indicates water ingress through a saturated desiccant breather (part TM-BRTH-DES).
2. Inspect magnetic drain plug (TM-SG-12) at every oil change: fine gray fuzz is normal run-in; shiny steel flakes or chunks indicate tooth pitting or tapered roller bearing spalling (TM-BRG-32216).
3. High sump temperature (> 80°C) with normal oil level is commonly caused by over-filling (churning losses), blocked cooling fins, or failing pinion bearings.
4. Inspect output double-lip Viton shaft seal (TM-SL-95x120) for oil weeping; replace promptly before dust abrades the shaft journal.

## Alarm Codes (Sample Data)
| Code | Condition | Likely Cause | Action |
|---|---|---|---|
| GBX-AL-801 | Sump Temp > 80°C | Overfill, worn bearing, fouled housing | Check sight gauge level, inspect TM-BRG-32216, sample oil for iron wear particles. |
| GBX-AL-802 | Pinion Vibration > 4.5 mm/s | Gear mesh wear (GMF sidebands), misalignment, bearing spall | Check coupling alignment, inspect gear teeth through inspection hatch after LOTO. |
| GBX-AL-803 | Breather Saturated | High humidity / thermal cycling | Replace desiccant breather TM-BRTH-DES (pink color indicates exhausted). |

## Torque and Backlash Tolerances (Sample Data)
- Split housing case bolts (M14 Class 10.9): 150 Nm.
- Inspection hatch cover bolts (M8): 22 Nm.
- Allowable gear tooth circumferential backlash: 0.18 to 0.32 mm.
