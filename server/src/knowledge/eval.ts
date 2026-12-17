import { initializeAndSeed } from '../seed/run.js';
import { retrieveKnowledge } from './retriever.js';
import { runCopilot } from '../services/copilot.js';
import { closePool } from '../db/pool.js';

interface EvalCase {
  id: number;
  question: string;
  equipmentId?: string;
  equipmentType?: string;
  expectedDocIds: string[];
  expectRefusal?: boolean;
}

const EVAL_DATASET: EvalCase[] = [
  // 25 In-scope Q&A pairs across all 8 machines, service catalogues, PM, playbooks, safety, FMEA, FAQ
  { id: 1, question: 'Why is centrifugal pump P-101 vibrating above 4.5 mm/s?', equipmentId: 'P-101', equipmentType: 'pump', expectedDocIds: ['manual-pump', 'playbook-pump-motor'] },
  { id: 2, question: 'What is the impeller locknut torque and wear ring clearance for FlowMax CP-300?', equipmentType: 'pump', expectedDocIds: ['manual-pump'] },
  { id: 3, question: 'How do I perform a controlled startup on centrifugal pump P-101?', equipmentType: 'pump', expectedDocIds: ['manual-pump'] },
  { id: 4, question: 'What grease type and quantity should be used for VoltDrive IE3 motor bearings?', equipmentType: 'motor', expectedDocIds: ['manual-motor', 'pm-pumps-motors'] },
  { id: 5, question: 'Why is motor M-104 stator winding RTD exceeding 105 C?', equipmentType: 'motor', expectedDocIds: ['manual-motor', 'playbook-pump-motor'] },
  { id: 6, question: 'How long must we wait for VFD DC bus capacitor discharge before opening motor terminal box?', equipmentType: 'motor', expectedDocIds: ['manual-motor', 'safety-hydraulic-electrical-isolation'] },
  { id: 7, question: 'Why is screw compressor C-202 discharge temperature exceeding 95 C?', equipmentType: 'compressor', expectedDocIds: ['manual-compressor', 'playbook-compressor-boiler'] },
  { id: 8, question: 'When should the air-oil separator element AS-SEP-90 be replaced?', equipmentType: 'compressor', expectedDocIds: ['manual-compressor', 'pm-compressors-boilers'] },
  { id: 9, question: 'How do I diagnose CNC spindle vibration above 4.5 mm/s on VMC-850?', equipmentType: 'cnc', expectedDocIds: ['manual-cnc', 'playbook-cnc-press'] },
  { id: 10, question: 'What is the BT40 drawbar clamping force specification and pull stud torque?', equipmentType: 'cnc', expectedDocIds: ['manual-cnc'] },
  { id: 11, question: 'What causes conveyor belt lateral drift beyond 15 mm?', equipmentType: 'conveyor', expectedDocIds: ['manual-conveyor', 'playbook-conveyor-gearbox'] },
  { id: 12, question: 'What torque is specified for UCP208 pillow block mounting bolts on the conveyor?', equipmentType: 'conveyor', expectedDocIds: ['manual-conveyor'] },
  { id: 13, question: 'What action is required on a boiler Low Water Cutoff LWCO trip?', equipmentType: 'boiler', expectedDocIds: ['manual-boiler', 'fmea-thermal-fluid-systems'] },
  { id: 14, question: 'What are the boiler feedwater pH and TDS limits?', equipmentType: 'boiler', expectedDocIds: ['manual-boiler', 'pm-compressors-boilers'] },
  { id: 15, question: 'How do I troubleshoot Hydraulic Press H-40 reservoir overheating above 85 C?', equipmentId: 'EQ-1003', equipmentType: 'hydraulic_press', expectedDocIds: ['manual-hydraulic-press', 'playbook-cnc-press'] },
  { id: 16, question: 'Why is checking hydraulic leaks with bare hands dangerous?', equipmentType: 'hydraulic_press', expectedDocIds: ['manual-hydraulic-press', 'safety-hydraulic-electrical-isolation'] },
  { id: 17, question: 'What does milky oil in TorqueMaster gearbox sight gauge indicate?', equipmentType: 'gearbox', expectedDocIds: ['manual-gearbox', 'playbook-conveyor-gearbox'] },
  { id: 18, question: 'What gear oil viscosity and circumferential backlash apply to TorqueMaster HG-220?', equipmentType: 'gearbox', expectedDocIds: ['manual-gearbox'] },
  { id: 19, question: 'What is included in the Standard 1,000-hour service package and estimated labour hours?', expectedDocIds: ['service-packages'] },
  { id: 20, question: 'What are the six steps of Lockout Tagout LOTO zero-energy verification?', expectedDocIds: ['safety-loto-procedure'] },
  { id: 21, question: 'What oxygen and LEL gas limits are required for confined space entry?', expectedDocIds: ['safety-confined-space'] },
  { id: 22, question: 'What is the fire watch duration and clearance radius for hot work permits?', expectedDocIds: ['safety-hot-work'] },
  { id: 23, question: 'What PPE is required for 415V electrical MCC inspection?', expectedDocIds: ['safety-ppe-matrix'] },
  { id: 24, question: 'Why can a work order not move to In Progress in EquipSense AI?', expectedDocIds: ['faq-technician-guide', 'safety-loto-procedure'] },
  { id: 25, question: 'What do BPFO, EWMA, and ISO 4406 cleanliness code mean?', expectedDocIds: ['glossary-maintenance-terms', 'pm-condition-thresholds'] },

  // 5 Out-of-scope queries that MUST trigger refusal (confidence gating)
  { id: 26, question: 'How do I bake a sourdough bread loaf at 230 degrees?', expectedDocIds: [], expectRefusal: true },
  { id: 27, question: 'What is the current Bitcoin cryptocurrency exchange price today?', expectedDocIds: [], expectRefusal: true },
  { id: 28, question: 'Write a Python script to scrape football World Cup scores.', expectedDocIds: [], expectRefusal: true },
  { id: 29, question: 'How do I configure Kubernetes ingress TLS certificates on AWS EKS?', expectedDocIds: [], expectRefusal: true },
  { id: 30, question: 'What is the recipe for espresso tiramisu dessert?', expectedDocIds: [], expectRefusal: true },
];

async function runEval() {
  await initializeAndSeed(false);

  let hits = 0;
  let groundedPasses = 0;

  for (const tc of EVAL_DATASET) {
    const retrieval = await retrieveKnowledge(tc.question, tc.equipmentType, 5);
    const resp = await runCopilot({
      question: tc.question,
      equipmentId: tc.equipmentId,
      sessionId: `eval-${tc.id}`,
    });

    if (tc.expectRefusal) {
      const refused = resp.insufficientEvidence || resp.citations.length === 0;
      if (refused) {
        hits += 1;
        groundedPasses += 1;
      }
      console.log(`[${tc.id}] OUT-OF-SCOPE | refused=${refused} | conf=${resp.confidence} | Q="${tc.question}"`);
    } else {
      const retrievedIds = new Set(retrieval.chunks.map(c => c.chunk.doc_id));
      const hit = tc.expectedDocIds.some(id => retrievedIds.has(id));
      const hasCitations = resp.citations.length > 0 && /\[S\d+\]/.test(resp.answer);
      const hasWarning = resp.warnings.length > 0;
      const hasFooter = resp.answer.includes('qualified personnel');
      const grounded = hasCitations && hasWarning && hasFooter && !resp.insufficientEvidence;

      if (hit) hits += 1;
      if (grounded) groundedPasses += 1;

      console.log(
        `[${tc.id}] hit=${hit} grounded=${grounded} conf=${resp.confidence} top=${retrieval.chunks[0]?.chunk.doc_id || 'none'} | Q="${tc.question.slice(0, 58)}"`,
      );
    }
  }

  console.log('=======================================================');
  console.log(`RAG Eval Hit Rate:        ${hits} / ${EVAL_DATASET.length} (target >= 25/30)`);
  console.log(`Groundedness & Safety:    ${groundedPasses} / ${EVAL_DATASET.length}`);
  console.log('=======================================================');

  await closePool();
  if (hits < 25 || groundedPasses < 25) {
    process.exitCode = 1;
  }
}

void runEval();
