---
id: manual-conveyor
title: BeltLine HD-600 / HD-450 Industrial Conveyor System Manual
type: manual
equipmentType: conveyor
model: BeltLine HD-600
version: "2.1"
tags: [conveyor, belt-tracking, idler, roller, pillow-block, pull-cord]
---

## Safety Warnings and Pinch-Point Hazards
WARNING: Conveyors contain severe nip and pinch hazards at head, tail, and snub pulleys. Never attempt to track a belt, clean return rollers, or adjust take-up screws by hand while the belt is moving. Always pull the emergency stop cord, apply LOTO to the drive motor disconnect, and verify zero motion before removing side skirts or nip guards.

> Note: Specifications and limits below are **Sample Data**.

## Operating Limits and Specifications (Sample Data)
- Belt speed: 0.45 to 1.20 m/s; head pulley speed 90–130 RPM.
- Pillow block bearing temperature: Normal < 55°C; Warning > 68°C; Critical > 80°C.
- Gearbox/pulley vibration: Healthy < 2.8 mm/s; Warning > 4.5 mm/s; Critical > 7.0 mm/s.
- Maximum belt lateral drift: +/- 15 mm from center before misalignment limit sensor (BL-TRK-SNS) trips.

## Belt Tracking and Idler Diagnostics
1. If the belt drifts consistently to one side at a single point, inspect the carry/return idlers (part BL-IDR-108) immediately upstream of the drift for seized bearings or material buildup.
2. If the entire belt tracks to one side, check frame levelness and adjust tail-pulley take-up screw in 1/4-turn increments while belt is stopped/locked out, then test-run with guards installed.
3. Inspect belt splice seams (BL-BLT-600) weekly for edge fraying or lifted fasteners.
4. Test emergency pull-cord safety switches (BL-SW-PULL) along the full walkway length monthly.

## Alarm Codes and Maintenance Checks (Sample Data)
| Code | Alarm | Cause | Action |
|---|---|---|---|
| CNV-AL-501 | Belt Misalignment Trip | Seized idler roller or uneven loading | Inspect BL-IDR-108 rollers, clean material buildup, verify BL-TRK-SNS sensor. |
| CNV-AL-502 | Head Pulley Bearing Hot (>68°C) | Dry pillow block grease or over-tensioned belt | Check belt sag, grease UCP208 bearing (BL-PB-UCP208), inspect shaft key. |
| CNV-AL-503 | E-Stop Pull Cord Open | Cord snagged or switch spring fatigued | Walk line to clear obstruction, reset BL-SW-PULL flag after area clear. |

## Torque and Tension Values (Sample Data)
- UCP208 pillow block mounting bolts (M16): 135 Nm.
- Belt splice mechanical fastener plate screws: 18 Nm.
- Belt deflection under 100 N load between idlers: 12 to 18 mm.
