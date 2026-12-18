import { useAppStore } from './store.js';

export interface Equipment {
  id: string;
  name: string;
  type: string;
  model: string;
  serial_number: string;
  location: string;
  status: 'healthy' | 'warning' | 'critical';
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

export interface Citation {
  id: string;
  docId: string;
  docTitle: string;
  section: string;
  anchor: string;
  chunkId?: string;
  score?: number;
}

export interface CopilotResponse {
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

export interface AlertItem {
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
  created_at: string;
  steps?: WorkOrderStep[];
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
}

export interface SparePart {
  id: string;
  part_number: string;
  name: string;
  compatible_type: string;
  category: string;
  stock: number;
  min_stock: number;
  unit_cost: number;
  lead_time_days: number;
  supplier: string;
  location_bin: string;
  reorderSuggested?: boolean;
  suggestedOrderQty?: number;
  reorderReason?: string | null;
  recommendation?: string;
  matchScore?: number;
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
    type: string;
    status?: string;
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

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = useAppStore.getState().token;
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    if (res.status === 401 && url !== '/api/auth/login') {
      useAppStore.getState().logout();
    }
    let msg = res.statusText;
    try {
      const json = await res.json();
      msg = json.error || json.message || msg;
    } catch {
      // keep statusText
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  // Health & Auth
  getHealth: () => request<any>('/api/health'),
  getDemoAccounts: () => request<{ accounts: any[] }>('/api/auth/demo-accounts'),
  login: (payload: { email?: string; password?: string; demoRole?: string }) =>
    request<{ token: string; user: any }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMe: () => request<any>('/api/auth/me'),

  // Dashboard & Equipment
  getDashboard: () => request<any>('/api/maintenance/dashboard'),
  getEquipmentList: () => request<{ equipment: Equipment[] }>('/api/maintenance/equipment'),
  getEquipmentDetail: (id: string) => request<any>(`/api/maintenance/equipment/${encodeURIComponent(id)}`),
  getRul: (id: string) => request<any>(`/api/maintenance/rul/${encodeURIComponent(id)}`),

  // Copilot (standard + SSE stream)
  askCopilot: (payload: { question: string; equipmentId?: string; sessionId?: string; language?: string }) =>
    request<CopilotResponse>('/api/maintenance/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  async streamCopilot(
    payload: { question: string; equipmentId?: string; sessionId?: string; language?: string },
    handlers: {
      onStatus?: (msg: string) => void;
      onCitations?: (data: any) => void;
      onToken?: (token: string) => void;
      onDone?: (resp: CopilotResponse) => void;
      onError?: (err: string) => void;
    },
  ): Promise<void> {
    const token = useAppStore.getState().token;
    const res = await fetch('/api/maintenance/chat/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok || !res.body) {
      if (res.status === 401) {
        useAppStore.getState().logout();
      }
      const text = await res.text();
      throw new Error(text || res.statusText);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split('\n\n');
      buffer = frames.pop() || '';

      for (const frame of frames) {
        const lines = frame.split('\n');
        const eventLine = lines.find(l => l.startsWith('event:'));
        const dataLine = lines.find(l => l.startsWith('data:'));
        if (!eventLine || !dataLine) continue;
        const event = eventLine.slice(6).trim();
        const data = JSON.parse(dataLine.slice(5).trim());
        if (event === 'status') handlers.onStatus?.(data.message);
        else if (event === 'citations') handlers.onCitations?.(data);
        else if (event === 'token') handlers.onToken?.(data.token);
        else if (event === 'done') handlers.onDone?.(data);
        else if (event === 'error') handlers.onError?.(data.error);
      }
    }
  },

  // Diagnosis & Vision
  runDiagnosis: (equipmentId: string, symptoms: string) =>
    request<any>('/api/maintenance/diagnosis', {
      method: 'POST',
      body: JSON.stringify({ equipmentId, symptoms }),
    }),
  inspectPhoto: (formData: FormData) =>
    request<any>('/api/maintenance/vision', { method: 'POST', body: formData }),

  // Schedule & Work Orders
  getSchedule: () => request<{ recommendations: any[] }>('/api/maintenance/schedule'),
  createWorkOrder: (payload: {
    equipmentId: string;
    title?: string;
    details?: string;
    priority?: string;
    steps?: string[];
    faultCategory?: string;
  }) =>
    request<{ workOrder: WorkOrder; steps: WorkOrderStep[]; suggestedParts: SparePart[] }>('/api/maintenance/schedule', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getWorkOrders: (equipmentId?: string) =>
    request<{ workOrders: WorkOrder[] }>(`/api/maintenance/work-orders${equipmentId ? `?equipmentId=${encodeURIComponent(equipmentId)}` : ''}`),
  updateWorkOrderStatus: (id: string, status: WorkOrder['status']) =>
    request<{ workOrder: WorkOrder }>(`/api/maintenance/work-orders/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  updateWorkOrderStep: (woId: string, stepId: string, completed: boolean) =>
    request<{ step: WorkOrderStep; steps: WorkOrderStep[] }>(
      `/api/maintenance/work-orders/${encodeURIComponent(woId)}/steps/${encodeURIComponent(stepId)}`,
      { method: 'PATCH', body: JSON.stringify({ completed }) },
    ),

  // Spares
  getSpares: (equipmentId?: string) =>
    request<{ recommendations: SparePart[]; reorderAlerts: SparePart[] }>(
      `/api/maintenance/spares${equipmentId ? `?equipmentId=${encodeURIComponent(equipmentId)}` : ''}`,
    ),
  reorderSpare: (partId: string, quantity: number) =>
    request<{ poNumber: string; part: SparePart; quantity: number; estimatedTotal: number; expectedLeadDays: number; status: string }>(
      `/api/maintenance/spares/${encodeURIComponent(partId)}/reorder`,
      { method: 'POST', body: JSON.stringify({ quantity }) },
    ),

  // Reports & PDF
  generateReport: (equipmentId: string, reportType: string) =>
    request<{ report: MaintenanceReport; mode: string }>('/api/maintenance/reports/generate', {
      method: 'POST',
      body: JSON.stringify({ equipmentId, reportType }),
    }),
  generateHandover: (notes: string) =>
    request<{ report: MaintenanceReport }>('/api/maintenance/reports/handover', {
      method: 'POST',
      body: JSON.stringify({ notes }),
    }),
  getReports: () => request<{ reports: MaintenanceReport[] }>('/api/maintenance/reports'),
  async downloadReportPdfBlob(report: MaintenanceReport): Promise<Blob> {
    const token = useAppStore.getState().token;
    const res = await fetch('/api/reports/pdf', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(report),
    });
    if (!res.ok) {
      if (res.status === 401) useAppStore.getState().logout();
      const text = await res.text();
      throw new Error(text || 'Failed to download PDF report');
    }
    return res.blob();
  },

  // Knowledge Library
  getKnowledgeDocs: (type?: string, equipmentType?: string) => {
    const qs = new URLSearchParams();
    if (type) qs.set('type', type);
    if (equipmentType) qs.set('equipmentType', equipmentType);
    return request<{ documents: any[]; total: number }>(`/api/knowledge/documents${qs.toString() ? `?${qs}` : ''}`);
  },
  getKnowledgeDoc: (id: string) => request<{ document: any; chunks: any[] }>(`/api/knowledge/documents/${encodeURIComponent(id)}`),
  searchKnowledge: (q: string, equipmentType?: string) => {
    const qs = new URLSearchParams({ q });
    if (equipmentType) qs.set('equipmentType', equipmentType);
    return request<any>(`/api/knowledge/search?${qs.toString()}`);
  },
  uploadKnowledgeDoc: (formData: FormData) =>
    request<any>('/api/knowledge/upload', { method: 'POST', body: formData }),

  // Telemetry & Alerts
  getTelemetryHistory: (equipmentId: string, limit = 60) =>
    request<{ equipment: Equipment; readings: any[] }>(`/api/telemetry/history/${encodeURIComponent(equipmentId)}?limit=${limit}`),
  simulateFault: (equipmentId: string, faultType = 'bearing_failure') =>
    request<any>('/api/telemetry/simulate-fault', {
      method: 'POST',
      body: JSON.stringify({ equipmentId, faultType }),
    }),
  resetTelemetry: (equipmentId: string) =>
    request<any>(`/api/telemetry/reset/${encodeURIComponent(equipmentId)}`, { method: 'POST' }),
  getAlerts: () => request<{ alerts: AlertItem[] }>('/api/alerts'),
  ackAlert: (id: string) => request<{ alert: AlertItem }>(`/api/alerts/${encodeURIComponent(id)}/acknowledge`, { method: 'POST' }),
  snoozeAlert: (id: string, minutes = 60) =>
    request<{ alert: AlertItem }>(`/api/alerts/${encodeURIComponent(id)}/snooze`, {
      method: 'POST',
      body: JSON.stringify({ minutes }),
    }),

  // Safety Checklists
  getSafetyChecklists: (equipmentId?: string) =>
    request<{ checklists: any[] }>(`/api/safety/checklists${equipmentId ? `?equipmentId=${encodeURIComponent(equipmentId)}` : ''}`),
  signSafetyChecklist: (payload: any) =>
    request<{ checklist: any }>('/api/safety/checklists', { method: 'POST', body: JSON.stringify(payload) }),

  // Feedback, AI Quality & Audit
  submitFeedback: (payload: {
    messageId?: string;
    sessionId?: string;
    question: string;
    equipmentId?: string;
    rating: 'up' | 'down';
    confidence: number;
    comment?: string;
  }) => request<any>('/api/feedback', { method: 'POST', body: JSON.stringify(payload) }),
  getAiQuality: () => request<any>('/api/analytics/ai-quality'),
  getAuditLogs: () => request<{ logs: any[] }>('/api/audit-logs'),
  getChatHistory: (sessionId: string) => request<{ sessionId: string; messages: any[] }>(`/api/maintenance/chat/sessions/${encodeURIComponent(sessionId)}`),

  // Voice options & server audio fallback
  getVoiceOptions: () => request<any>('/api/voice/options'),
  transcribeAudio: (formData: FormData) => request<any>('/api/voice/transcribe', { method: 'POST', body: formData }),

  // Guided Maintenance Cases
  listCases: () => request<{ cases: MaintenanceCase[] }>('/api/cases'),
  createCase: (payload?: { language?: string; equipmentId?: string }) =>
    request<{ case: MaintenanceCase; photoTips: string[] }>('/api/cases', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
  getCase: (id: string) =>
    request<{ case: MaintenanceCase; photoTips: string[] }>(`/api/cases/${encodeURIComponent(id)}`),
  patchCase: (id: string, payload: Record<string, unknown>) =>
    request<{ case: MaintenanceCase; photoTips: string[] }>(`/api/cases/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  extractCase: (id: string, payload: { transcript: string; language?: string; equipmentId?: string }) =>
    request<{
      case: MaintenanceCase;
      needsClarification: boolean;
      clarificationQuestion: string | null;
      candidates: Equipment[];
      mode: 'openai' | 'local-knowledge';
    }>(`/api/cases/${encodeURIComponent(id)}/extract`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  uploadCaseImages: (id: string, formData: FormData) =>
    request<{ case: MaintenanceCase; uploadedImages: CaseImageRecord[]; photoTips: string[] }>(
      `/api/cases/${encodeURIComponent(id)}/images`,
      { method: 'POST', body: formData },
    ),
  updateCaseImageNote: (id: string, imageId: string, notes: string) =>
    request<{ case: MaintenanceCase }>(
      `/api/cases/${encodeURIComponent(id)}/images/${encodeURIComponent(imageId)}`,
      { method: 'PATCH', body: JSON.stringify({ notes }) },
    ),
  deleteCaseImage: (id: string, imageId: string) =>
    request<{ case: MaintenanceCase }>(
      `/api/cases/${encodeURIComponent(id)}/images/${encodeURIComponent(imageId)}`,
      { method: 'DELETE' },
    ),
  diagnoseCase: (id: string, payload?: { checkedChecklistItems?: string[]; symptoms?: string }) =>
    request<{ case: MaintenanceCase; photoTips: string[] }>(
      `/api/cases/${encodeURIComponent(id)}/diagnose`,
      { method: 'POST', body: JSON.stringify(payload || {}) },
    ),
  getCaseSchedule: (id: string) =>
    request<{ case: MaintenanceCase; lotoSteps: string[]; ppeItems: string[] }>(
      `/api/cases/${encodeURIComponent(id)}/schedule`,
    ),
  approveCaseSchedule: (id: string, payload: Record<string, unknown>) =>
    request<{ case: MaintenanceCase; workOrder: WorkOrder; steps: WorkOrderStep[]; safetyChecklist: any }>(
      `/api/cases/${encodeURIComponent(id)}/schedule`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  getCaseParts: (id: string) =>
    request<{
      case: MaintenanceCase;
      catalogParts: SparePart[];
      hasLeadTimeConflict: boolean;
      daysUntilSchedule: number;
      suggestion: string | null;
    }>(`/api/cases/${encodeURIComponent(id)}/parts`),
  confirmCaseParts: (id: string, payload: { parts: { id?: string; part_id: string; qty: number; selected?: boolean }[]; createPurchaseRequest?: boolean }) =>
    request<{ case: MaintenanceCase; purchaseRequestId: string | null; totalCost: number }>(
      `/api/cases/${encodeURIComponent(id)}/parts`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  generateCaseReport: (id: string) =>
    request<{ case: MaintenanceCase; report: MaintenanceReport; pdfUrl: string; markdown: string }>(
      `/api/cases/${encodeURIComponent(id)}/report`,
      { method: 'POST' },
    ),
  async downloadCasePdfBlob(id: string): Promise<Blob> {
    const token = useAppStore.getState().token;
    const res = await fetch(`/api/cases/${encodeURIComponent(id)}/report/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      if (res.status === 401) useAppStore.getState().logout();
      throw new Error((await res.text()) || 'Failed to download Case PDF');
    }
    return res.blob();
  },
  async downloadCaseMarkdownBlob(id: string): Promise<Blob> {
    const token = useAppStore.getState().token;
    const res = await fetch(`/api/cases/${encodeURIComponent(id)}/report/markdown`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      if (res.status === 401) useAppStore.getState().logout();
      throw new Error((await res.text()) || 'Failed to download Case Markdown');
    }
    return res.blob();
  },
};
