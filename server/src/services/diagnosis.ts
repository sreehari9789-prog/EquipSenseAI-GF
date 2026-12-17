import fs from 'fs';
import OpenAI from 'openai';
import { config } from '../config.js';
import { repo } from '../db/repository.js';
import { retrieveKnowledge } from '../knowledge/retriever.js';
import { extractCitations, extractSafetyWarnings, VERIFICATION_FOOTER } from '../knowledge/guardrails.js';
import { Citation, Equipment } from '../types.js';

export interface DiagnosisCause {
  cause: string;
  confidencePct: number;
  evidence: string;
  recommendedCheck: string;
}

export interface DiagnosisResult {
  equipment: Equipment;
  diagnosis: string;
  likelySeverity: Equipment['status'];
  confidence: string;
  warnings: string[];
  rankedCauses: DiagnosisCause[];
  sources: { id: string; docId: string; title: string; section: string; anchor: string }[];
  citations: Citation[];
  mode: 'openai' | 'local-knowledge';
}

export async function diagnoseEquipmentFault(equipmentId: string, symptoms: string): Promise<DiagnosisResult> {
  const equipment = await repo.findEquipment(equipmentId);
  if (!equipment) {
    throw Object.assign(new Error('Equipment was not found'), { status: 404 });
  }

  const retrieval = await retrieveKnowledge(`${equipment.name} ${equipment.type} ${symptoms}`, equipment.type, 5);
  const citations = extractCitations(retrieval.chunks);
  const warnings = extractSafetyWarnings(retrieval.chunks);
  const sources = citations.map(c => ({
    id: c.docId,
    docId: c.docId,
    title: c.docTitle,
    section: c.section,
    anchor: c.anchor,
  }));

  const lowerSym = `${symptoms} ${equipment.status}`.toLowerCase();
  const rankedCauses: DiagnosisCause[] = [];

  if (/vibrat|bearing|noise|runout|spindle|chatter/.test(lowerSym) || equipment.vibration_mm_s >= 4.5) {
    rankedCauses.push({
      cause: 'Rolling-element bearing wear, shaft misalignment, or rotor/tool unbalance',
      confidencePct: equipment.vibration_mm_s >= 7.1 ? 86 : 74,
      evidence: `Measured RMS vibration ${equipment.vibration_mm_s} mm/s (watch threshold 4.5 mm/s) [S1]`,
      recommendedCheck: 'Verify coupling/spindle alignment, inspect bearing raceway condition after LOTO, and check mounting torque.',
    });
  }
  if (/heat|temp|hot|overheat|cooler|thermal/.test(lowerSym) || equipment.temperature_c >= 75) {
    rankedCauses.push({
      cause: 'Cooling restriction, clogged filter bypass, or lubrication degradation',
      confidencePct: equipment.temperature_c >= 85 ? 88 : 72,
      evidence: `Measured temperature ${equipment.temperature_c}°C against operating limits [S1]`,
      recommendedCheck: 'Inspect oil cooler fins, filter differential pressure, thermostatic valve, and fluid level after depressurization.',
    });
  }
  if (/press|leak|seal|cavitat|suction|droop/.test(lowerSym)) {
    rankedCauses.push({
      cause: 'Seal weeping, relief valve bypass, or suction cavitation restriction',
      confidencePct: 69,
      evidence: `Pressure telemetry ${equipment.pressure_bar} bar with reported fluid/pressure symptoms [S1]`,
      recommendedCheck: 'Check suction strainer ΔP, relief valve return heat, and mechanical/rod seal integrity under LOTO.',
    });
  }
  if (rankedCauses.length === 0) {
    rankedCauses.push({
      cause: 'Early mechanical or process parameter drift requiring baseline comparison',
      confidencePct: 58,
      evidence: `Health score ${equipment.health_score}/100, vibration ${equipment.vibration_mm_s} mm/s, temp ${equipment.temperature_c}°C`,
      recommendedCheck: 'Compare live readings against OEM manual operating table and inspect during next planned stop.',
    });
  }
  rankedCauses.sort((a, b) => b.confidencePct - a.confidencePct);

  let diagnosisMd = [
    `## Fault Triage — ${equipment.name} (${equipment.id})`,
    `**Safety Warnings First:**\n${warnings.map(w => `- ${w}`).join('\n')}`,
    `**Live Telemetry Snapshot (Sample Data):** Status \`${equipment.status}\` · Health ${equipment.health_score}/100 · Vibration ${equipment.vibration_mm_s} mm/s · Temperature ${equipment.temperature_c}°C · Pressure ${equipment.pressure_bar} bar`,
    `**Reported Symptoms:** ${symptoms}`,
    `**Ranked Probable Causes:**\n${rankedCauses.map((c, i) => `${i + 1}. **${c.cause}** (${c.confidencePct}% triage confidence)\n   - *Evidence:* ${c.evidence}\n   - *Safe Check:* ${c.recommendedCheck}`).join('\n')}`,
    `**Referenced Manual Excerpts:** ${citations.map(c => `[${c.id}] ${c.docTitle} — ${c.section}`).join('; ') || 'General site safety policy'}`,
    `> ${VERIFICATION_FOOTER}`,
  ].join('\n\n');

  let mode: 'openai' | 'local-knowledge' = 'local-knowledge';

  if (config.openai.isConfigured && retrieval.chunks.length > 0) {
    try {
      const ai = new OpenAI({ apiKey: config.openai.apiKey });
      const excerpts = retrieval.chunks
        .map((c, idx) => `[S${idx + 1}] ${c.docTitle} (${c.chunk.section}): ${c.chunk.content}`)
        .join('\n\n');
      const resp = await ai.chat.completions.create({
        model: config.openai.textModel,
        messages: [
          {
            role: 'system',
            content:
              'You are EquipSense AI fault triage assistant. Put safety warnings FIRST. Use ONLY the provided equipment telemetry and manual excerpts, cite [S1], [S2], label causes as hypotheses, and end with qualified-personnel verification.',
          },
          {
            role: 'user',
            content: `Equipment: ${JSON.stringify(equipment)}\nSymptoms: ${symptoms}\nManual Excerpts:\n${excerpts}`,
          },
        ],
        temperature: 0.2,
      });
      const text = resp.choices[0]?.message?.content?.trim();
      if (text && /\[S\d+\]/.test(text)) {
        diagnosisMd = text;
        mode = 'openai';
      }
    } catch (err) {
      console.warn('[Diagnosis] OpenAI failed, using local triage:', (err as Error)?.message);
    }
  }

  return {
    equipment,
    diagnosis: diagnosisMd,
    likelySeverity: equipment.status,
    confidence: mode === 'openai' ? 'AI-assisted grounded triage; verify on equipment' : 'Local knowledge triage; verify on equipment',
    warnings,
    rankedCauses,
    sources,
    citations,
    mode,
  };
}

export async function inspectFaultPhoto(
  equipmentId: string,
  filePath: string | null,
  mimeType: string | null,
  notes: string,
): Promise<{
  equipment: Equipment;
  mode: 'openai-vision' | 'local-checklist';
  visualFindings: string[];
  checklist: string[];
  warnings: string[];
  citations: Citation[];
  summary: string;
}> {
  const equipment = await repo.findEquipment(equipmentId);
  if (!equipment) {
    throw Object.assign(new Error('Equipment was not found'), { status: 404 });
  }

  const query = `${equipment.type} ${notes || 'leak wear corrosion seal belt bearing inspection'}`;
  const retrieval = await retrieveKnowledge(query, equipment.type, 4);
  const citations = extractCitations(retrieval.chunks);
  const warnings = extractSafetyWarnings(retrieval.chunks);

  if (config.openai.isConfigured && filePath && mimeType && fs.existsSync(filePath)) {
    try {
      const ai = new OpenAI({ apiKey: config.openai.apiKey });
      const base64 = fs.readFileSync(filePath).toString('base64');
      const resp = await ai.chat.completions.create({
        model: config.openai.textModel,
        messages: [
          {
            role: 'system',
            content:
              'You are an industrial maintenance visual inspection assistant. Describe only visible mechanical issues (leaks, belt fraying, corrosion, overheating discoloration, misalignment) and return strict JSON: { "visualFindings": string[], "summary": string }.',
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: `Inspect photo of ${equipment.name} (${equipment.type}). Technician notes: ${notes || 'None'}` },
              { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64}` } },
            ],
          },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1,
      });
      const parsed = JSON.parse(resp.choices[0]?.message?.content || '{}');
      return {
        equipment,
        mode: 'openai-vision',
        visualFindings: Array.isArray(parsed.visualFindings) ? parsed.visualFindings : ['Photo analyzed via vision model.'],
        checklist: retrieval.chunks.map((c, i) => `Check ${c.chunk.section} per ${c.docTitle} [S${i + 1}]`),
        warnings,
        citations,
        summary: `${parsed.summary || 'Visual inspection complete.'}\n\n${VERIFICATION_FOOTER}`,
      };
    } catch (err) {
      console.warn('[Vision] OpenAI Vision failed, falling back to guided checklist:', (err as Error)?.message);
    }
  }

  return {
    equipment,
    mode: 'local-checklist',
    visualFindings: [
      filePath
        ? 'Photo uploaded and logged. Local knowledge mode is active (no OpenAI Vision key configured) — complete the guided manual inspection checklist below.'
        : 'Guided visual fault inspection checklist generated from OEM manuals.',
    ],
    checklist: [
      `Verify fluid weeping, seal staining, or oil mist around ${equipment.name} housings (use cardboard/mirror on pressurized hydraulics—never hands) [S1].`,
      'Inspect drive belts, elastomer couplings, or hoses for cracking, glazing, or chafing [S1].',
      'Check fasteners, guard mounts, and breathers (blue = dry, pink = saturated) for looseness or corrosion [S1].',
      'Compare IR surface temperature and vibration readings against operating limits before restarting [S1].',
    ],
    warnings,
    citations,
    summary: `Local guided inspection checklist ready for ${equipment.name}. ${VERIFICATION_FOOTER}`,
  };
}
