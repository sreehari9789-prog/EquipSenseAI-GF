---
id: manual-cnc
title: CNC Machining Center AxisPro VMC-850 / VMC-1100 Maintenance Manual
type: manual
equipmentType: cnc
model: AxisPro VMC-850
version: "4.0"
tags: [cnc, spindle, vibration, runout, drawbar, coolant, alignment]
---

## Safety Warnings and Interlocks
WARNING: Never bypass door interlocks or reach inside the machining enclosure while axes or spindle are enabled. Servo drives carry high DC bus energy. Apply LOTO and engage spindle mechanical lock before servicing the BT40 drawbar, spindle bearings, or automatic tool changer (ATC).

> Note: All values and part codes are **Sample Data**.

## Technical Specifications (Sample Data)
- Spindle speed range: 50 to 12,000 RPM, direct-drive with air-oil mist bearing lubrication.
- Spindle vibration thresholds: Healthy < 2.2 mm/s RMS; Warning > 4.5 mm/s; Critical stop > 7.1 mm/s.
- Spindle nose bearing temperature: Normal 35–60°C; Warning > 72°C; Trip > 82°C.
- Spindle taper runout limit: <= 0.003 mm at spindle nose, <= 0.010 mm at 300 mm test bar.
- BT40 drawbar clamping force: 10.5 to 12.5 kN (minimum safe threshold 9.0 kN).

## Spindle Vibration and Runout Checks
When spindle vibration exceeds 4.5 mm/s RMS:
1. Stop cutting cycle normally and remove the active tool holder via ATC or manual release.
2. Run spindle empty (no tool) at 3,000 RPM and 6,000 RPM:
   - If vibration drops below 2.0 mm/s without a tool, the fault is an unbalanced/chipped tool or dirty BT40 holder taper.
   - If vibration remains > 4.5 mm/s empty, inspect spindle taper cleanliness, drawbar Belleville spring stack (part AX-DRB-BT40), and angular-contact bearings (AX-SPB-7014).
3. Verify air-oil lubrication unit (AX-LUB-850) pulse interval (1 shot every 6 minutes at 4.5 bar air).
4. Inspect encoder feedback cable and orientation sensor (AX-ENC-2048) if spindle exhibits hunting or orientation fault.

## Alarm Codes (Sample Data)
| Code | Description | Probable Cause | Corrective Action |
|---|---|---|---|
| CNC-AL-401 | Spindle Vibration > 4.5 mm/s | Chipped cutter, loose pull stud, worn bearing | Test empty spindle, clean taper, check drawbar force, inspect AX-SPB-7014. |
| CNC-AL-402 | Spindle Bearing Over-Temp > 72°C | Chiller fault, air-oil mist dry, bearing preload loss | Check chiller glycol flow, top up AX-LUB-850 reservoir, verify bearing health. |
| CNC-AL-403 | Drawbar Clamp Fault | Fatigued Belleville springs or low pneumatic pressure | Check 6 bar air supply and inspect AX-DRB-BT40 spring stack. |
| CNC-AL-404 | Coolant Flow / Sump Low | Plugged 25-micron bag filter | Replace coolant filter bags (AX-CLT-FLT) and skim tramp oil. |

## Torque and Clearance Values (Sample Data)
- BT40 pull stud retention knob torque: 45 Nm with calibrated spanner.
- Spindle cartridge flange bolts (M12): 82 Nm.
- Ballscrew angular bearing locknut preload torque: 65 Nm; axial backlash limit < 0.008 mm.
