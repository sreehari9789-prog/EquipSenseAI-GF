---
id: pm-condition-thresholds
title: Condition-Monitoring Thresholds — Vibration, Temperature, Pressure & Oil Analysis
type: pm_guide
equipmentType: all
model: Fleet-Wide
version: "2026.2"
tags: [thresholds, vibration, temperature, oil-analysis, iso-10816, z-score]
---

## Purpose & Sample Data Notice
This reference defines plant-wide condition monitoring thresholds used by EquipSense AI anomaly detection (rolling Z-score > 2.2 warning, > 3.0 critical, plus EWMA smoothing). All numerical thresholds are **Sample Data** adapted from ISO 10816-3 industrial practice.

## Vibration Severity Thresholds (mm/s RMS, 10 Hz – 1,000 Hz)
| Equipment Class | Healthy (Green) | Warning (Amber) | Critical Shutdown (Red) |
|---|---|---|---|
| Pumps & Motors (15–75 kW) | < 2.8 mm/s | 2.8 – 7.1 mm/s (alert >= 4.5) | > 7.1 mm/s |
| CNC Precision Spindles | < 2.2 mm/s | 2.2 – 7.1 mm/s (alert >= 4.5) | > 7.1 mm/s |
| Screw Compressors & Gearboxes | < 2.8 mm/s | 2.8 – 7.1 mm/s (alert >= 4.5) | > 7.1 mm/s |
| Hydraulic Presses & Conveyors | < 3.0 mm/s | 3.0 – 8.5 mm/s (alert >= 5.0) | > 8.5 mm/s |

## Temperature & Oil Analysis Limits (Sample Data)
- **Rolling Bearings (Pump, Motor, Conveyor, Gearbox):** Healthy < 68°C | Warning 70–82°C | Critical > 85°C.
- **Hydraulic Reservoir Oil:** Healthy 42–65°C | Warning 75–84°C | Critical > 85°C (oxidation rate doubles every 10°C above 65°C).
- **Screw Compressor Airend Discharge:** Healthy 72–88°C | Warning 92–100°C | Critical > 100°C (trip at 105°C).
- **Oil Analysis Action Limits:** Water > 500 ppm (milky haze) -> replace breather & oil; Iron (Fe) > 100 ppm in gearbox -> inspect gear teeth and tapered bearings; ISO 4406 > 20/18/15 in hydraulics -> flush & replace FH-FLT-RET filter.
