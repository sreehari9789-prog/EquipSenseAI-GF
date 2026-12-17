---
id: manual-motor
title: Induction Motor VoltDrive IE3 Series Operation & Maintenance Manual
type: manual
equipmentType: motor
model: VoltDrive IE3-45KW
version: "3.1"
tags: [motor, induction, bearing, insulation, vibration, electrical]
---

## Safety Warnings and Electrical Isolation
WARNING: VoltDrive IE3 motors operate on 415V 3-phase power with VFD capacitor banks that retain lethal voltage after power-off. Always apply LOTO at the Motor Control Center (MCC) feeder, wait at least 10 minutes for VFD DC-bus discharge, and verify zero voltage phase-to-phase and phase-to-ground with a CAT III/IV meter before opening the terminal box.

> Note: All ratings, clearances, and test limits below are **Sample Data**.

## Technical Specifications (Sample Data)
- Frame IEC 225M, 45 kW / 30 kW, 4-pole 1,475 RPM at 50 Hz, Class F insulation (155°C max).
- Nominal full-load current: 78 A (45 kW) / 52 A (30 kW); phase current imbalance must stay < 2%.
- Stator winding PT100 RTD temperature: Normal 55–85°C; Warning 105°C; Trip 125°C.
- DE/NDE bearing temperature limit: Normal < 70°C; Warning 80°C; Critical > 90°C.
- Vibration threshold: Healthy < 2.3 mm/s; Warning > 4.5 mm/s; Critical > 7.1 mm/s RMS.

## Start-Up and Shutdown Procedures
1. Measure stator winding insulation resistance with a 500V DC megohmmeter (minimum acceptable 100 MOhm corrected to 40°C; below 10 MOhm requires bake-out).
2. Confirm cooling fan cowl is unobstructed and bi-directional impeller (part VD-FAN-45) rotates freely by hand when locked out.
3. Monitor starting current spike (< 6.5x FLA for DOL, < 1.5x FLA for VFD) and check rotation direction.
4. During shutdown, allow VFD ramp-down to 0 Hz before opening isolator switches to prevent arcing.

## Alarm Codes and Troubleshooting Matrix
| Alarm | Condition (Sample Data) | Likely Cause | Corrective Action |
|---|---|---|---|
| MTR-AL-201 | Stator RTD > 105°C | Blocked cooling fins, failed fan, phase imbalance, overload | Clear fan guard debris, verify 3-phase voltage symmetry, check driven load torque. |
| MTR-AL-202 | DE Bearing Temp > 80°C or Vibration > 4.5 mm/s | Over-greasing, under-greasing, shaft current fluting, misalignment | Inspect coupling alignment, check VFD shaft grounding brush, replace bearings (VD-BRG-6312). |
| MTR-AL-203 | Ground Fault / Low Megger | Moisture ingress in terminal box or degraded slot liner | Lock out, dry windings, inspect terminal block (VD-TBX-45) and gasket seals. |

## Bearing Lubrication and Shaft Alignment (Sample Data)
- Use polyurea EP2 electric motor grease (part VD-GRS-EP2) only; never mix lithium and polyurea thickeners.
- Relubrication quantity: 24 g per bearing every 2,000 running hours with relief plug open.
- Over-greasing churns inside the cavity and raises bearing temperature by 10–15°C.
- Torque specs (Sample Data): Foundation anchor bolts (M16) 160 Nm; terminal lug nuts (M10) 32 Nm; bearing cap screws 28 Nm.
