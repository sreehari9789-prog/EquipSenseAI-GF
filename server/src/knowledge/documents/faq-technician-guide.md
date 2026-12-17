---
id: faq-technician-guide
title: Field Technician Frequently Asked Questions (FAQ)
type: faq
equipmentType: all
model: Fleet-Wide
version: "2026.1"
tags: [faq, technician, copilot, work-order, safety-gate, rul]
---

## Frequently Asked Questions

### Q: Why can I not move a work order to "In Progress" in EquipSense AI?
EquipSense AI enforces a **Smart LOTO Safety Gate**. Any work order requires an active, signed Zero-Energy / Lockout-Tagout checklist in the Safety Center (`safety_signed_off = true`) before transitioning from `scheduled` to `in_progress`.

### Q: What is the difference between Healthy, Warning, and Critical status?
- **Healthy:** Vibration, temperature, and pressure remain inside normal OEM operating limits and EWMA baseline.
- **Warning (Amber):** One or more telemetry parameters crossed watch limits (e.g., vibration >= 4.5 mm/s or hydraulic oil > 75°C) or triggered a rolling Z-score > 2.2. Plan inspection soon.
- **Critical (Red):** Critical threshold exceeded (e.g., vibration > 7.1 mm/s on rotating equipment or hydraulic oil > 85°C / compressor > 100°C). Initiate safe controlled shutdown and notify a supervisor immediately.

### Q: What does Remaining Useful Life (RUL) mean?
RUL projects hours and days remaining before the equipment's health score trend reaches the critical failure threshold (health <= 25), complete with a lower/upper confidence band. RUL is decision support—always confirm with physical inspection.

### Q: What should I do if the AI Copilot says an answer is not in the manuals?
EquipSense AI is strictly grounded in the seeded knowledge base and will never guess when documentation is missing. Contact your Shift Supervisor or Reliability Engineer, and Admins can upload the relevant vendor manual in the Knowledge Library.
