import fs from 'fs';
import path from 'path';
import OpenAI from 'openai';
import { randomUUID } from 'crypto';
import { config } from '../config.js';
import { repo } from '../db/repository.js';
import { retrieveKnowledge } from '../knowledge/retriever.js';
import { extractCitations, extractSafetyWarnings, VERIFICATION_FOOTER } from '../knowledge/guardrails.js';
import { runCopilot } from './copilot.js';
import { calculateDowntimeCost } from './cost.js';
import { estimateRul } from './rul.js';
import { createScheduledWorkOrder } from './scheduler.js';
import { renderReportPdfBuffer } from './pdf.js';
import {
  CaseDiagnosisFault,
  CasePartRecord,
  Equipment,
  EquipmentType,
  FlowStep,
  MaintenanceCase,
  MaintenanceReport,
  PublicUser,
  SparePart,
} from '../types.js';

export const FLOW_STEPS: FlowStep[] = ['copilot', 'image', 'diagnosis', 'schedule', 'parts', 'report'];

const TYPE_KEYWORDS: Record<EquipmentType, string[]> = {
  compressor: ['compressor', 'air compressor', 'screw compressor', 'c-201', 'c-202'],
  pump: ['pump', 'centrifugal', 'booster', 'p-101', 'p-102'],
  hydraulic_press: ['hydraulic', 'press', 'h-40'],
  cnc: ['cnc', 'mill', 'machining center', 'spindle', 'm-1', 'm-2'],
  motor: ['motor', 'fan motor', 'induction', 'm-104', 'm-202'],
  conveyor: ['conveyor', 'belt', 'sorting conveyor', 'cv-01', 'cv-02'],
  boiler: ['boiler', 'steam', 'turbine', 'b-01'],
  gearbox: ['gearbox', 'reduction gearbox', 'crusher drive', 'gb-07', 'gb-08'],
};

const PHOTO_TIPS_BY_TYPE: Record<EquipmentType, string[]> = {
  compressor: [
    'Capture the airend housing, oil cooler fins, and sight-glass level.',
    'Photograph intake air filter DP gauge and belt/coupling guard.',
    'Include discharge temperature gauge or HMI alarm readout if visible.',
  ],
  pump: [
    'Capture mechanical seal housing and drip pan for weeping/crystallization.',
    'Photograph shaft coupling alignment guard and suction strainer gauge.',
    'Check baseplate bolts and piping flange joints for cracks or stains.',
  ],
  hydraulic_press: [
    'Inspect cylinder rod seals and hose manifolds (cardboard check—never bare hands under pressure).',
    'Photograph hydraulic reservoir sight glass and return filter bypass indicator.',
    'Capture manifold block and proportional valve coils for discoloration.',
  ],
  cnc: [
    'Photograph spindle nose taper, coolant nozzles, and way-lube reservoir.',
    'Capture spindle load meter on controller and chip conveyor build-up.',
  ],
  motor: [
    'Capture drive-end / non-drive-end bearing housings and cooling fan cowl.',
    'Photograph terminal box exterior and VFD drive fault code screen.',
  ],
  conveyor: [
    'Capture head/tail pulley tracking, belt edges for fraying, and idler rollers.',
    'Photograph drive gearbox coupling and take-up tensioner assembly.',
  ],
  boiler: [
    'Photograph pressure gauge, water column sight glass, and burner sight port safely from standoff distance.',
    'Capture insulation jacket and valve bonnet glands for steam plumes or staining.',
  ],
  gearbox: [
    'Capture oil sight glass, silica-gel breather (blue vs pink), and shaft oil seals.',
    'Photograph input coupling and mounting foot shims for fretting.',
  ],
};

export function getPhotoTipsForEquipment(type?: EquipmentType): string[] {
  if (!type || !PHOTO_TIPS_BY_TYPE[type]) {
    return [
      'Take one wide shot showing the overall machine housing and guard position.',
      'Take a close-up of seals, couplings, bearings, or heat/leak indicators.',
      'Photograph any gauge, pressure differential indicator, or controller fault code.',
    ];
  }
  return PHOTO_TIPS_BY_TYPE[type];
}

function getUploadsDir(): string {
  return process.env.VERCEL
    ? path.join('/tmp', 'equipsense-uploads')
    : path.resolve(process.cwd(), 'uploads');
}

function appendTimeline(c: MaintenanceCase, step: FlowStep, action: string, summary: string) {
  c.timeline = [
    ...c.timeline,
    {
      id: `EVT-${randomUUID().slice(0, 8)}`,
      step,
      action,
      summary,
      timestamp: new Date().toISOString(),
    },
  ];
}

export function markDownstreamStale(c: MaintenanceCase, editedStep: FlowStep): void {
  const idx = FLOW_STEPS.indexOf(editedStep);
  if (idx < 0) return;
  const stale = new Set(c.staleSteps || []);
  for (let i = idx + 1; i < FLOW_STEPS.length; i++) {
    const step = FLOW_STEPS[i];
    const hasData =
      (step === 'image' && c.images.length > 0) ||
      (step === 'diagnosis' && Boolean(c.diagnosis)) ||
      (step === 'schedule' && Boolean(c.schedule)) ||
      (step === 'parts' && c.parts.length > 0) ||
      (step === 'report' && Boolean(c.report));
    if (hasData) stale.add(step);
  }
  c.staleSteps = Array.from(stale);
}

function markStepCompleted(c: MaintenanceCase, step: FlowStep): void {
  const done = new Set(c.completedSteps || []);
  done.add(step);
  c.completedSteps = Array.from(done);
  c.staleSteps = (c.staleSteps || []).filter(s => s !== step);
}

async function resolveMachineDeterministic(
  transcript: string,
  allEquipment: Equipment[],
  explicitEquipmentId?: string,
): Promise<{
  equipment: Equipment | null;
  needsClarification: boolean;
  candidates: Equipment[];
}> {
  if (explicitEquipmentId) {
    const exact = allEquipment.find(e => e.id.toLowerCase() === explicitEquipmentId.trim().toLowerCase());
    if (exact) return { equipment: exact, needsClarification: false, candidates: [exact] };
  }

  const lower = transcript.toLowerCase();

  // 1. Direct ID or full-name match
  const directIdMatch = allEquipment.find(e => lower.includes(e.id.toLowerCase()));
  if (directIdMatch) {
    return { equipment: directIdMatch, needsClarification: false, candidates: [directIdMatch] };
  }
  const directNameMatch = allEquipment.find(e => {
    const shortCode = e.name.split(' ').pop()?.toLowerCase() || '';
    return lower.includes(e.name.toLowerCase()) || (shortCode.length >= 3 && /\d/.test(shortCode) && lower.includes(shortCode));
  });
  if (directNameMatch) {
    return { equipment: directNameMatch, needsClarification: false, candidates: [directNameMatch] };
  }

  // 2. Equipment type keyword match
  let matchedType: EquipmentType | null = null;
  for (const [eqType, kws] of Object.entries(TYPE_KEYWORDS) as [EquipmentType, string[]][]) {
    if (kws.some(kw => lower.includes(kw))) {
      matchedType = eqType;
      break;
    }
  }

  if (matchedType) {
    const ofType = allEquipment
      .filter(e => e.type === matchedType)
      .sort((a, b) => a.health_score - b.health_score);
    if (ofType.length === 1) {
      return { equipment: ofType[0], needsClarification: false, candidates: ofType };
    }
    if (ofType.length > 1) {
      // Prioritize highest-risk active unhealthy machine so "The compressor is making a loud noise and getting hot" continues seamlessly
      const highestRisk = ofType[0];
      if (highestRisk.status !== 'healthy') {
        return { equipment: highestRisk, needsClarification: false, candidates: ofType };
      }
      return { equipment: null, needsClarification: true, candidates: ofType };
    }
  }

  // 3. Unclear machine -> return top risk assets for interactive clarification cards
  return {
    equipment: null,
    needsClarification: true,
    candidates: [...allEquipment].sort((a, b) => a.health_score - b.health_score).slice(0, 6),
  };
}

function extractSymptomsDeterministic(transcript: string): {
  symptoms: string[];
  urgency: 'low' | 'medium' | 'high' | 'critical';
} {
  const patterns: [RegExp, string][] = [
    [/loud\s+noise|knock|squeal|grinding|noise|rattl/i, 'Abnormal mechanical noise'],
    [/hot|heat|overheat|warm|thermal|high temp/i, 'Overheating / elevated temperature'],
    [/vibrat|shaki|oscillat|unbalanc|wobbl/i, 'Excessive vibration'],
    [/leak|weep|drip|spill|oil mist|puddle/i, 'Fluid or seal leak'],
    [/press|droop|low flow|cavit|surge|stall/i, 'Pressure drop or flow instability'],
    [/trip|overload|breaker|spark|smoke|burn|smell/i, 'Electrical trip or thermal overload'],
    [/belt|slip|fray|misalign|track/i, 'Belt slip / misalignment'],
  ];

  const found = patterns.filter(([re]) => re.test(transcript)).map(([, label]) => label);
  const symptoms = found.length > 0 ? found : [transcript.trim().slice(0, 140)];

  let urgency: 'low' | 'medium' | 'high' | 'critical' = 'medium';
  if (/smoke|fire|spark|trip|seize|critical|emergency|shutdown|loud.*hot|hot.*loud/i.test(transcript) || found.length >= 2) {
    urgency = 'high';
  }
  if (/smoke|fire|explosion|pressure burst|seized|over 100/i.test(transcript)) {
    urgency = 'critical';
  }
  return { symptoms, urgency };
}

export async function createNewCase(user: PublicUser, opts?: { language?: 'en' | 'hi' | 'ta'; equipmentId?: string }): Promise<MaintenanceCase> {
  const now = new Date().toISOString();
  const id = `CASE-${randomUUID().slice(0, 6).toUpperCase()}`;

  let eqSummary: MaintenanceCase['equipment'] = null;
  if (opts?.equipmentId) {
    const found = await repo.findEquipment(opts.equipmentId);
    if (found) {
      eqSummary = {
        id: found.id,
        name: found.name,
        type: found.type,
        status: found.status,
        location: found.location,
      };
    }
  }

  const record: MaintenanceCase = {
    id,
    user_id: user.id,
    user_name: user.name,
    createdAt: now,
    updatedAt: now,
    status: 'open',
    currentStep: 'copilot',
    completedSteps: [],
    staleSteps: [],
    equipment: eqSummary,
    transcript: [],
    language: opts?.language || 'en',
    symptoms: [],
    urgency: 'medium',
    copilotAnswer: null,
    images: [],
    diagnosis: null,
    schedule: null,
    parts: [],
    partsConfirmed: false,
    purchaseRequestId: null,
    report: null,
    timeline: [
      {
        id: `EVT-${randomUUID().slice(0, 8)}`,
        step: 'copilot',
        action: 'CASE_CREATED',
        summary: eqSummary ? `Started guided maintenance flow for ${eqSummary.name} (${eqSummary.id}).` : 'Started guided maintenance flow.',
        timestamp: now,
      },
    ],
  };

  return repo.saveCase(record);
}

export async function extractCaseTranscript(
  caseRecord: MaintenanceCase,
  params: { transcript: string; language?: 'en' | 'hi' | 'ta'; equipmentId?: string },
  user: PublicUser,
): Promise<{
  case: MaintenanceCase;
  needsClarification: boolean;
  clarificationQuestion: string | null;
  candidates: Equipment[];
  mode: 'openai' | 'local-knowledge';
}> {
  const allEquipment = await repo.listEquipment();
  const language = params.language || caseRecord.language || 'en';
  const text = params.transcript.trim();

  let extractedEquipmentId: string | undefined = params.equipmentId;
  let symptoms: string[] = [];
  let urgency: 'low' | 'medium' | 'high' | 'critical' = 'medium';
  let extractMode: 'openai' | 'local-knowledge' = 'local-knowledge';

  // Attempt OpenAI strict JSON extraction (retry once on invalid JSON) if configured
  if (config.openai.isConfigured) {
    const ai = new OpenAI({ apiKey: config.openai.apiKey });
    const catalog = allEquipment.map(e => `${e.id}: ${e.name} (${e.type}, status=${e.status})`).join('\n');
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const resp = await ai.chat.completions.create({
          model: config.openai.textModel,
          messages: [
            {
              role: 'system',
              content:
                'Extract equipmentId (or null if unclear), symptoms (array of concise symptom strings), and urgency ("low"|"medium"|"high"|"critical") as strict JSON: {"equipmentId": string|null, "symptoms": string[], "urgency": "low"|"medium"|"high"|"critical"}. Pick equipmentId ONLY from the provided catalog.',
            },
            {
              role: 'user',
              content: `Catalog:\n${catalog}\n\nOperator utterance (${language}): "${text}"`,
            },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.1,
        });
        const raw = resp.choices[0]?.message?.content || '';
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.symptoms)) {
          if (typeof parsed.equipmentId === 'string' && !params.equipmentId) {
            extractedEquipmentId = parsed.equipmentId;
          }
          symptoms = parsed.symptoms.map(String).filter(Boolean).slice(0, 6);
          if (['low', 'medium', 'high', 'critical'].includes(parsed.urgency)) {
            urgency = parsed.urgency;
          }
          extractMode = 'openai';
          break;
        }
      } catch (err) {
        if (attempt === 1) {
          console.warn('[CaseExtract] OpenAI JSON failed twice, falling back to local extractor:', (err as Error)?.message);
        }
      }
    }
  }

  const detMachine = await resolveMachineDeterministic(text, allEquipment, extractedEquipmentId);
  if (symptoms.length === 0) {
    const detSym = extractSymptomsDeterministic(text);
    symptoms = detSym.symptoms;
    urgency = detSym.urgency;
  }

  const updated: MaintenanceCase = {
    ...caseRecord,
    language,
    status: 'in_progress',
    transcript: [
      ...caseRecord.transcript,
      { id: `TR-${randomUUID().slice(0, 8)}`, role: 'user', text, timestamp: new Date().toISOString() },
    ],
    symptoms: Array.from(new Set([...symptoms])).slice(0, 8),
    urgency,
  };

  if (detMachine.equipment) {
    const prevId = updated.equipment?.id;
    updated.equipment = {
      id: detMachine.equipment.id,
      name: detMachine.equipment.name,
      type: detMachine.equipment.type,
      status: detMachine.equipment.status,
      location: detMachine.equipment.location,
    };
    if (detMachine.equipment.status === 'critical') updated.urgency = 'critical';
    if (prevId && prevId !== updated.equipment.id) {
      markDownstreamStale(updated, 'copilot');
    }
  }

  // Ask grounded KB Copilot
  const copilotQuery = updated.equipment
    ? `${updated.equipment.name} (${updated.equipment.type}) — ${text}`
    : text;

  const copilotRes = await runCopilot({
    question: copilotQuery,
    equipmentId: updated.equipment?.id,
    language,
    userId: user.id,
  });

  const nextSuggestion = detMachine.needsClarification
    ? 'Which machine is this? Select one of the machine cards below.'
    : 'I need a photo of the fault area. Shall I open image inspection?';

  updated.copilotAnswer = {
    text: copilotRes.answer,
    steps: copilotRes.steps,
    warnings: copilotRes.warnings,
    citations: copilotRes.citations,
    confidence: copilotRes.confidence,
    mode: copilotRes.mode === 'openai' || extractMode === 'openai' ? 'openai' : 'local-knowledge',
    insufficientEvidence: copilotRes.insufficientEvidence,
    nextSuggestion,
  };

  updated.transcript.push({
    id: `TR-${randomUUID().slice(0, 8)}`,
    role: 'assistant',
    text: `${copilotRes.answer}\n\nNext suggestion: ${nextSuggestion}`,
    timestamp: new Date().toISOString(),
  });

  if (!detMachine.needsClarification && updated.equipment) {
    markStepCompleted(updated, 'copilot');
  }
  appendTimeline(
    updated,
    'copilot',
    'VOICE_EXTRACTED',
    updated.equipment
      ? `Identified ${updated.equipment.name} (${updated.equipment.id}); symptoms: ${updated.symptoms.join(', ')}.`
      : `Machine clarification needed ("Which machine is this?"); symptoms: ${updated.symptoms.join(', ')}.`,
  );

  const saved = await repo.saveCase(updated);
  return {
    case: saved,
    needsClarification: detMachine.needsClarification,
    clarificationQuestion: detMachine.needsClarification ? 'Which machine is this?' : null,
    candidates: detMachine.candidates,
    mode: updated.copilotAnswer.mode || 'local-knowledge',
  };
}

export async function diagnoseCase(
  caseRecord: MaintenanceCase,
  params: { checkedChecklistItems?: string[]; symptoms?: string },
): Promise<{ case: MaintenanceCase; photoTips: string[] }> {
  if (!caseRecord.equipment) {
    throw Object.assign(new Error('Select or identify a machine before running fault diagnosis.'), { status: 400 });
  }

  const eq = await repo.findEquipment(caseRecord.equipment.id);
  if (!eq) {
    throw Object.assign(new Error('Selected machine no longer exists.'), { status: 404 });
  }

  const combinedSymptoms = [
    params.symptoms || '',
    ...caseRecord.symptoms,
    ...caseRecord.images.map(i => i.notes).filter(Boolean),
    ...(params.checkedChecklistItems || []),
  ]
    .filter(Boolean)
    .join('; ');

  const query = `${eq.name} ${eq.type} ${combinedSymptoms || 'vibration heat leak bearing seal'}`;
  const retrieval = await retrieveKnowledge(query, eq.type, 5);
  const citations = extractCitations(retrieval.chunks);
  const warnings = extractSafetyWarnings(retrieval.chunks);

  let faults: CaseDiagnosisFault[] = [];
  let mode: 'openai-vision' | 'local-checklist' = 'local-checklist';
  let summary = '';

  const uploadsDir = getUploadsDir();
  const readableImages = caseRecord.images
    .map((im, idx) => {
      const filename = path.basename(im.url);
      const diskPath = path.join(uploadsDir, filename);
      return { im, idx, diskPath, exists: fs.existsSync(diskPath) };
    })
    .filter(x => x.exists);

  if (config.openai.isConfigured && readableImages.length > 0) {
    const ai = new OpenAI({ apiKey: config.openai.apiKey });
    const excerpts = retrieval.chunks
      .map((c, i) => `[S${i + 1}] ${c.docTitle} (${c.chunk.section}): ${c.chunk.content}`)
      .join('\n\n');

    const imageContents = readableImages.slice(0, 4).map(r => {
      const b64 = fs.readFileSync(r.diskPath).toString('base64');
      return {
        type: 'image_url' as const,
        image_url: { url: `data:${r.im.mime_type || 'image/jpeg'};base64,${b64}` },
      };
    });

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const resp = await ai.chat.completions.create({
          model: config.openai.textModel,
          messages: [
            {
              role: 'system',
              content:
                'You are EquipSense AI multimodal fault diagnosis assistant. Analyze photos + telemetry + symptoms + manuals and return strict JSON: {"faults":[{"name":string,"confidence":number,"evidence":string,"causes":string[],"actions":string[],"imageIndex":number}],"summary":string}. Put safety checks first in actions, never guess as 100% certain.',
            },
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: `Equipment telemetry: ${JSON.stringify(eq)}\nSymptoms & notes: ${combinedSymptoms}\nManual Excerpts:\n${excerpts}`,
                },
                ...imageContents,
              ],
            },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.15,
        });
        const parsed = JSON.parse(resp.choices[0]?.message?.content || '{}');
        if (Array.isArray(parsed.faults) && parsed.faults.length > 0) {
          faults = parsed.faults.slice(0, 4).map((f: any) => ({
            name: String(f.name || 'Probable Mechanical Fault'),
            confidence: Math.min(94, Math.max(30, Number(f.confidence) || 72)),
            evidence: String(f.evidence || 'Observed in uploaded photo and live telemetry [S1].'),
            causes: Array.isArray(f.causes) ? f.causes.map(String) : ['Wear or misalignment'],
            actions: Array.isArray(f.actions) ? f.actions.map(String) : ['Apply LOTO and inspect component per manual [S1].'],
            imageIndex: typeof f.imageIndex === 'number' ? f.imageIndex : 0,
          }));
          summary = String(parsed.summary || 'Multimodal vision and manual triage completed.') + ` ${VERIFICATION_FOOTER}`;
          mode = 'openai-vision';
          break;
        }
      } catch (err) {
        if (attempt === 1) {
          console.warn('[CaseDiagnose] OpenAI Vision failed twice, using local checklist triage:', (err as Error)?.message);
        }
      }
    }
  }

  const checklist = [
    `Abnormal heat, scorched paint, or >${eq.type === 'compressor' ? '95' : '75'}°C housing/cooler hot spot near ${eq.name} [S1]`,
    'Metallic grinding, bearing raceway spalling, or loose shaft/coupling fasteners [S1]',
    'Oil/coolant weeping, damaged gasket/seal lip, or saturated breather indicator [S1]',
    'Blocked intake/cooling fins, clogged filter ΔP indicator, or frayed/slipping drive belt [S1]',
  ];

  const checked = params.checkedChecklistItems || caseRecord.diagnosis?.checkedItems || [];
  const lower = `${combinedSymptoms} ${eq.status} ${checked.join(' ')}`.toLowerCase();

  if (faults.length === 0) {
    mode = 'local-checklist';
    const notePreview = caseRecord.images.map(im => im.notes).filter(Boolean).join('; ');
    const imgPrefix = caseRecord.images.length > 0
      ? `Photo #1 (${caseRecord.images.length} attached${notePreview ? `; note: "${notePreview}"` : ''}) + `
      : '';

    if (/heat|hot|temp|cooler|thermal|fins|clog/.test(lower) || eq.temperature_c >= 75) {
      faults.push({
        name: eq.type === 'compressor'
          ? 'Compressor Oil Cooler Fouling & Thermal Valve Restriction'
          : 'Cooling Restriction & Lubrication Thermal Breakdown',
        confidence: eq.temperature_c >= 90 || /noise.*hot|hot.*noise|clog|fins/.test(lower) ? 86 : 75,
        evidence: `${imgPrefix}Temperature telemetry ${eq.temperature_c}°C (high thermal load) + symptoms [S1]`,
        causes: [
          'Clogged oil cooler fins or internal thermostatic bypass valve stuck closed [S1]',
          'Low lubricant oil level or sheared viscosity film increasing friction heat [S1]',
        ],
        actions: [
          'Execute LOTO and allow pressurized oil/coolant circuit to cool to <45°C before opening [S1].',
          'Clean oil cooler exterior fins, check oil filter ΔP, and sample/replace oil & filter kit [S1].',
        ],
        imageIndex: 0,
      });
    }

    if (/noise|bearing|vibrat|grinding|spall|loud|knock/.test(lower) || eq.vibration_mm_s >= 4.5) {
      faults.push({
        name: eq.type === 'compressor'
          ? 'Airend / Drive Bearing Wear & Coupling Misalignment'
          : 'Rolling-Element Bearing Wear & Shaft Unbalance',
        confidence: eq.vibration_mm_s >= 7.1 || /noise|bearing/.test(lower) ? 82 : 71,
        evidence: `${imgPrefix}Vibration ${eq.vibration_mm_s} mm/s (watch >= 4.5 mm/s) + acoustic symptom [S1]`,
        causes: [
          'Inner/outer bearing raceway fatigue or starved bearing grease [S1]',
          'Motor-to-driven shaft misalignment or deteriorated elastomer coupling insert [S1]',
        ],
        actions: [
          'Lock out drive power and verify zero energy before guard removal [S1].',
          'Inspect bearing kit clearance, replace damaged coupling element, and laser-align shaft [S1].',
        ],
        imageIndex: 0,
      });
    }

    if (/leak|seal|oil|weep|gasket|press|cavitat|strain/.test(lower) || eq.pressure_bar < 4) {
      faults.push({
        name: 'Mechanical Seal Weeping / Suction Strainer Restriction',
        confidence: 68,
        evidence: `${imgPrefix}Pressure ${eq.pressure_bar} bar with fluid/seal indicators [S1]`,
        causes: [
          'Worn mechanical seal faces, hardened O-ring elastomer, or scored shaft sleeve [S1]',
          'Partially plugged suction strainer or air ingress [S1]',
        ],
        actions: [
          'Bleed stored pressure to 0.0 bar under LOTO before disturbing housings [S1].',
          'Inspect and replace mechanical seal / O-ring kit and clean suction strainer basket [S1].',
        ],
        imageIndex: 0,
      });
    }

    if (faults.length === 0) {
      faults.push({
        name: 'Early Mechanical Wear / Parameter Drift',
        confidence: 58,
        evidence: `${imgPrefix}Health score ${eq.health_score}/100, vibration ${eq.vibration_mm_s} mm/s, temp ${eq.temperature_c}°C [S1]`,
        causes: ['Progressive wear requiring tolerance verification against OEM manual [S1]'],
        actions: ['Isolate via LOTO, perform manual dimensional & lubrication inspection [S1].'],
        imageIndex: 0,
      });
    }

    faults.sort((a, b) => b.confidence - a.confidence);
    summary = `Local knowledge mode diagnostic triage completed (${checked.length} visual checklist item(s) checked). ${VERIFICATION_FOOTER}`;
  }

  const updated: MaintenanceCase = {
    ...caseRecord,
    equipment: { id: eq.id, name: eq.name, type: eq.type, status: eq.status, location: eq.location },
    diagnosis: {
      mode,
      faults,
      checklist,
      checkedItems: checked,
      warnings,
      citations,
      summary,
    },
    currentStep: 'diagnosis',
  };
  markStepCompleted(updated, 'diagnosis');
  if (updated.images.length === 0 && !updated.completedSteps.includes('image')) {
    markStepCompleted(updated, 'image');
  }
  markDownstreamStale(updated, 'diagnosis');
  appendTimeline(
    updated,
    'diagnosis',
    'FAULT_DIAGNOSED',
    `Diagnosed top fault "${faults[0]?.name}" (${faults[0]?.confidence}% confidence, mode: ${mode}).`,
  );

  const saved = await repo.saveCase(updated);
  return { case: saved, photoTips: getPhotoTipsForEquipment(eq.type) };
}

export async function computeCaseSchedule(caseRecord: MaintenanceCase): Promise<{
  case: MaintenanceCase;
  lotoSteps: string[];
  ppeItems: string[];
}> {
  if (!caseRecord.equipment) {
    throw Object.assign(new Error('Machine is required before computing schedule.'), { status: 400 });
  }
  const eq = await repo.findEquipment(caseRecord.equipment.id);
  if (!eq) {
    throw Object.assign(new Error('Machine not found.'), { status: 404 });
  }

  const [rul, parts] = await Promise.all([estimateRul(eq.id), repo.listParts()]);
  const compatibleParts = parts.filter(p => p.compatible_type === eq.type);
  const cost = calculateDowntimeCost(eq, compatibleParts);

  const topFault = caseRecord.diagnosis?.faults?.[0];
  const topConf = topFault?.confidence || 65;

  let urgency: 'low' | 'medium' | 'high' | 'critical' = caseRecord.urgency || 'medium';
  if (eq.status === 'critical' || eq.health_score <= 45 || (topConf >= 84 && eq.temperature_c >= 85)) {
    urgency = 'critical';
  } else if (eq.status === 'warning' || eq.health_score <= 75 || topConf >= 75) {
    urgency = 'high';
  }

  const daysOffset = urgency === 'critical' ? 1 : urgency === 'high' ? 3 : 7;
  const recommendedDate = new Date(Date.now() + daysOffset * 86400000).toISOString().slice(0, 10);

  const existingWo = caseRecord.schedule?.workOrderId
    ? await repo.findWorkOrder(caseRecord.schedule.workOrderId)
    : undefined;

  const updated: MaintenanceCase = {
    ...caseRecord,
    schedule: {
      conditionScore: eq.health_score,
      rul: rul.estimatedDaysRemaining,
      confidenceBand: rul.confidenceBand,
      recommendedDate: caseRecord.schedule?.recommendedDate || recommendedDate,
      urgency,
      workOrderId: existingWo?.id || caseRecord.schedule?.workOrderId || null,
      lotoSignedOff: existingWo?.safety_signed_off ?? caseRecord.schedule?.lotoSignedOff ?? false,
      safetyChecklistId: existingWo?.safety_checklist_id ?? caseRecord.schedule?.safetyChecklistId ?? null,
      downtimeComparison: {
        plannedCost: cost.plannedMaintenanceCost,
        unplannedCost: cost.unplannedFailureCost,
        netSavings: cost.netSavings,
      },
    },
  };

  const saved = await repo.saveCase(updated);
  return {
    case: saved,
    lotoSteps: [
      `Notify line operator and shut down ${eq.name} (${eq.id}) via normal HMI stop`,
      'Open main MCC electrical disconnect / isolation valve and apply personal LOTO padlock & danger tag',
      'Release stored hydraulic, pneumatic, or thermal energy and confirm 0.0 bar / <45°C',
      'Perform live-dead-live voltage test and try-start check verifying zero energy state',
    ],
    ppeItems: [
      'ANSI Z87.1 Safety Glasses with side shields',
      'Steel-toe puncture-resistant footwear',
      'Voltage-rated / thermal / oil-resistant protective gloves',
      'Hearing protection (>85 dBA plant zone)',
    ],
  };
}

export async function approveCaseSchedule(
  caseRecord: MaintenanceCase,
  params: {
    recommendedDate?: string;
    signLoto?: boolean;
    lotoSteps?: { step: string; verified: boolean }[];
    ppeItems?: { item: string; checked: boolean }[];
    zeroEnergyVerified?: boolean;
  },
  user: PublicUser,
) {
  if (!caseRecord.equipment) {
    throw Object.assign(new Error('Machine is required before creating a work order.'), { status: 400 });
  }
  const eq = await repo.findEquipment(caseRecord.equipment.id);
  if (!eq) {
    throw Object.assign(new Error('Machine not found.'), { status: 404 });
  }

  const schedInfo = caseRecord.schedule || (await computeCaseSchedule(caseRecord)).case.schedule!;
  const targetDate = params.recommendedDate || schedInfo.recommendedDate;
  const topFault = caseRecord.diagnosis?.faults?.[0];

  const { workOrder, steps } = await createScheduledWorkOrder({
    equipmentId: eq.id,
    title: topFault ? `${topFault.name} — ${eq.name}` : `Guided Maintenance — ${eq.name}`,
    details: `Created from Guided Flow Case ${caseRecord.id}. Target date ${targetDate}. Symptoms: ${caseRecord.symptoms.join(', ') || 'See case transcript'}.`,
    priority: schedInfo.urgency,
    createdBy: user.name,
    steps: topFault?.actions,
    faultCategory: topFault?.name || 'Guided Triage',
  });

  if (targetDate && workOrder.due_date !== targetDate) {
    await repo.saveWorkOrder({ ...workOrder, due_date: targetDate });
  }

  let checklist = null;
  let lotoSignedOff = false;

  if (params.signLoto) {
    const lotoSteps = params.lotoSteps || [];
    const ppeItems = params.ppeItems || [];
    const allLoto = lotoSteps.length > 0 && lotoSteps.every(s => s.verified);
    const allPpe = ppeItems.length > 0 && ppeItems.every(p => p.checked);
    if (!params.zeroEnergyVerified || !allLoto || !allPpe) {
      throw Object.assign(
        new Error('All LOTO isolation steps, PPE items, and zero-energy verification must be checked before signing LOTO.'),
        { status: 400 },
      );
    }
    const now = new Date().toISOString();
    checklist = await repo.saveSafetyChecklist({
      id: `SC-${randomUUID().slice(0, 8).toUpperCase()}`,
      equipment_id: eq.id,
      work_order_id: workOrder.id,
      checklist_type: 'loto',
      loto_steps: lotoSteps,
      ppe_items: ppeItems,
      hazards: ['Stored thermal/mechanical energy', 'Electrical supply'],
      zero_energy_verified: true,
      signed_by: user.name,
      signed_role: user.role,
      signed_at: now,
      created_at: now,
    });
    lotoSignedOff = true;
    await repo.saveWorkOrder({
      ...workOrder,
      due_date: targetDate,
      status: 'in_progress',
      safety_signed_off: true,
      safety_checklist_id: checklist.id,
    });
  }

  const updated: MaintenanceCase = {
    ...caseRecord,
    schedule: {
      ...schedInfo,
      recommendedDate: targetDate,
      workOrderId: workOrder.id,
      lotoSignedOff,
      safetyChecklistId: checklist?.id || null,
    },
  };
  markStepCompleted(updated, 'schedule');
  markDownstreamStale(updated, 'schedule');
  appendTimeline(
    updated,
    'schedule',
    'SCHEDULE_APPROVED',
    `Approved service for ${targetDate} and created Work Order ${workOrder.id}${lotoSignedOff ? ` (LOTO signed: ${checklist?.id})` : ''}.`,
  );

  const saved = await repo.saveCase(updated);
  return {
    case: saved,
    workOrder: await repo.findWorkOrder(workOrder.id),
    steps,
    safetyChecklist: checklist,
  };
}

function scorePartRelevance(part: SparePart, faultText: string): number {
  const nameLower = `${part.name} ${part.category} ${part.part_number}`.toLowerCase();
  let score = 1;
  if (/cool|heat|temp|thermal|oil|filter/.test(faultText) && /filter|oil|cool|thermostat|cartridge|lubric/.test(nameLower)) score += 6;
  if (/bearing|vibrat|noise|align|shaft|spindle/.test(faultText) && /bearing|coupling|belt|shaft|spindle/.test(nameLower)) score += 6;
  if (/seal|leak|press|strainer|cavitat|weep/.test(faultText) && /seal|o-ring|gasket|hose|valve|strainer/.test(nameLower)) score += 6;
  return score;
}

export async function computeCaseParts(caseRecord: MaintenanceCase): Promise<{
  case: MaintenanceCase;
  catalogParts: SparePart[];
  hasLeadTimeConflict: boolean;
  daysUntilSchedule: number;
  suggestion: string | null;
}> {
  if (!caseRecord.equipment) {
    throw Object.assign(new Error('Machine is required before loading spare parts.'), { status: 400 });
  }
  const eq = await repo.findEquipment(caseRecord.equipment.id);
  if (!eq) throw Object.assign(new Error('Machine not found.'), { status: 404 });

  const [allParts, eqParts] = await Promise.all([repo.listParts(), repo.listEquipmentParts(eq.id)]);
  const eqPartQtyMap = new Map(eqParts.map(ep => [ep.part_id, ep.quantity_per_service]));

  const recDateStr = caseRecord.schedule?.recommendedDate || new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const daysUntilSchedule = Math.max(
    1,
    Math.ceil((new Date(recDateStr).getTime() - Date.now()) / 86400000),
  );

  const compatible = allParts.filter(p => p.compatible_type === eq.type);
  const faultText = `${caseRecord.diagnosis?.faults.map(f => `${f.name} ${f.actions.join(' ')}`).join(' ') || ''} ${caseRecord.symptoms.join(' ')}`.toLowerCase();

  let partsList: CasePartRecord[];
  const useExisting = caseRecord.parts.length > 0 && !caseRecord.staleSteps.includes('parts');

  if (useExisting) {
    partsList = caseRecord.parts.map(cp => {
      const latest = allParts.find(p => p.id === cp.part_id);
      const stock = latest ? latest.stock : cp.stock;
      const lead = latest ? latest.lead_time_days : cp.leadTimeDays;
      return {
        ...cp,
        stock,
        leadTimeDays: lead,
        fitsSchedule: stock >= cp.qty || lead <= daysUntilSchedule,
      };
    });
  } else {
    const ranked = [...compatible]
      .sort((a, b) => scorePartRelevance(b, faultText) - scorePartRelevance(a, faultText))
      .slice(0, 4);

    partsList = ranked.map(p => {
      const qty = eqPartQtyMap.get(p.id) || 1;
      const fitsSchedule = p.stock >= qty || p.lead_time_days <= daysUntilSchedule;
      return {
        id: `CP-${randomUUID().slice(0, 6)}`,
        case_id: caseRecord.id,
        part_id: p.id,
        partNo: p.part_number,
        name: p.name,
        qty,
        stock: p.stock,
        cost: Number(p.unit_cost),
        leadTimeDays: p.lead_time_days,
        fitsSchedule,
        supplier: p.supplier,
        locationBin: p.location_bin,
        selected: true,
        poNumber: null,
      };
    });
  }

  const updated: MaintenanceCase = {
    ...caseRecord,
    parts: partsList,
  };
  await repo.saveCase(updated);

  const conflicting = partsList.filter(p => p.selected && !p.fitsSchedule);
  const maxLead = conflicting.reduce((m, p) => Math.max(m, p.leadTimeDays), 0);

  return {
    case: (await repo.findCaseById(updated.id))!,
    catalogParts: allParts,
    hasLeadTimeConflict: conflicting.length > 0,
    daysUntilSchedule,
    suggestion: conflicting.length > 0
      ? `Stock/lead-time warning: ${conflicting.map(p => `${p.partNo} (${p.leadTimeDays}d lead, stock ${p.stock})`).join(', ')} arrives after the ${daysUntilSchedule}d target window. Expedite shipping (+1–2d courier) or move service date to +${maxLead} days.`
      : null,
  };
}

export async function confirmCaseParts(
  caseRecord: MaintenanceCase,
  params: {
    parts: {
      id?: string;
      part_id: string;
      qty: number;
      selected?: boolean;
    }[];
    createPurchaseRequest?: boolean;
  },
  user: PublicUser,
) {
  const allParts = await repo.listParts();
  const partMap = new Map(allParts.map(p => [p.id, p]));
  const recDateStr = caseRecord.schedule?.recommendedDate || new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const daysUntilSchedule = Math.max(1, Math.ceil((new Date(recDateStr).getTime() - Date.now()) / 86400000));

  const nextParts: CasePartRecord[] = [];
  let purchaseRequestId = caseRecord.purchaseRequestId || null;

  if (params.createPurchaseRequest) {
    purchaseRequestId = purchaseRequestId || `PR-${randomUUID().slice(0, 6).toUpperCase()}`;
  }

  for (const item of params.parts) {
    const master = partMap.get(item.part_id);
    if (!master) continue;
    const qty = Math.max(1, Math.min(200, Math.round(item.qty)));
    const selected = item.selected !== false;
    const fitsSchedule = master.stock >= qty || master.lead_time_days <= daysUntilSchedule;
    const needsReorder = selected && (master.stock < qty || master.stock <= master.min_stock);
    const poNumber = params.createPurchaseRequest && needsReorder
      ? `PO-${randomUUID().slice(0, 6).toUpperCase()}`
      : null;

    if (poNumber) {
      await repo.logAudit({
        user_id: user.id,
        user_role: user.role,
        action: 'CASE_PART_PURCHASE_REQUEST',
        entity_type: 'part',
        entity_id: master.id,
        details: { caseId: caseRecord.id, poNumber, qty, workOrderId: caseRecord.schedule?.workOrderId || null },
      });
    }

    nextParts.push({
      id: item.id || `CP-${randomUUID().slice(0, 6)}`,
      case_id: caseRecord.id,
      part_id: master.id,
      partNo: master.part_number,
      name: master.name,
      qty,
      stock: master.stock,
      cost: Number(master.unit_cost),
      leadTimeDays: master.lead_time_days,
      fitsSchedule,
      supplier: master.supplier,
      locationBin: master.location_bin,
      selected,
      poNumber,
    });
  }

  await repo.replaceCaseParts(caseRecord.id, nextParts);

  const selectedParts = nextParts.filter(p => p.selected);
  const totalCost = Number(selectedParts.reduce((sum, p) => sum + p.cost * p.qty, 0).toFixed(2));

  // Link parts/PR to active work order details if one exists
  if (caseRecord.schedule?.workOrderId) {
    const wo = await repo.findWorkOrder(caseRecord.schedule.workOrderId);
    if (wo) {
      const partSummary = selectedParts.map(p => `${p.qty}x ${p.partNo}`).join(', ');
      await repo.saveWorkOrder({
        ...wo,
        details: `${wo.details.split('\nParts Linked:')[0]}\nParts Linked: ${partSummary}${purchaseRequestId ? ` (PR: ${purchaseRequestId})` : ''}`,
      });
    }
  }

  const fresh = (await repo.findCaseById(caseRecord.id))!;
  fresh.parts = nextParts;
  fresh.partsConfirmed = true;
  fresh.purchaseRequestId = purchaseRequestId;
  markStepCompleted(fresh, 'parts');
  markDownstreamStale(fresh, 'parts');
  appendTimeline(
    fresh,
    'parts',
    params.createPurchaseRequest ? 'PURCHASE_REQUEST_CREATED' : 'PARTS_CONFIRMED',
    `Confirmed ${selectedParts.length} spare part line(s) totaling $${totalCost.toFixed(2)}${purchaseRequestId ? ` under ${purchaseRequestId}` : ''}.`,
  );

  const saved = await repo.saveCase(fresh);
  return { case: saved, purchaseRequestId, totalCost };
}

export async function compileCaseReport(
  caseRecord: MaintenanceCase,
  user: PublicUser,
): Promise<{ case: MaintenanceCase; report: MaintenanceReport; pdfUrl: string; markdown: string }> {
  const eq = caseRecord.equipment ? await repo.findEquipment(caseRecord.equipment.id) : undefined;
  const partsSelected = caseRecord.parts.filter(p => p.selected);
  const totalPartsCost = partsSelected.reduce((sum, p) => sum + p.cost * p.qty, 0);
  const warnings = Array.from(
    new Set([
      ...(caseRecord.diagnosis?.warnings || []),
      ...(caseRecord.copilotAnswer?.warnings || []),
    ]),
  );
  const citations = caseRecord.diagnosis?.citations?.length
    ? caseRecord.diagnosis.citations
    : caseRecord.copilotAnswer?.citations || [];

  const transcriptLines = caseRecord.transcript
    .filter(t => t.role === 'user')
    .map(t => `- "${t.text}" (${t.timestamp.slice(0, 19).replace('T', ' ')})`)
    .join('\n') || '- No voice transcript recorded.';

  const photoLines = caseRecord.images.length
    ? caseRecord.images.map((im, i) => `- Photo #${i + 1} (${im.url}): ${im.notes || 'Inspection image attached'}`).join('\n')
    : '- No photos attached (checked via inspection checklist).';

  const diagnosisLines = caseRecord.diagnosis?.faults.length
    ? caseRecord.diagnosis.faults
        .map(
          (f, i) =>
            `${i + 1}. **${f.name}** (${f.confidence}% confidence)\n   - *Evidence:* ${f.evidence}\n   - *Causes:* ${f.causes.join('; ')}\n   - *Actions:* ${f.actions.join('; ')}`,
        )
        .join('\n')
    : '- Diagnosis step not executed.';

  const partsLines = partsSelected.length
    ? partsSelected
        .map(
          p =>
            `- **${p.partNo}** ${p.name} — Qty: ${p.qty} · Stock: ${p.stock} · Unit: $${p.cost.toFixed(2)} · Line Total: $${(p.cost * p.qty).toFixed(2)} · Lead: ${p.leadTimeDays}d (${p.fitsSchedule ? 'Fits schedule' : 'Exceeds schedule'})${p.poNumber ? ` · PR/PO: ${p.poNumber}` : ''}`,
        )
        .join('\n') + `\n- **Total Estimated Parts Cost:** $${totalPartsCost.toFixed(2)}`
    : '- No spare parts selected.';

  const content = [
    `# Guided Maintenance Case Report — ${caseRecord.id}`,
    `**Date:** ${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC · **Technician:** ${caseRecord.user_name || user.name} · **Case Status:** Completed`,
    '',
    '## 1. Machine Details (Sample Data)',
    eq
      ? `- **Asset:** ${eq.name} (${eq.id}) · Model ${eq.model} · Type \`${eq.type}\` · Location: ${eq.location}\n- **Condition:** ${eq.status.toUpperCase()} (${eq.health_score}/100) · Vibration ${eq.vibration_mm_s} mm/s · Temp ${eq.temperature_c}°C · Pressure ${eq.pressure_bar} bar`
      : `- **Asset:** ${caseRecord.equipment?.name || 'Unspecified Asset'}`,
    '',
    '## 2. Safety Warnings First',
    warnings.length
      ? warnings.map(w => `- ${w}`).join('\n')
      : '- Execute full Lockout / Tagout (LOTO) and verify zero mechanical/electrical/thermal energy before inspection.',
    '',
    '## 3. Voice Transcript & Reported Symptoms',
    `- **Extracted Symptoms:** ${caseRecord.symptoms.join(', ') || 'None recorded'}\n- **Urgency:** ${caseRecord.urgency.toUpperCase()}\n${transcriptLines}`,
    '',
    '## 4. Inspection Photos & Findings',
    photoLines,
    '',
    `## 5. Ranked Fault Diagnosis (${caseRecord.diagnosis?.mode === 'openai-vision' ? 'OpenAI Vision Mode' : 'Local Knowledge / Checklist Mode'})`,
    diagnosisLines,
    '',
    '## 6. Manual Citations',
    citations.length
      ? citations.map(c => `- [${c.id}] ${c.docTitle} — ${c.section}`).join('\n')
      : '- General site maintenance & LOTO procedures.',
    '',
    '## 7. Predictive Schedule & Work Order',
    caseRecord.schedule
      ? `- **Condition Score:** ${caseRecord.schedule.conditionScore}/100 · **Estimated RUL:** ~${caseRecord.schedule.rul} days · **Urgency:** ${caseRecord.schedule.urgency.toUpperCase()}\n- **Recommended Service Date:** ${caseRecord.schedule.recommendedDate}\n- **Work Order ID:** ${caseRecord.schedule.workOrderId || 'Pending approval'} · **LOTO Gate Signed:** ${caseRecord.schedule.lotoSignedOff ? `Yes (${caseRecord.schedule.safetyChecklistId})` : 'Pending'}\n${caseRecord.schedule.downtimeComparison ? `- **Downtime Economics:** Planned $${caseRecord.schedule.downtimeComparison.plannedCost} vs Unplanned Failure $${caseRecord.schedule.downtimeComparison.unplannedCost} (Est. Savings: $${caseRecord.schedule.downtimeComparison.netSavings})` : ''}`
      : '- Schedule step not completed.',
    '',
    '## 8. Spare Parts Bill of Materials',
    partsLines,
    caseRecord.purchaseRequestId ? `- **Purchase Request ID:** ${caseRecord.purchaseRequestId}` : null,
    '',
    '## 9. Sign-Off & Verification Block',
    `- **Technician:** ${caseRecord.user_name || user.name}   |   **Signature:** ________________________   |   **Date:** ${new Date().toISOString().slice(0, 10)}`,
    `- **Supervisor:** ________________________   |   **LOTO Verified By:** ${caseRecord.schedule?.lotoSignedOff ? user.name : 'Pending'}`,
    '',
    `> ${VERIFICATION_FOOTER}`,
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  const report: MaintenanceReport = {
    id: `RPT-${caseRecord.id}`,
    equipment_id: caseRecord.equipment?.id || null,
    equipment_name: caseRecord.equipment?.name || 'Plant Fleet',
    report_type: 'Guided Case Report',
    title: `Guided Maintenance Case ${caseRecord.id} — ${caseRecord.equipment?.name || 'Asset'}`,
    content,
    created_by: user.name,
    created_at: new Date().toISOString(),
  };

  await repo.saveReport(report);

  const pdfUrl = `/api/cases/${encodeURIComponent(caseRecord.id)}/report/pdf`;
  const markdownUrl = `/api/cases/${encodeURIComponent(caseRecord.id)}/report/markdown`;

  const updated: MaintenanceCase = {
    ...caseRecord,
    status: 'completed',
    currentStep: 'report',
    report: {
      id: report.id,
      url: pdfUrl,
      markdownUrl,
      title: report.title,
      createdAt: report.created_at,
    },
  };
  markStepCompleted(updated, 'report');
  appendTimeline(updated, 'report', 'REPORT_GENERATED', `Compiled Case Report ${report.id} (PDF & Markdown ready).`);

  const saved = await repo.saveCase(updated);
  return { case: saved, report, pdfUrl, markdown: content };
}

export async function renderCasePdf(caseRecord: MaintenanceCase): Promise<Buffer> {
  if (!caseRecord.report?.id) {
    throw Object.assign(new Error('Report has not been generated for this case yet.'), { status: 404 });
  }
  const rep = await repo.findReport(caseRecord.report.id);
  if (!rep) {
    throw Object.assign(new Error('Saved report record not found.'), { status: 404 });
  }
  return renderReportPdfBuffer(rep);
}
