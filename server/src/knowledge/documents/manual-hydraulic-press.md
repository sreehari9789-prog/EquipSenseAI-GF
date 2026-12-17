---
id: manual-hydraulic-press
title: ForceHydro HP-400 Hydraulic Press Operation & Maintenance Manual
type: manual
equipmentType: hydraulic_press
model: ForceHydro HP-400
version: "3.3"
tags: [hydraulic-press, overheating, pressure-loss, accumulator, relief-valve, fluid-injection]
---

## Safety Warnings — Stored Energy and Fluid Injection Hazard
DANGER: Hydraulic Press H-40 operates at up to 210 bar with nitrogen-charged accumulators. High-pressure fluid pinhole leaks can penetrate skin and cause fatal injection injury. NEVER search for hydraulic leaks with your hands—use cardboard or a mirror from outside guarded zones. Before loosening any hose or valve:
1. Lower the main press ram fully onto mechanical safety blocks.
2. Apply LOTO to the main 415V motor disconnect.
3. Bleed the hydraulic accumulator bleed valve and confirm 0.0 bar on both main and pilot gauges.

> Note: All hydraulic pressures, temperatures, and part numbers are **Sample Data**.

## Operating Limits (Sample Data)
- Working hydraulic pressure: 165 to 195 bar; proportional relief setpoint: 210 bar.
- Hydraulic reservoir oil temperature: Normal 42–65°C; Warning > 75°C; Critical shutdown > 85°C.
- Pump housing vibration: Healthy < 3.0 mm/s; Warning > 5.5 mm/s; Critical > 8.5 mm/s.
- Oil cleanliness target: ISO 4406 18/16/13 using 10-micron return filter (FH-FLT-RET).

## Overheating and Pressure Instability
When reservoir temperature exceeds 85°C or cylinder pressure oscillates (alarm HYD-AL-701 / HYD-AL-702):
1. **Check return filter ΔP indicator (FH-FLT-RET):** A clogged filter opens the internal bypass, forcing hot unfiltered oil past relief valves and scoring pump vanes.
2. **Inspect air-blast oil cooler:** Blocked cooler fins or a tripped cooling fan cause rapid thermal runaway above 85°C.
3. **Check proportional relief valve (FH-RLF-210):** A valve stuck partially open dumps high-pressure flow directly to tank, converting hydraulic power into heat.
4. **Inspect axial piston pump (FH-PMP-VANE) case drain flow:** Excessive case drain temperature or high vibration (> 8.5 mm/s) indicates internal piston slipper wear and cavitation.
5. **Inspect main cylinder rod/piston seals (FH-SLK-400):** Internal piston bypass drops holding pressure and generates localized cylinder heat.

## Alarm Codes (Sample Data)
| Code | Description | Limit | Immediate Action |
|---|---|---|---|
| HYD-AL-701 | Reservoir Over-Temperature | > 75°C warn; > 85°C critical | Safe stop, check FH-FLT-RET filter, cooler fan, oil level (FH-OIL-AW46), and relief valve FH-RLF-210. |
| HYD-AL-702 | Pressure Droop / Instability | > ±12 bar ripple | Bleed air, check pump suction screen, test FH-PMP-VANE and cylinder seals FH-SLK-400. |
| HYD-AL-703 | Return Filter Bypass | ΔP > 2.5 bar | Replace FH-FLT-RET element immediately after LOTO and depressurization. |
| HYD-AL-704 | Light Curtain Fault | Optical beam interrupted | Inspect safety relay and alignment; NEVER jumper light curtains. |

## Torque and Hose Replacement Values (Sample Data)
- High-pressure 4SH-16 SAE flange bolts (FH-HSE-4SH): 75 Nm cross-pattern.
- Pump mounting coupling bolts: 58 Nm.
- Oil sampling & flush interval: Every 2,000 hours or immediately if oil darkens or smells burnt (> 90°C exposure).
