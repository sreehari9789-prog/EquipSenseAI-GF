import {
  AlertRecord,
  AuditLogEntry,
  ChatMessageRecord,
  ChatSession,
  Equipment,
  EquipmentPart,
  FeedbackRecord,
  KbChunk,
  KbDocument,
  MaintenanceReport,
  SafetyChecklist,
  SparePart,
  TelemetryReading,
  UserRecord,
  WorkOrder,
  WorkOrderStep,
} from '../types.js';

export const memoryStore = {
  users: new Map<string, UserRecord>(),
  equipment: new Map<string, Equipment>(),
  telemetryReadings: [] as TelemetryReading[],
  alerts: new Map<string, AlertRecord>(),
  workOrders: new Map<string, WorkOrder>(),
  workOrderSteps: new Map<string, WorkOrderStep[]>(),
  parts: new Map<string, SparePart>(),
  equipmentParts: [] as EquipmentPart[],
  kbDocuments: new Map<string, KbDocument>(),
  kbChunks: new Map<string, KbChunk>(),
  chatSessions: new Map<string, ChatSession>(),
  chatMessages: new Map<string, ChatMessageRecord[]>(),
  feedback: [] as FeedbackRecord[],
  reports: new Map<string, MaintenanceReport>(),
  safetyChecklists: new Map<string, SafetyChecklist>(),
  auditLog: [] as AuditLogEntry[],
};

export function clearMemoryStore(): void {
  memoryStore.users.clear();
  memoryStore.equipment.clear();
  memoryStore.telemetryReadings = [];
  memoryStore.alerts.clear();
  memoryStore.workOrders.clear();
  memoryStore.workOrderSteps.clear();
  memoryStore.parts.clear();
  memoryStore.equipmentParts = [];
  memoryStore.kbDocuments.clear();
  memoryStore.kbChunks.clear();
  memoryStore.chatSessions.clear();
  memoryStore.chatMessages.clear();
  memoryStore.feedback = [];
  memoryStore.reports.clear();
  memoryStore.safetyChecklists.clear();
  memoryStore.auditLog = [];
}
