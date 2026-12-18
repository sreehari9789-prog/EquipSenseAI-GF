export type UserRole = 'technician' | 'supervisor' | 'admin';

export type EquipmentType =
  | 'pump'
  | 'motor'
  | 'compressor'
  | 'cnc'
  | 'conveyor'
  | 'boiler'
  | 'hydraulic_press'
  | 'gearbox';

export type EquipmentStatus = 'healthy' | 'warning' | 'critical';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  department: string;
  created_at: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
}

export interface Equipment {
  id: string;
  name: string;
  type: EquipmentType;
  model: string;
  serial_number: string;
  location: string;
  status: EquipmentStatus;
  health_score: number;
  vibration_mm_s: number;
  temperature_c: number;
  pressure_bar: number;
  rpm: number;
  current_a: number;
  runtime_hours: number;
  hourly_downtime_cost: number;
  last_maintenance: string;
  next_maintenance: string;
  installed_at: string;
}

export interface TelemetryReading {
  id: string;
  equipment_id: string;
  vibration_mm_s: number;
  temperature_c: number;
  pressure_bar: number;
  rpm: number;
  current_a: number;
  health_score: number;
  is_anomaly: boolean;
  anomaly_score: number;
  recorded_at: string;
}

export interface AlertRecord {
  id: string;
  equipment_id: string;
  equipment_name?: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  metric_name: string;
  metric_value: number;
  threshold_value: number;
  z_score: number;
  ewma_value: number;
  recommended_doc_id: string | null;
  recommended_section: string | null;
  status: 'active' | 'acknowledged' | 'snoozed' | 'resolved';
  snoozed_until: string | null;
  acknowledged_by: string | null;
  created_at: string;
}

export interface WorkOrder {
  id: string;
  equipment_id: string;
  equipment_name?: string;
  title: string;
  details: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'scheduled' | 'in_progress' | 'completed';
  due_date: string;
  estimated_hours: number;
  assigned_to: string | null;
  safety_signed_off: boolean;
  safety_checklist_id: string | null;
  fault_category: string | null;
  created_by: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface WorkOrderStep {
  id: string;
  work_order_id: string;
  step_order: number;
  instruction: string;
  required_tools: string[];
  required_parts: string[];
  safety_note: string | null;
  completed: boolean;
  completed_by: string | null;
  completed_at: string | null;
}

export interface SparePart {
  id: string;
  part_number: string;
  name: string;
  compatible_type: EquipmentType;
  category: string;
  stock: number;
  min_stock: number;
  unit_cost: number;
  lead_time_days: number;
  supplier: string;
  location_bin: string;
}

export interface EquipmentPart {
  equipment_id: string;
  part_id: string;
  quantity_per_service: number;
  notes: string;
}

export interface KbDocument {
  id: string;
  title: string;
  doc_type: string;
  equipment_type: string;
  model: string;
  version: string;
  tags: string[];
  content_hash: string;
  raw_content: string;
  source_path: string;
  created_at: string;
  updated_at: string;
}

export interface KbChunk {
  id: string;
  doc_id: string;
  doc_title?: string;
  chunk_index: number;
  section: string;
  anchor: string;
  equipment_type: string;
  doc_type: string;
  token_count: number;
  content: string;
  embedding: number[] | null;
  created_at: string;
}

export interface ChatSession {
  id: string;
  user_id: string;
  equipment_id: string | null;
  language: string;
  created_at: string;
  updated_at: string;
}

export interface Citation {
  id: string;
  docId: string;
  docTitle: string;
  section: string;
  anchor: string;
  chunkId?: string;
  score?: number;
}

export interface CopilotStructuredResponse {
  answer: string;
  steps: string[];
  warnings: string[];
  citations: Citation[];
  confidence: number;
  followUps: string[];
  mode: 'openai' | 'local-knowledge';
  grounded: boolean;
  insufficientEvidence: boolean;
  sessionId?: string;
  messageId?: string;
}

export interface ChatMessageRecord {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  structured_json: CopilotStructuredResponse | null;
  citations_json: Citation[];
  confidence: number;
  mode: string;
  created_at: string;
}

export interface FeedbackRecord {
  id: string;
  message_id: string | null;
  session_id: string | null;
  user_id: string | null;
  question: string;
  equipment_id: string | null;
  rating: 'up' | 'down';
  confidence: number;
  comment: string | null;
  created_at: string;
}

export interface MaintenanceReport {
  id: string;
  equipment_id: string | null;
  equipment_name?: string;
  report_type: string;
  title: string;
  content: string;
  created_by: string | null;
  created_at: string;
}

export interface SafetyChecklist {
  id: string;
  equipment_id: string;
  work_order_id: string | null;
  checklist_type: 'loto' | 'pre_task' | 'confined_space' | 'hot_work';
  loto_steps: { step: string; verified: boolean }[];
  ppe_items: { item: string; checked: boolean }[];
  hazards: string[];
  zero_energy_verified: boolean;
  signed_by: string;
  signed_role: string;
  signed_at: string;
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  user_id: string | null;
  user_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  created_at: string;
}

export type FlowStep = 'copilot' | 'image' | 'diagnosis' | 'schedule' | 'parts' | 'report';
export type CaseStatus = 'open' | 'in_progress' | 'completed';

export interface CaseTranscriptEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export interface CaseImageRecord {
  id: string;
  case_id: string;
  url: string;
  thumb: string;
  notes: string;
  mime_type: string;
  size_bytes: number;
  uploaded_at: string;
}

export interface CaseDiagnosisFault {
  name: string;
  confidence: number;
  evidence: string;
  causes: string[];
  actions: string[];
  imageIndex?: number;
}

export interface CasePartRecord {
  id: string;
  case_id: string;
  part_id: string;
  partNo: string;
  name: string;
  qty: number;
  stock: number;
  cost: number;
  leadTimeDays: number;
  fitsSchedule: boolean;
  supplier?: string;
  locationBin?: string;
  selected: boolean;
  poNumber?: string | null;
}

export interface CaseTimelineEvent {
  id: string;
  step: FlowStep;
  action: string;
  summary: string;
  timestamp: string;
}

export interface MaintenanceCase {
  id: string;
  user_id: string;
  user_name?: string;
  createdAt: string;
  updatedAt: string;
  status: CaseStatus;
  currentStep: FlowStep;
  completedSteps: FlowStep[];
  staleSteps: FlowStep[];
  equipment: {
    id: string;
    name: string;
    type: EquipmentType;
    status?: EquipmentStatus;
    location?: string;
  } | null;
  transcript: CaseTranscriptEntry[];
  language: 'en' | 'hi' | 'ta';
  symptoms: string[];
  urgency: 'low' | 'medium' | 'high' | 'critical';
  copilotAnswer: {
    text: string;
    steps: string[];
    warnings: string[];
    citations: Citation[];
    confidence: number;
    mode?: 'openai' | 'local-knowledge';
    insufficientEvidence?: boolean;
    nextSuggestion?: string;
  } | null;
  images: CaseImageRecord[];
  diagnosis: {
    mode: 'openai-vision' | 'local-checklist';
    faults: CaseDiagnosisFault[];
    checklist?: string[];
    checkedItems?: string[];
    warnings: string[];
    citations: Citation[];
    summary?: string;
  } | null;
  schedule: {
    conditionScore: number;
    rul: number;
    confidenceBand?: { lowDays: number; highDays: number };
    recommendedDate: string;
    urgency: 'low' | 'medium' | 'high' | 'critical';
    workOrderId: string | null;
    lotoSignedOff?: boolean;
    safetyChecklistId?: string | null;
    downtimeComparison?: { plannedCost: number; unplannedCost: number; netSavings: number };
  } | null;
  parts: CasePartRecord[];
  partsConfirmed?: boolean;
  purchaseRequestId?: string | null;
  report: {
    id: string;
    url: string;
    markdownUrl?: string;
    title?: string;
    createdAt?: string;
  } | null;
  timeline: CaseTimelineEvent[];
}
