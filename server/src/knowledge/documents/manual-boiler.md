---
id: manual-boiler
title: ThermoSteam ST-12 Industrial Steam Boiler & Turbine Manual
type: manual
equipmentType: boiler
model: ThermoSteam ST-12
version: "5.0"
tags: [boiler, steam, turbine, relief-valve, flame-scanner, pressure, confined-space]
---

## Safety Warnings and Pressure Vessel Compliance
CRITICAL WARNING: ThermoSteam ST-12 operates with high-pressure saturated steam up to 12 bar and flue temperatures above 200°C. Never gag, plug, or alter the ASME safety relief valve (TS-SRV-14B). Before entering the fireside or waterside drum, follow the full **Confined Space Entry Permit** and double-block-and-bleed steam isolation LOTO procedure. Allow drum metal temperature to cool below 40°C.

> Note: All steam ratings, water chemistry bands, and valve settings are **Sample Data**.

## Operating Limits and Water Chemistry (Sample Data)
- Nominal operating pressure: 10.5 to 11.8 bar; relief valve lift pressure: 14.0 bar.
- Steam header temperature: 182°C to 192°C; turbine rotor speed 3,600 RPM.
- Turbine bearing vibration: Healthy < 2.8 mm/s; Warning > 4.5 mm/s; Trip > 7.1 mm/s.
- Boiler feedwater pH: 8.5 to 9.5; TDS < 2,500 ppm; dissolved oxygen < 0.02 ppm.

## Start-Up, Blowdown, and Shutdown
1. Confirm drum water level is visible in the middle third of the reflex sight glass (part TS-GLS-320); perform gauge glass blowdown test at every shift start.
2. Run pre-purge fan cycle (minimum 60 seconds) to clear unburned fuel vapors before igniter energizes.
3. Verify UV flame scanner (TS-FLM-UV) signal strength > 75% during pilot ignition.
4. Perform bottom blowdown only at low firing rate for 5–8 seconds per shift to remove sludge.

## Alarm Codes (Sample Data)
| Code | Alarm | Threshold | Action |
|---|---|---|---|
| BLR-AL-601 | Low Water Cutoff (LWCO) | Drum below safe minimum | Burner trips automatically; DO NOT feed cold water to an overheated dry drum. Wait for qualified inspection. |
| BLR-AL-602 | Flame Failure / Scanner Fault | UV signal < 30% | Clean quartz window on TS-FLM-UV, inspect fuel gas/oil valve train. |
| BLR-AL-603 | High Steam Pressure > 12.5 bar | Control loop drift | Check modulating pressuretrol, verify TS-SRV-14B relief valve integrity. |
| BLR-AL-604 | Turbine Gland Steam Leak | Packing wear | Inspect carbon gland packing rings (TS-TRB-SL) at next planned outage. |

## Torque and Gasket Specs (Sample Data)
- Manway door stud nuts (TS-GSK-MNH): 185 Nm cold, re-torque warm at 2 bar per pressure vessel code.
- Sight glass cover bolts: 28 Nm progressively from center outward.
