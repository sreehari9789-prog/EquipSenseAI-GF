---
id: manual-pump
title: Centrifugal Pump FlowMax CP-300 Operator & Maintenance Manual
type: manual
equipmentType: pump
model: FlowMax CP-300
version: "2.4"
tags: [pump, centrifugal, cavitation, mechanical-seal, vibration, loto]
---

## Safety Warnings and Isolation
WARNING: Before removing coupling guards, opening casing drains, or servicing the mechanical seal on FlowMax CP-300 / P-101 centrifugal pumps, execute full Lockout/Tagout (LOTO) on the drive motor breaker, close suction and discharge isolation valves, and vent casing pressure to 0 bar. Never run the pump dry; mechanical seal faces will overheat and shatter within 30 seconds.

> Note: All technical limits, torque specs, and part numbers in this manual are **Sample Data** for demonstration.

## Technical Specifications (Sample Data)
- Rated flow / head (Sample Data): 180 m³/h at 48 m head, nominal speed 1,480 RPM.
- Normal bearing housing temperature: 45°C to 68°C; warning at 75°C; critical trip at 85°C.
- ISO 10816-3 vibration limits: Healthy < 2.8 mm/s RMS; Watch/Warning 4.5 mm/s; Critical shutdown > 7.1 mm/s.
- Discharge operating pressure: 7.5 to 9.0 bar; suction NPSHa minimum 3.8 m.
- Shaft coupling alignment tolerance: radial <= 0.05 mm, angular <= 0.04 mm/100 mm.

## Start-Up and Shutdown Procedures
### Controlled Start-Up
1. Verify suction isolation valve is 100% open and discharge valve is cracked to 25% open.
2. Open casing air-bleed petcock until a steady stream of liquid appears with zero air bubbles, then close petcock.
3. Confirm mechanical seal flush line pressure is 1.2 bar above suction pressure.
4. Jog motor briefly to verify clockwise rotation viewed from drive end, then start and slowly open discharge valve to operating setpoint.

### Controlled Shutdown
1. Slowly throttle discharge valve down to minimum flow stop (do not dead-head longer than 15 seconds).
2. Stop the motor via local control station and wait until shaft reaches 0 RPM before closing suction valve.

## Alarm Codes and Operating Limits
| Code | Description | Trigger Threshold (Sample Data) | Immediate Action |
|---|---|---|---|
| PMP-AL-101 | High Inboard Bearing Vibration | > 4.5 mm/s RMS warning; > 7.1 mm/s trip | Check coupling alignment, impeller unbalance, and bearing raceway. |
| PMP-AL-102 | Bearing Housing Over-Temperature | > 75°C warning; > 85°C critical | Verify oil bath level, cooling water jacket flow, and bearing preload. |
| PMP-AL-103 | Low Suction Pressure / Cavitation | Suction < 0.8 bar abs or crackling noise | Inspect suction strainer ΔP, check tank level, vent trapped air. |
| PMP-AL-104 | Mechanical Seal Flush Loss | Flush ΔP < 0.5 bar or visible weeping > 2 drops/min | Inspect SiC/Viton seal faces (part FM-MS-300) and flush orifice. |

## Vibration and Bearing Diagnostics
When Pump P-101 or CP-200 exhibits vibration above 4.5 mm/s RMS, measure radial and axial velocity at both Drive-End (DE) and Non-Drive-End (NDE) bearing housings:
- **1x RPM radial peak:** Usually impeller hydraulic/mechanical unbalance or bent shaft. Check for trapped debris in impeller vanes.
- **2x RPM axial peak:** Shaft misalignment between pump and motor. Re-align with laser tool and inspect elastomer coupling spider (part FM-CPL-140).
- **High-frequency broadband noise (2–10 kHz) with crackling:** Cavitation caused by clogged suction strainer or low NPSHa.
- **Non-synchronous bearing defect frequencies (BPFO/BPFI):** Spalled deep-groove bearings (part FM-BRG-6308). Schedule controlled LOTO overhaul.

## Torque and Clearance Values (Sample Data)
- Impeller locknut torque: 145 Nm (left-hand thread on CW pumps).
- Bearing housing end-cover bolts (M10 Class 8.8): 46 Nm.
- Volute casing flange studs (M16): 120 Nm in star pattern.
- Wear ring diametral clearance (FM-WR-300): 0.35 mm nominal, replace at > 0.70 mm.
