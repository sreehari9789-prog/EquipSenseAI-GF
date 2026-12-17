---
id: manual-compressor
title: Rotary Screw Air Compressor AeroScrew RS-90 / RS-55 Manual
type: manual
equipmentType: compressor
model: AeroScrew RS-90
version: "2.8"
tags: [compressor, screw, air-oil-separator, thermostatic-valve, pressure, temperature]
---

## Safety Warnings and Depressurization
WARNING: Rotary screw compressors contain pressurized oil-air mixtures up to 10 bar at temperatures exceeding 100°C. Never open the oil fill plug, separator tank lid, or minimum pressure valve until the machine is locked out (LOTO) and internal receiver pressure reads 0.0 bar on both tank and separator gauges for at least 5 minutes.

> Note: All thresholds, part numbers, and clearances are **Sample Data**.

## Operating Limits and Specifications (Sample Data)
- Discharge pressure band: 7.0 to 8.5 bar (load at 7.2 bar, unload at 8.2 bar).
- Airend discharge temperature: Normal 72–88°C; Warning > 95°C; High-temp trip 105°C.
- Air-oil separator differential pressure (ΔP): Clean < 0.25 bar; Replace element (part AS-SEP-90) when ΔP > 0.8 bar.
- Intake air filter vacuum ΔP: Replace element (AS-AF-90) at > 0.05 bar (50 mbar).
- Vibration limit at airend housing: Healthy < 2.8 mm/s; Warning > 5.0 mm/s; Critical > 7.5 mm/s.

## High Discharge Temperature Troubleshooting
If discharge temperature rises above 95°C (such as alarm CMP-AL-301):
1. Check oil sump level on sight glass while running loaded (must sit between MIN and MAX green lines).
2. Inspect aluminum oil cooler fins for lint, dust, or oil film fouling; blow out with low-pressure air from fan side outward.
3. Verify cooling fan rotation and ambient intake duct temperature (< 40°C).
4. Feel inlet vs outlet lines of the oil cooler: if cooler remains cold while airend is > 95°C, the 71°C thermostatic bypass valve (part AS-THM-71C) is stuck open and bypassing the cooler.
5. Check spin-on oil filter (AS-OF-90) for plugging and inspect ISO VG 46 synthetic oil (AS-OIL-SYN46) for oxidation varnish.

## Alarm Codes and Service Intervals (Sample Data)
| Code | Trigger | Meaning | Action |
|---|---|---|---|
| CMP-AL-301 | Discharge Temp > 95°C / 105°C | Thermal overload / cooler bypass | Inspect oil level, cooler airflow, thermostatic valve AS-THM-71C. |
| CMP-AL-302 | Separator ΔP > 0.8 bar | Plugged air-oil separator | Lock out, depressurize to 0 bar, replace AS-SEP-90 and scavenge orifice. |
| CMP-AL-303 | Drive Motor Overload | High backpressure or belt slip | Check separator ΔP, inspect Poly-V belts (AS-BLT-4V) tension. |

## Torque and Belt Tension Values (Sample Data)
- Separator tank cover bolts (M14): 110 Nm cross-pattern.
- Poly-V belt deflection (AS-BLT-4V): 8 mm at 45 N mid-span force.
- Intake valve mounting bolts: 42 Nm.
