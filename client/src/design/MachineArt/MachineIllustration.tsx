import React from 'react';
import { CentrifugalPumpSvg } from './CentrifugalPump.js';
import { InductionMotorSvg } from './InductionMotor.js';
import { ScrewCompressorSvg } from './ScrewCompressor.js';
import { CncMillSvg } from './CncMill.js';
import { ConveyorSystemSvg } from './ConveyorSystem.js';
import { IndustrialBoilerSvg } from './IndustrialBoiler.js';
import { HydraulicPressSvg } from './HydraulicPress.js';
import { GearboxSvg } from './Gearbox.js';
import { MachineVisualStatus } from './shared.js';

export type EquipmentTypeName =
  | 'pump'
  | 'motor'
  | 'compressor'
  | 'cnc'
  | 'conveyor'
  | 'boiler'
  | 'hydraulic_press'
  | 'gearbox';

interface Props {
  type: EquipmentTypeName | string;
  status: MachineVisualStatus | string;
  className?: string;
  interactive?: boolean;
  onHotspotClick?: (componentName: string) => void;
}

export const MachineIllustration: React.FC<Props> = ({
  type,
  status,
  className,
  interactive,
  onHotspotClick,
}) => {
  const normalizedStatus: MachineVisualStatus =
    status === 'critical' ? 'critical' : status === 'warning' || status === 'attention' ? 'warning' : 'healthy';

  switch (type) {
    case 'pump':
      return <CentrifugalPumpSvg status={normalizedStatus} className={className} interactive={interactive} onHotspotClick={onHotspotClick} />;
    case 'motor':
      return <InductionMotorSvg status={normalizedStatus} className={className} interactive={interactive} onHotspotClick={onHotspotClick} />;
    case 'compressor':
      return <ScrewCompressorSvg status={normalizedStatus} className={className} interactive={interactive} onHotspotClick={onHotspotClick} />;
    case 'cnc':
      return <CncMillSvg status={normalizedStatus} className={className} interactive={interactive} onHotspotClick={onHotspotClick} />;
    case 'conveyor':
      return <ConveyorSystemSvg status={normalizedStatus} className={className} interactive={interactive} onHotspotClick={onHotspotClick} />;
    case 'boiler':
      return <IndustrialBoilerSvg status={normalizedStatus} className={className} interactive={interactive} onHotspotClick={onHotspotClick} />;
    case 'hydraulic_press':
      return <HydraulicPressSvg status={normalizedStatus} className={className} interactive={interactive} onHotspotClick={onHotspotClick} />;
    case 'gearbox':
      return <GearboxSvg status={normalizedStatus} className={className} interactive={interactive} onHotspotClick={onHotspotClick} />;
    default:
      return <InductionMotorSvg status={normalizedStatus} className={className} interactive={interactive} onHotspotClick={onHotspotClick} />;
  }
};
