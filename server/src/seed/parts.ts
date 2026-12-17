import { EquipmentPart, SparePart } from '../types.js';

export const SEED_PARTS: SparePart[] = [
  // Pump (6 parts)
  { id: 'SP-1001', part_number: 'FM-MS-300', name: 'Mechanical Shaft Seal Kit (SiC/Viton)', compatible_type: 'pump', category: 'Seals', stock: 1, min_stock: 3, unit_cost: 285, lead_time_days: 4, supplier: 'FlowMax OEM', location_bin: 'A1-04' },
  { id: 'SP-1002', part_number: 'FM-BRG-6308', name: 'Pump Deep-Groove Bearing Pair 6308-2Z', compatible_type: 'pump', category: 'Bearings', stock: 2, min_stock: 4, unit_cost: 145, lead_time_days: 3, supplier: 'SKF Industrial', location_bin: 'A1-08' },
  { id: 'SP-1003', part_number: 'FM-IMP-300', name: 'Bronze Closed Impeller 300mm', compatible_type: 'pump', category: 'Hydraulics', stock: 2, min_stock: 1, unit_cost: 620, lead_time_days: 7, supplier: 'FlowMax OEM', location_bin: 'A2-01' },
  { id: 'SP-1004', part_number: 'FM-WR-300', name: 'Case Wear Ring Set', compatible_type: 'pump', category: 'Wear Parts', stock: 5, min_stock: 2, unit_cost: 110, lead_time_days: 2, supplier: 'FlowMax OEM', location_bin: 'A1-12' },
  { id: 'SP-1005', part_number: 'FM-CPL-140', name: 'Elastomer Coupling Spider Jaw', compatible_type: 'pump', category: 'Couplings', stock: 7, min_stock: 3, unit_cost: 48, lead_time_days: 1, supplier: 'Rexnord Supply', location_bin: 'A1-15' },
  { id: 'SP-1006', part_number: 'FM-GSK-300', name: 'Volute Casing Gasket Pack (5x)', compatible_type: 'pump', category: 'Gaskets', stock: 9, min_stock: 3, unit_cost: 36, lead_time_days: 1, supplier: 'FlowMax OEM', location_bin: 'A1-18' },

  // Motor (6 parts)
  { id: 'SP-2001', part_number: 'VD-BRG-6312', name: 'Motor DE/NDE Insulated Bearing Pair', compatible_type: 'motor', category: 'Bearings', stock: 2, min_stock: 4, unit_cost: 190, lead_time_days: 3, supplier: 'SKF Industrial', location_bin: 'B1-02' },
  { id: 'SP-2002', part_number: 'VD-FAN-45', name: 'Bi-Directional Cooling Fan Impeller', compatible_type: 'motor', category: 'Cooling', stock: 4, min_stock: 2, unit_cost: 78, lead_time_days: 2, supplier: 'VoltDrive OEM', location_bin: 'B1-05' },
  { id: 'SP-2003', part_number: 'VD-TBX-45', name: 'Terminal Block & Lead Lug Kit', compatible_type: 'motor', category: 'Electrical', stock: 6, min_stock: 2, unit_cost: 64, lead_time_days: 2, supplier: 'VoltDrive OEM', location_bin: 'B1-09' },
  { id: 'SP-2004', part_number: 'VD-GRS-EP2', name: 'Polyurea Electric Motor Grease Cartridge (400g)', compatible_type: 'motor', category: 'Lubrication', stock: 14, min_stock: 6, unit_cost: 24, lead_time_days: 1, supplier: 'Mobil Industrial', location_bin: 'L1-01' },
  { id: 'SP-2005', part_number: 'VD-PT100-M', name: 'Stator Winding PT100 RTD Sensor', compatible_type: 'motor', category: 'Sensors', stock: 1, min_stock: 3, unit_cost: 115, lead_time_days: 5, supplier: 'VoltDrive OEM', location_bin: 'B2-03' },

  // Compressor (6 parts)
  { id: 'SP-3001', part_number: 'AS-AF-90', name: 'Screw Compressor Intake Air Filter', compatible_type: 'compressor', category: 'Filters', stock: 8, min_stock: 4, unit_cost: 55, lead_time_days: 2, supplier: 'AeroScrew OEM', location_bin: 'C1-01' },
  { id: 'SP-3002', part_number: 'AS-OF-90', name: 'Spin-On Compressor Oil Filter', compatible_type: 'compressor', category: 'Filters', stock: 5, min_stock: 4, unit_cost: 68, lead_time_days: 2, supplier: 'AeroScrew OEM', location_bin: 'C1-02' },
  { id: 'SP-3003', part_number: 'AS-SEP-90', name: 'Air-Oil Separator Element Cartridge', compatible_type: 'compressor', category: 'Separators', stock: 1, min_stock: 3, unit_cost: 390, lead_time_days: 5, supplier: 'AeroScrew OEM', location_bin: 'C1-06' },
  { id: 'SP-3004', part_number: 'AS-THM-71C', name: 'Thermostatic Oil Bypass Valve 71°C', compatible_type: 'compressor', category: 'Valves', stock: 2, min_stock: 2, unit_cost: 165, lead_time_days: 4, supplier: 'AeroScrew OEM', location_bin: 'C1-09' },
  { id: 'SP-3005', part_number: 'AS-BLT-4V', name: 'Matched Poly-V Drive Belt Set', compatible_type: 'compressor', category: 'Belts', stock: 3, min_stock: 2, unit_cost: 132, lead_time_days: 2, supplier: 'Gates Industrial', location_bin: 'C1-12' },
  { id: 'SP-3006', part_number: 'AS-OIL-SYN46', name: 'Synthetic Rotary Screw Oil ISO VG 46 (20L)', compatible_type: 'compressor', category: 'Lubrication', stock: 4, min_stock: 3, unit_cost: 210, lead_time_days: 2, supplier: 'AeroScrew OEM', location_bin: 'L2-02' },

  // CNC (6 parts)
  { id: 'SP-4001', part_number: 'AX-SPB-7014', name: 'Precision Angular-Contact Spindle Bearing Set', compatible_type: 'cnc', category: 'Bearings', stock: 1, min_stock: 2, unit_cost: 640, lead_time_days: 6, supplier: 'NSK Precision', location_bin: 'D1-01' },
  { id: 'SP-4002', part_number: 'AX-LUB-850', name: 'Spindle Air-Oil Lubrication Cartridge', compatible_type: 'cnc', category: 'Lubrication', stock: 10, min_stock: 4, unit_cost: 68, lead_time_days: 1, supplier: 'AxisPro OEM', location_bin: 'D1-04' },
  { id: 'SP-4003', part_number: 'AX-DRB-BT40', name: 'BT40 Drawbar Belleville Spring Stack', compatible_type: 'cnc', category: 'Spindle', stock: 3, min_stock: 2, unit_cost: 245, lead_time_days: 3, supplier: 'AxisPro OEM', location_bin: 'D1-07' },
  { id: 'SP-4004', part_number: 'AX-WPR-850', name: 'X/Y Way Cover Wiper Seal Kit', compatible_type: 'cnc', category: 'Seals', stock: 4, min_stock: 2, unit_cost: 135, lead_time_days: 3, supplier: 'AxisPro OEM', location_bin: 'D1-10' },
  { id: 'SP-4005', part_number: 'AX-CLT-FLT', name: 'Coolant Sump 25-Micron Bag Filter (10x)', compatible_type: 'cnc', category: 'Filters', stock: 7, min_stock: 3, unit_cost: 52, lead_time_days: 1, supplier: 'Filtration Corp', location_bin: 'D1-14' },
  { id: 'SP-4006', part_number: 'AX-ENC-2048', name: 'Spindle Orientation Rotary Encoder', compatible_type: 'cnc', category: 'Sensors', stock: 1, min_stock: 2, unit_cost: 410, lead_time_days: 5, supplier: 'Heidenhain Supply', location_bin: 'D2-02' },

  // Conveyor (5 parts)
  { id: 'SP-5001', part_number: 'BL-BLT-600', name: 'PVC 3-Ply Conveyor Belt Splice Kit', compatible_type: 'conveyor', category: 'Belts', stock: 3, min_stock: 2, unit_cost: 195, lead_time_days: 3, supplier: 'BeltLine OEM', location_bin: 'E1-01' },
  { id: 'SP-5002', part_number: 'BL-IDR-108', name: 'Sealed Idler Carry Roller Assembly', compatible_type: 'conveyor', category: 'Rollers', stock: 12, min_stock: 6, unit_cost: 58, lead_time_days: 2, supplier: 'BeltLine OEM', location_bin: 'E1-04' },
  { id: 'SP-5003', part_number: 'BL-PB-UCP208', name: 'Head Pulley Pillow Block Bearing UCP208', compatible_type: 'conveyor', category: 'Bearings', stock: 2, min_stock: 4, unit_cost: 84, lead_time_days: 2, supplier: 'SKF Industrial', location_bin: 'E1-08' },
  { id: 'SP-5004', part_number: 'BL-SW-PULL', name: 'Emergency Pull-Cord Safety Switch', compatible_type: 'conveyor', category: 'Safety', stock: 3, min_stock: 2, unit_cost: 145, lead_time_days: 3, supplier: 'Omron Safety', location_bin: 'E1-11' },
  { id: 'SP-5005', part_number: 'BL-TRK-SNS', name: 'Belt Misalignment Limit Sensor', compatible_type: 'conveyor', category: 'Sensors', stock: 2, min_stock: 2, unit_cost: 92, lead_time_days: 3, supplier: 'BeltLine OEM', location_bin: 'E1-14' },

  // Boiler (5 parts)
  { id: 'SP-6001', part_number: 'TS-SRV-14B', name: 'ASME Safety Relief Valve 14 bar', compatible_type: 'boiler', category: 'Safety', stock: 1, min_stock: 2, unit_cost: 540, lead_time_days: 6, supplier: 'ThermoSteam OEM', location_bin: 'F1-01' },
  { id: 'SP-6002', part_number: 'TS-GLS-320', name: 'Reflex Sight Glass & Mica Shield Kit', compatible_type: 'boiler', category: 'Instrumentation', stock: 4, min_stock: 2, unit_cost: 128, lead_time_days: 2, supplier: 'ThermoSteam OEM', location_bin: 'F1-04' },
  { id: 'SP-6003', part_number: 'TS-FLM-UV', name: 'Burner UV Flame Scanner Cell', compatible_type: 'boiler', category: 'Sensors', stock: 2, min_stock: 2, unit_cost: 275, lead_time_days: 4, supplier: 'Honeywell Industrial', location_bin: 'F1-07' },
  { id: 'SP-6004', part_number: 'TS-GSK-MNH', name: 'Spiral-Wound Manway Door Gasket', compatible_type: 'boiler', category: 'Gaskets', stock: 6, min_stock: 3, unit_cost: 62, lead_time_days: 2, supplier: 'ThermoSteam OEM', location_bin: 'F1-10' },
  { id: 'SP-6005', part_number: 'TS-TRB-SL', name: 'Turbine Carbon Gland Packing Ring Set', compatible_type: 'boiler', category: 'Seals', stock: 2, min_stock: 2, unit_cost: 310, lead_time_days: 5, supplier: 'ThermoSteam OEM', location_bin: 'F1-12' },

  // Hydraulic Press (6 parts)
  { id: 'SP-7001', part_number: 'FH-FLT-RET', name: 'Hydraulic Return Line 10-Micron Filter Element', compatible_type: 'hydraulic_press', category: 'Filters', stock: 5, min_stock: 4, unit_cost: 92, lead_time_days: 1, supplier: 'Parker Hydraulics', location_bin: 'G1-01' },
  { id: 'SP-7002', part_number: 'FH-SLK-400', name: 'Main Cylinder Rod & Piston Seal Kit', compatible_type: 'hydraulic_press', category: 'Seals', stock: 1, min_stock: 3, unit_cost: 365, lead_time_days: 5, supplier: 'ForceHydro OEM', location_bin: 'G1-04' },
  { id: 'SP-7003', part_number: 'FH-PMP-VANE', name: 'Axial Piston Pump Cartridge Rebuild Kit', compatible_type: 'hydraulic_press', category: 'Pumps', stock: 1, min_stock: 2, unit_cost: 780, lead_time_days: 6, supplier: 'ForceHydro OEM', location_bin: 'G1-06' },
  { id: 'SP-7004', part_number: 'FH-RLF-210', name: 'Proportional Pressure Relief Valve 210 bar', compatible_type: 'hydraulic_press', category: 'Valves', stock: 2, min_stock: 2, unit_cost: 420, lead_time_days: 4, supplier: 'Bosch Rexroth', location_bin: 'G1-09' },
  { id: 'SP-7005', part_number: 'FH-HSE-4SH', name: 'High-Pressure Hydraulic Hose Assembly (4SH-16)', compatible_type: 'hydraulic_press', category: 'Hoses', stock: 4, min_stock: 2, unit_cost: 148, lead_time_days: 2, supplier: 'Parker Hydraulics', location_bin: 'G1-12' },
  { id: 'SP-7006', part_number: 'FH-OIL-AW46', name: 'Anti-Wear Hydraulic Oil ISO VG 46 (20L)', compatible_type: 'hydraulic_press', category: 'Lubrication', stock: 6, min_stock: 4, unit_cost: 165, lead_time_days: 1, supplier: 'Mobil Industrial', location_bin: 'L2-05' },

  // Gearbox (5 parts)
  { id: 'SP-8001', part_number: 'TM-BRG-32216', name: 'Tapered Roller Bearing Set 32216', compatible_type: 'gearbox', category: 'Bearings', stock: 1, min_stock: 3, unit_cost: 295, lead_time_days: 4, supplier: 'Timken Industrial', location_bin: 'H1-01' },
  { id: 'SP-8002', part_number: 'TM-SL-95x120', name: 'Double-Lip Viton Output Shaft Oil Seal', compatible_type: 'gearbox', category: 'Seals', stock: 4, min_stock: 3, unit_cost: 58, lead_time_days: 2, supplier: 'TorqueMaster OEM', location_bin: 'H1-04' },
  { id: 'SP-8003', part_number: 'TM-BRTH-DES', name: 'Desiccant Breather Cartridge 3-Micron', compatible_type: 'gearbox', category: 'Filters', stock: 6, min_stock: 4, unit_cost: 44, lead_time_days: 1, supplier: 'Des-Case', location_bin: 'H1-06' },
  { id: 'SP-8004', part_number: 'TM-OIL-CLP320', name: 'Synthetic EP Gear Oil ISO VG 320 (20L)', compatible_type: 'gearbox', category: 'Lubrication', stock: 3, min_stock: 3, unit_cost: 240, lead_time_days: 2, supplier: 'Mobil Industrial', location_bin: 'L2-08' },
  { id: 'SP-8005', part_number: 'TM-SG-12', name: 'Magnetic Drain Plug & Sight Gauge Kit', compatible_type: 'gearbox', category: 'Hardware', stock: 5, min_stock: 2, unit_cost: 38, lead_time_days: 2, supplier: 'TorqueMaster OEM', location_bin: 'H1-10' },
];

export const SEED_EQUIPMENT_PARTS: EquipmentPart[] = [
  { equipment_id: 'P-101', part_id: 'SP-1001', quantity_per_service: 1, notes: 'Replace if weeping > 2 drops/min' },
  { equipment_id: 'P-101', part_id: 'SP-1002', quantity_per_service: 1, notes: 'Bearing overhaul pair' },
  { equipment_id: 'P-101', part_id: 'SP-1005', quantity_per_service: 1, notes: 'Inspect spider backlash at 1,000h' },
  { equipment_id: 'EQ-1001', part_id: 'SP-4001', quantity_per_service: 1, notes: 'Precision matched spindle pair' },
  { equipment_id: 'EQ-1001', part_id: 'SP-4002', quantity_per_service: 1, notes: 'Air-oil mist cartridge' },
  { equipment_id: 'EQ-1001', part_id: 'SP-4005', quantity_per_service: 2, notes: 'Weekly coolant filtration swap' },
  { equipment_id: 'EQ-1002', part_id: 'SP-3001', quantity_per_service: 1, notes: 'Every 1,000h or ΔP > 0.3 bar' },
  { equipment_id: 'EQ-1002', part_id: 'SP-3003', quantity_per_service: 1, notes: 'Replace at 4,000h major service' },
  { equipment_id: 'EQ-1003', part_id: 'SP-7001', quantity_per_service: 2, notes: 'Immediate swap on high oil temp' },
  { equipment_id: 'EQ-1003', part_id: 'SP-7002', quantity_per_service: 1, notes: 'Cylinder rebuild kit' },
  { equipment_id: 'EQ-1003', part_id: 'SP-7003', quantity_per_service: 1, notes: 'Pump rebuild on pressure droop' },
  { equipment_id: 'EQ-1003', part_id: 'SP-7006', quantity_per_service: 2, notes: 'Full reservoir flush 40L' },
  { equipment_id: 'EQ-1004', part_id: 'SP-2001', quantity_per_service: 1, notes: 'DE & NDE bearing kit' },
  { equipment_id: 'EQ-1004', part_id: 'SP-2004', quantity_per_service: 1, notes: 'Relubrication at 2,000h' },
  { equipment_id: 'EQ-1005', part_id: 'SP-5002', quantity_per_service: 4, notes: 'Worn return idlers' },
  { equipment_id: 'EQ-1006', part_id: 'SP-6001', quantity_per_service: 1, notes: 'Annual safety relief certification' },
  { equipment_id: 'EQ-1007', part_id: 'SP-8001', quantity_per_service: 1, notes: 'High-speed pinion tapered bearing' },
  { equipment_id: 'EQ-1007', part_id: 'SP-8004', quantity_per_service: 1, notes: 'Gearbox oil change 20L' },
  { equipment_id: 'EQ-1010', part_id: 'SP-3003', quantity_per_service: 1, notes: 'Urgent separator & thermostatic valve check' },
  { equipment_id: 'EQ-1010', part_id: 'SP-3004', quantity_per_service: 1, notes: 'Replace stuck bypass element' },
];
