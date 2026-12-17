---
id: safety-loto-procedure
title: Site Lockout / Tagout (LOTO) & Zero-Energy Verification Procedure
type: safety
equipmentType: all
model: Site-Standard
version: "4.2"
tags: [safety, loto, lockout, tagout, zero-energy, isolation]
---

## Mandatory Policy
CRITICAL SAFETY RULE: No technician may remove guards, open electrical panels, break pressure boundaries, or enter pinch zones until full Lockout/Tagout (LOTO) and **Zero-Energy Verification** are completed and signed off in the EquipSense Safety Center. Work orders cannot move to `in_progress` without a signed safety checklist.

## Six-Step LOTO Sequence
1. **Prepare & Notify:** Identify all energy sources (electrical, hydraulic accumulators, pneumatic air, steam, gravity/spring loads) and notify affected line operators.
2. **Normal Shutdown:** Stop the machine using normal HMI / stop controls—never use an emergency stop as a sole isolation device.
3. **Isolate Energy Sources:** Open the MCC disconnect switch, close suction/discharge or steam double-block valves, and lower press rams onto mechanical safety blocks.
4. **Apply Personal Locks & Tags:** Each technician working on the asset must attach their own uniquely keyed padlock and dated danger tag to the isolation point or group lockbox.
5. **Release Stored Energy:** Bleed hydraulic accumulators and compressor separator tanks to 0.0 bar on gauges; wait 10 minutes for VFD DC-bus capacitors to discharge; restrain inclined conveyor belts.
6. **Verify Zero Energy (Try-Test):** Attempt local start push-button (confirm no motion), test electrical conductors live-dead-live with a CAT III/IV multimeter, and confirm 0.0 bar pressure before commencing work.
