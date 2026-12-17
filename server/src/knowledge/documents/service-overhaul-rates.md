---
id: service-overhaul-rates
title: Maintenance Labour Rates & Downtime Cost Estimation Guide
type: catalogue
equipmentType: all
model: Fleet-Wide
version: "2026.1"
tags: [downtime-cost, labour, overhaul, planning, roi]
---

## Cost Modelling Assumptions (Sample Data)
All labour rates and downtime penalties are **Sample Data** used by the Predictive Scheduler and Downtime Cost Calculator:
- Standard planned maintenance labour rate: \$95 / technician-hour.
- Emergency callout / overtime rate: \$165 / technician-hour (1.74x multiplier).
- Emergency expedited air-freight parts surcharge: +35% on standard OEM unit cost.
- Typical unplanned outage duration if catastrophic bearing/seal failure occurs:
  - Hydraulic Press / Boiler / CNC: 10 to 18 hours production loss.
  - Compressor / Pump / Gearbox / Conveyor: 6 to 12 hours production loss.

## Planned vs Unplanned Cost Comparison Rules
1. Planned maintenance executed during scheduled window avoids emergency overtime and prevents secondary shaft/housing damage (estimated 2.5x parts multiplier in run-to-failure events).
2. Always confirm spare parts lead times (e.g., 6 days for AX-SPB-7014 spindle bearings or FH-PMP-VANE pump kits) before scheduling outage windows.
