import { RowDataPacket } from 'mysql2/promise';
import { randomUUID } from 'crypto';
import { pool, mysqlReady } from './pool.js';
import { memoryStore } from './memoryStore.js';
import {
  AlertRecord,
  AuditLogEntry,
  CaseImageRecord,
  CasePartRecord,
  ChatMessageRecord,
  ChatSession,
  Equipment,
  EquipmentPart,
  FeedbackRecord,
  KbChunk,
  KbDocument,
  MaintenanceCase,
  MaintenanceReport,
  SafetyChecklist,
  SparePart,
  TelemetryReading,
  UserRecord,
  WorkOrder,
  WorkOrderStep,
} from '../types.js';

function toMysqlDateTime(iso: string): string {
  return iso.replace('T', ' ').replace('Z', '').slice(0, 19);
}

export const repo = {
  // ---- USERS ----
  async findUserByEmail(email: string): Promise<UserRecord | undefined> {
    if (!mysqlReady) {
      return Array.from(memoryStore.users.values()).find(u => u.email.toLowerCase() === email.toLowerCase());
    }
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id, name, email, password_hash, role, department, created_at FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1',
      [email],
    );
    return rows[0] as UserRecord | undefined;
  },

  async findUserById(id: string): Promise<UserRecord | undefined> {
    if (!mysqlReady) return memoryStore.users.get(id);
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id, name, email, password_hash, role, department, created_at FROM users WHERE id = ? LIMIT 1',
      [id],
    );
    return rows[0] as UserRecord | undefined;
  },

  async listUsers(): Promise<Omit<UserRecord, 'password_hash'>[]> {
    if (!mysqlReady) {
      return Array.from(memoryStore.users.values()).map(({ password_hash: _p, ...u }) => u);
    }
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id, name, email, role, department, created_at FROM users ORDER BY created_at ASC',
    );
    return rows as Omit<UserRecord, 'password_hash'>[];
  },

  async upsertUser(user: UserRecord): Promise<void> {
    memoryStore.users.set(user.id, user);
    if (!mysqlReady) return;
    await pool.query(
      `INSERT INTO users (id, name, email, password_hash, role, department, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), role = VALUES(role), department = VALUES(department)`,
      [user.id, user.name, user.email, user.password_hash, user.role, user.department, toMysqlDateTime(user.created_at)],
    );
  },

  // ---- EQUIPMENT ----
  async listEquipment(): Promise<Equipment[]> {
    if (!mysqlReady) {
      return Array.from(memoryStore.equipment.values()).sort((a, b) => a.health_score - b.health_score);
    }
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM equipment ORDER BY health_score ASC, id ASC');
    return rows as Equipment[];
  },

  async findEquipment(id: string): Promise<Equipment | undefined> {
    if (!mysqlReady) return memoryStore.equipment.get(id);
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM equipment WHERE id = ? LIMIT 1', [id]);
    return rows[0] as Equipment | undefined;
  },

  async upsertEquipment(eq: Equipment): Promise<void> {
    memoryStore.equipment.set(eq.id, { ...eq });
    if (!mysqlReady) return;
    await pool.query(
      `INSERT INTO equipment (
        id, name, type, model, serial_number, location, status, health_score,
        vibration_mm_s, temperature_c, pressure_bar, rpm, current_a, runtime_hours,
        hourly_downtime_cost, last_maintenance, next_maintenance, installed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        status = VALUES(status), health_score = VALUES(health_score),
        vibration_mm_s = VALUES(vibration_mm_s), temperature_c = VALUES(temperature_c),
        pressure_bar = VALUES(pressure_bar), rpm = VALUES(rpm), current_a = VALUES(current_a),
        runtime_hours = VALUES(runtime_hours)`,
      [
        eq.id, eq.name, eq.type, eq.model, eq.serial_number, eq.location, eq.status, eq.health_score,
        eq.vibration_mm_s, eq.temperature_c, eq.pressure_bar, eq.rpm, eq.current_a, eq.runtime_hours,
        eq.hourly_downtime_cost, eq.last_maintenance, eq.next_maintenance, eq.installed_at,
      ],
    );
  },

  async updateEquipmentLiveMetrics(
    id: string,
    patch: Pick<Equipment, 'status' | 'health_score' | 'vibration_mm_s' | 'temperature_c' | 'pressure_bar' | 'rpm' | 'current_a'>,
  ): Promise<void> {
    const existing = memoryStore.equipment.get(id);
    if (existing) {
      memoryStore.equipment.set(id, { ...existing, ...patch });
    }
    if (!mysqlReady) return;
    await pool.query(
      `UPDATE equipment SET status = ?, health_score = ?, vibration_mm_s = ?, temperature_c = ?, pressure_bar = ?, rpm = ?, current_a = ? WHERE id = ?`,
      [patch.status, patch.health_score, patch.vibration_mm_s, patch.temperature_c, patch.pressure_bar, patch.rpm, patch.current_a, id],
    );
  },

  // ---- TELEMETRY ----
  async insertTelemetryBulk(readings: TelemetryReading[]): Promise<void> {
    memoryStore.telemetryReadings.push(...readings);
    if (!mysqlReady || readings.length === 0) return;
    const chunkSize = 200;
    for (let i = 0; i < readings.length; i += chunkSize) {
      const slice = readings.slice(i, i + chunkSize);
      const placeholders = slice.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
      const values = slice.flatMap(r => [
        r.id, r.equipment_id, r.vibration_mm_s, r.temperature_c, r.pressure_bar,
        r.rpm, r.current_a, r.health_score, r.is_anomaly ? 1 : 0, r.anomaly_score, toMysqlDateTime(r.recorded_at),
      ]);
      await pool.query(
        `INSERT IGNORE INTO telemetry_readings (id, equipment_id, vibration_mm_s, temperature_c, pressure_bar, rpm, current_a, health_score, is_anomaly, anomaly_score, recorded_at) VALUES ${placeholders}`,
        values,
      );
    }
  },

  async appendTelemetry(reading: TelemetryReading): Promise<void> {
    memoryStore.telemetryReadings.push(reading);
    if (memoryStore.telemetryReadings.length > 5000) {
      memoryStore.telemetryReadings = memoryStore.telemetryReadings.slice(-4000);
    }
    if (!mysqlReady) return;
    await pool.query(
      `INSERT INTO telemetry_readings (id, equipment_id, vibration_mm_s, temperature_c, pressure_bar, rpm, current_a, health_score, is_anomaly, anomaly_score, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        reading.id, reading.equipment_id, reading.vibration_mm_s, reading.temperature_c, reading.pressure_bar,
        reading.rpm, reading.current_a, reading.health_score, reading.is_anomaly ? 1 : 0, reading.anomaly_score,
        toMysqlDateTime(reading.recorded_at),
      ],
    );
  },

  async getTelemetryHistory(equipmentId: string, limit = 120): Promise<TelemetryReading[]> {
    if (!mysqlReady) {
      return memoryStore.telemetryReadings
        .filter(r => r.equipment_id === equipmentId)
        .slice(-limit);
    }
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT id, equipment_id, vibration_mm_s, temperature_c, pressure_bar, rpm, current_a, health_score,
              is_anomaly = 1 AS is_anomaly, anomaly_score, recorded_at
       FROM telemetry_readings WHERE equipment_id = ? ORDER BY recorded_at DESC LIMIT ?`,
      [equipmentId, limit],
    );
    return (rows as TelemetryReading[]).reverse();
  },

  // ---- ALERTS ----
  async listAlerts(): Promise<AlertRecord[]> {
    const eqMap = new Map((await this.listEquipment()).map(e => [e.id, e.name]));
    if (!mysqlReady) {
      return Array.from(memoryStore.alerts.values())
        .map(a => ({ ...a, equipment_name: eqMap.get(a.equipment_id) || a.equipment_id }))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT a.*, e.name AS equipment_name FROM alerts a LEFT JOIN equipment e ON e.id = a.equipment_id ORDER BY a.created_at DESC LIMIT 100`,
    );
    return rows as AlertRecord[];
  },

  async upsertAlert(alert: AlertRecord): Promise<void> {
    memoryStore.alerts.set(alert.id, alert);
    if (!mysqlReady) return;
    await pool.query(
      `INSERT INTO alerts (id, equipment_id, severity, title, message, metric_name, metric_value, threshold_value, z_score, ewma_value, recommended_doc_id, recommended_section, status, snoozed_until, acknowledged_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status), snoozed_until = VALUES(snoozed_until), acknowledged_by = VALUES(acknowledged_by)`,
      [
        alert.id, alert.equipment_id, alert.severity, alert.title, alert.message, alert.metric_name,
        alert.metric_value, alert.threshold_value, alert.z_score, alert.ewma_value, alert.recommended_doc_id,
        alert.recommended_section, alert.status, alert.snoozed_until ? toMysqlDateTime(alert.snoozed_until) : null,
        alert.acknowledged_by, toMysqlDateTime(alert.created_at),
      ],
    );
  },

  async updateAlertStatus(id: string, status: AlertRecord['status'], acknowledgedBy: string | null, snoozedUntil: string | null): Promise<AlertRecord | undefined> {
    const mem = memoryStore.alerts.get(id);
    if (mem) {
      const updated = { ...mem, status, acknowledged_by: acknowledgedBy ?? mem.acknowledged_by, snoozed_until: snoozedUntil };
      memoryStore.alerts.set(id, updated);
    }
    if (!mysqlReady) return memoryStore.alerts.get(id);
    await pool.query(
      'UPDATE alerts SET status = ?, acknowledged_by = COALESCE(?, acknowledged_by), snoozed_until = ? WHERE id = ?',
      [status, acknowledgedBy, snoozedUntil ? toMysqlDateTime(snoozedUntil) : null, id],
    );
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM alerts WHERE id = ? LIMIT 1', [id]);
    return rows[0] as AlertRecord | undefined;
  },

  // ---- WORK ORDERS & STEPS ----
  async listWorkOrders(equipmentId?: string): Promise<WorkOrder[]> {
    const eqMap = new Map((await this.listEquipment()).map(e => [e.id, e.name]));
    if (!mysqlReady) {
      return Array.from(memoryStore.workOrders.values())
        .filter(w => !equipmentId || w.equipment_id === equipmentId)
        .map(w => ({ ...w, equipment_name: eqMap.get(w.equipment_id) || w.equipment_id }))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    const [rows] = equipmentId
      ? await pool.query<RowDataPacket[]>(
          `SELECT w.*, e.name AS equipment_name FROM work_orders w LEFT JOIN equipment e ON e.id = w.equipment_id WHERE w.equipment_id = ? ORDER BY w.created_at DESC`,
          [equipmentId],
        )
      : await pool.query<RowDataPacket[]>(
          `SELECT w.*, e.name AS equipment_name FROM work_orders w LEFT JOIN equipment e ON e.id = w.equipment_id ORDER BY w.created_at DESC`,
        );
    return (rows as any[]).map(r => ({ ...r, safety_signed_off: Boolean(r.safety_signed_off) }));
  },

  async findWorkOrder(id: string): Promise<WorkOrder | undefined> {
    if (!mysqlReady) return memoryStore.workOrders.get(id);
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM work_orders WHERE id = ? LIMIT 1', [id]);
    if (!rows[0]) return undefined;
    return { ...(rows[0] as any), safety_signed_off: Boolean(rows[0].safety_signed_off) };
  },

  async saveWorkOrder(wo: WorkOrder): Promise<WorkOrder> {
    const eq = await this.findEquipment(wo.equipment_id);
    const full: WorkOrder = { ...wo, equipment_name: eq?.name || wo.equipment_id };
    memoryStore.workOrders.set(wo.id, full);
    if (!mysqlReady) return full;
    await pool.query(
      `INSERT INTO work_orders (id, equipment_id, title, details, priority, status, due_date, estimated_hours, assigned_to, safety_signed_off, safety_checklist_id, fault_category, created_by, completed_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         status = VALUES(status), safety_signed_off = VALUES(safety_signed_off),
         safety_checklist_id = VALUES(safety_checklist_id), completed_at = VALUES(completed_at)`,
      [
        wo.id, wo.equipment_id, wo.title, wo.details, wo.priority, wo.status, wo.due_date,
        wo.estimated_hours, wo.assigned_to, wo.safety_signed_off ? 1 : 0, wo.safety_checklist_id,
        wo.fault_category, wo.created_by, wo.completed_at ? toMysqlDateTime(wo.completed_at) : null,
        toMysqlDateTime(wo.created_at),
      ],
    );
    return full;
  },

  async getWorkOrderSteps(workOrderId: string): Promise<WorkOrderStep[]> {
    if (!mysqlReady) return memoryStore.workOrderSteps.get(workOrderId) || [];
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT * FROM work_order_steps WHERE work_order_id = ? ORDER BY step_order ASC',
      [workOrderId],
    );
    return (rows as any[]).map(r => ({
      id: r.id,
      work_order_id: r.work_order_id,
      step_order: r.step_order,
      instruction: r.instruction,
      required_tools: typeof r.required_tools_json === 'string' ? JSON.parse(r.required_tools_json) : (r.required_tools_json || []),
      required_parts: typeof r.required_parts_json === 'string' ? JSON.parse(r.required_parts_json) : (r.required_parts_json || []),
      safety_note: r.safety_note,
      completed: Boolean(r.completed),
      completed_by: r.completed_by,
      completed_at: r.completed_at,
    }));
  },

  async saveWorkOrderSteps(steps: WorkOrderStep[]): Promise<void> {
    if (steps.length === 0) return;
    const woId = steps[0].work_order_id;
    memoryStore.workOrderSteps.set(woId, steps);
    if (!mysqlReady) return;
    for (const s of steps) {
      await pool.query(
        `INSERT INTO work_order_steps (id, work_order_id, step_order, instruction, required_tools_json, required_parts_json, safety_note, completed, completed_by, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE completed = VALUES(completed), completed_by = VALUES(completed_by), completed_at = VALUES(completed_at)`,
        [
          s.id, s.work_order_id, s.step_order, s.instruction, JSON.stringify(s.required_tools),
          JSON.stringify(s.required_parts), s.safety_note, s.completed ? 1 : 0, s.completed_by,
          s.completed_at ? toMysqlDateTime(s.completed_at) : null,
        ],
      );
    }
  },

  // ---- PARTS ----
  async listParts(): Promise<SparePart[]> {
    if (!mysqlReady) return Array.from(memoryStore.parts.values());
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM parts ORDER BY compatible_type, name');
    return rows as SparePart[];
  },

  async upsertPart(part: SparePart): Promise<void> {
    memoryStore.parts.set(part.id, part);
    if (!mysqlReady) return;
    await pool.query(
      `INSERT INTO parts (id, part_number, name, compatible_type, category, stock, min_stock, unit_cost, lead_time_days, supplier, location_bin)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE stock = VALUES(stock), unit_cost = VALUES(unit_cost)`,
      [part.id, part.part_number, part.name, part.compatible_type, part.category, part.stock, part.min_stock, part.unit_cost, part.lead_time_days, part.supplier, part.location_bin],
    );
  },

  async upsertEquipmentParts(links: EquipmentPart[]): Promise<void> {
    memoryStore.equipmentParts = links;
    if (!mysqlReady) return;
    for (const l of links) {
      await pool.query(
        `INSERT INTO equipment_parts (equipment_id, part_id, quantity_per_service, notes) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity_per_service = VALUES(quantity_per_service), notes = VALUES(notes)`,
        [l.equipment_id, l.part_id, l.quantity_per_service, l.notes],
      );
    }
  },

  async getEquipmentPartIds(equipmentId: string): Promise<string[]> {
    if (!mysqlReady) {
      return memoryStore.equipmentParts.filter(ep => ep.equipment_id === equipmentId).map(ep => ep.part_id);
    }
    const [rows] = await pool.query<RowDataPacket[]>('SELECT part_id FROM equipment_parts WHERE equipment_id = ?', [equipmentId]);
    return rows.map(r => String(r.part_id));
  },

  async listEquipmentParts(equipmentId: string): Promise<EquipmentPart[]> {
    if (!mysqlReady) {
      return memoryStore.equipmentParts.filter(ep => ep.equipment_id === equipmentId);
    }
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT equipment_id, part_id, quantity_per_service, notes FROM equipment_parts WHERE equipment_id = ?',
      [equipmentId],
    );
    return (rows as any[]).map(r => ({
      equipment_id: r.equipment_id,
      part_id: r.part_id,
      quantity_per_service: Number(r.quantity_per_service || 1),
      notes: r.notes || '',
    }));
  },

  // ---- KNOWLEDGE BASE ----
  async listKbDocuments(): Promise<KbDocument[]> {
    if (!mysqlReady) return Array.from(memoryStore.kbDocuments.values());
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM kb_documents ORDER BY doc_type, equipment_type, title');
    return (rows as any[]).map(r => ({
      ...r,
      tags: typeof r.tags_json === 'string' ? JSON.parse(r.tags_json) : (r.tags_json || []),
    }));
  },

  async findKbDocument(id: string): Promise<KbDocument | undefined> {
    if (!mysqlReady) return memoryStore.kbDocuments.get(id);
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM kb_documents WHERE id = ? LIMIT 1', [id]);
    if (!rows[0]) return undefined;
    const r: any = rows[0];
    return { ...r, tags: typeof r.tags_json === 'string' ? JSON.parse(r.tags_json) : (r.tags_json || []) };
  },

  async upsertKbDocument(doc: KbDocument): Promise<void> {
    memoryStore.kbDocuments.set(doc.id, doc);
    if (!mysqlReady) return;
    await pool.query(
      `INSERT INTO kb_documents (id, title, doc_type, equipment_type, model, version, tags_json, content_hash, raw_content, source_path, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title), doc_type = VALUES(doc_type), equipment_type = VALUES(equipment_type),
         model = VALUES(model), version = VALUES(version), tags_json = VALUES(tags_json),
         content_hash = VALUES(content_hash), raw_content = VALUES(raw_content), updated_at = VALUES(updated_at)`,
      [
        doc.id, doc.title, doc.doc_type, doc.equipment_type, doc.model, doc.version,
        JSON.stringify(doc.tags), doc.content_hash, doc.raw_content, doc.source_path,
        toMysqlDateTime(doc.created_at), toMysqlDateTime(doc.updated_at),
      ],
    );
  },

  async replaceDocChunks(docId: string, chunks: KbChunk[]): Promise<void> {
    for (const [key, val] of memoryStore.kbChunks.entries()) {
      if (val.doc_id === docId) memoryStore.kbChunks.delete(key);
    }
    for (const ch of chunks) {
      memoryStore.kbChunks.set(ch.id, ch);
    }
    if (!mysqlReady) return;
    await pool.query('DELETE FROM kb_chunks WHERE doc_id = ?', [docId]);
    for (const ch of chunks) {
      await pool.query(
        `INSERT INTO kb_chunks (id, doc_id, chunk_index, section, anchor, equipment_type, doc_type, token_count, content, embedding_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ch.id, ch.doc_id, ch.chunk_index, ch.section, ch.anchor, ch.equipment_type,
          ch.doc_type, ch.token_count, ch.content,
          ch.embedding ? JSON.stringify(ch.embedding) : null, toMysqlDateTime(ch.created_at),
        ],
      );
    }
  },

  async listKbChunks(): Promise<KbChunk[]> {
    if (!mysqlReady) return Array.from(memoryStore.kbChunks.values());
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT c.*, d.title AS doc_title FROM kb_chunks c LEFT JOIN kb_documents d ON d.id = c.doc_id ORDER BY c.doc_id, c.chunk_index`,
    );
    return (rows as any[]).map(r => ({
      ...r,
      embedding: r.embedding_json ? (typeof r.embedding_json === 'string' ? JSON.parse(r.embedding_json) : r.embedding_json) : null,
    }));
  },

  async countKbChunks(): Promise<number> {
    if (!mysqlReady) return memoryStore.kbChunks.size;
    const [rows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM kb_chunks');
    return Number(rows[0]?.cnt || 0);
  },

  // ---- CHAT SESSIONS & MESSAGES ----
  async ensureChatSession(sessionId: string, userId: string, equipmentId: string | null, language: string): Promise<ChatSession> {
    const now = new Date().toISOString();
    const existing = memoryStore.chatSessions.get(sessionId);
    const session: ChatSession = existing
      ? { ...existing, equipment_id: equipmentId ?? existing.equipment_id, language, updated_at: now }
      : { id: sessionId, user_id: userId, equipment_id: equipmentId, language, created_at: now, updated_at: now };
    memoryStore.chatSessions.set(sessionId, session);
    if (mysqlReady) {
      await pool.query(
        `INSERT INTO chat_sessions (id, user_id, equipment_id, language, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE equipment_id = VALUES(equipment_id), language = VALUES(language), updated_at = VALUES(updated_at)`,
        [session.id, session.user_id, session.equipment_id, session.language, toMysqlDateTime(session.created_at), toMysqlDateTime(session.updated_at)],
      );
    }
    return session;
  },

  async saveChatMessage(msg: ChatMessageRecord): Promise<void> {
    const list = memoryStore.chatMessages.get(msg.session_id) || [];
    list.push(msg);
    memoryStore.chatMessages.set(msg.session_id, list);
    if (!mysqlReady) return;
    await pool.query(
      `INSERT INTO chat_messages (id, session_id, role, content, structured_json, citations_json, confidence, mode, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        msg.id, msg.session_id, msg.role, msg.content,
        msg.structured_json ? JSON.stringify(msg.structured_json) : null,
        JSON.stringify(msg.citations_json || []), msg.confidence, msg.mode, toMysqlDateTime(msg.created_at),
      ],
    );
  },

  async getRecentChatMessages(sessionId: string, limitTurns = 6): Promise<ChatMessageRecord[]> {
    const maxMsgs = limitTurns * 2;
    if (!mysqlReady) {
      return (memoryStore.chatMessages.get(sessionId) || []).slice(-maxMsgs);
    }
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT * FROM chat_messages WHERE session_id = ? ORDER BY created_at DESC LIMIT ?',
      [sessionId, maxMsgs],
    );
    return (rows as any[]).reverse().map(r => ({
      ...r,
      structured_json: r.structured_json ? (typeof r.structured_json === 'string' ? JSON.parse(r.structured_json) : r.structured_json) : null,
      citations_json: r.citations_json ? (typeof r.citations_json === 'string' ? JSON.parse(r.citations_json) : r.citations_json) : [],
    }));
  },

  async listAllChatMessages(limit = 200): Promise<ChatMessageRecord[]> {
    if (!mysqlReady) {
      const all: ChatMessageRecord[] = [];
      for (const msgs of memoryStore.chatMessages.values()) all.push(...msgs);
      return all.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, limit);
    }
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM chat_messages ORDER BY created_at DESC LIMIT ?', [limit]);
    return (rows as any[]).map(r => ({
      ...r,
      structured_json: r.structured_json ? (typeof r.structured_json === 'string' ? JSON.parse(r.structured_json) : r.structured_json) : null,
      citations_json: r.citations_json ? (typeof r.citations_json === 'string' ? JSON.parse(r.citations_json) : r.citations_json) : [],
    }));
  },

  // ---- FEEDBACK ----
  async saveFeedback(fb: FeedbackRecord): Promise<void> {
    memoryStore.feedback.push(fb);
    if (!mysqlReady) return;
    await pool.query(
      `INSERT INTO feedback (id, message_id, session_id, user_id, question, equipment_id, rating, confidence, comment, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [fb.id, fb.message_id, fb.session_id, fb.user_id, fb.question, fb.equipment_id, fb.rating, fb.confidence, fb.comment, toMysqlDateTime(fb.created_at)],
    );
  },

  async listFeedback(): Promise<FeedbackRecord[]> {
    if (!mysqlReady) return [...memoryStore.feedback].reverse();
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 200');
    return rows as FeedbackRecord[];
  },

  // ---- REPORTS ----
  async saveReport(report: MaintenanceReport): Promise<MaintenanceReport> {
    memoryStore.reports.set(report.id, report);
    if (!mysqlReady) return report;
    await pool.query(
      `INSERT INTO reports (id, equipment_id, report_type, title, content, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [report.id, report.equipment_id, report.report_type, report.title, report.content, report.created_by, toMysqlDateTime(report.created_at)],
    );
    return report;
  },

  async listReports(): Promise<MaintenanceReport[]> {
    const eqMap = new Map((await this.listEquipment()).map(e => [e.id, e.name]));
    if (!mysqlReady) {
      return Array.from(memoryStore.reports.values())
        .map(r => ({ ...r, equipment_name: r.equipment_id ? eqMap.get(r.equipment_id) || r.equipment_id : 'Plant Fleet' }))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT r.*, e.name AS equipment_name FROM reports r LEFT JOIN equipment e ON e.id = r.equipment_id ORDER BY r.created_at DESC LIMIT 100`,
    );
    return rows as MaintenanceReport[];
  },

  async findReport(id: string): Promise<MaintenanceReport | undefined> {
    if (!mysqlReady) return memoryStore.reports.get(id);
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT r.*, e.name AS equipment_name FROM reports r LEFT JOIN equipment e ON e.id = r.equipment_id WHERE r.id = ? LIMIT 1`,
      [id],
    );
    return rows[0] as MaintenanceReport | undefined;
  },

  // ---- SAFETY CHECKLISTS ----
  async saveSafetyChecklist(sc: SafetyChecklist): Promise<SafetyChecklist> {
    memoryStore.safetyChecklists.set(sc.id, sc);
    if (mysqlReady) {
      await pool.query(
        `INSERT INTO safety_checklists (id, equipment_id, work_order_id, checklist_type, loto_steps_json, ppe_items_json, hazards_json, zero_energy_verified, signed_by, signed_role, signed_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          sc.id, sc.equipment_id, sc.work_order_id, sc.checklist_type,
          JSON.stringify(sc.loto_steps), JSON.stringify(sc.ppe_items), JSON.stringify(sc.hazards),
          sc.zero_energy_verified ? 1 : 0, sc.signed_by, sc.signed_role,
          toMysqlDateTime(sc.signed_at), toMysqlDateTime(sc.created_at),
        ],
      );
    }
    if (sc.work_order_id && sc.zero_energy_verified) {
      const wo = await this.findWorkOrder(sc.work_order_id);
      if (wo) {
        await this.saveWorkOrder({ ...wo, safety_signed_off: true, safety_checklist_id: sc.id });
      }
    }
    return sc;
  },

  async listSafetyChecklists(equipmentId?: string): Promise<SafetyChecklist[]> {
    if (!mysqlReady) {
      return Array.from(memoryStore.safetyChecklists.values())
        .filter(s => !equipmentId || s.equipment_id === equipmentId)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    const [rows] = equipmentId
      ? await pool.query<RowDataPacket[]>('SELECT * FROM safety_checklists WHERE equipment_id = ? ORDER BY created_at DESC', [equipmentId])
      : await pool.query<RowDataPacket[]>('SELECT * FROM safety_checklists ORDER BY created_at DESC LIMIT 100');
    return (rows as any[]).map(r => ({
      ...r,
      loto_steps: typeof r.loto_steps_json === 'string' ? JSON.parse(r.loto_steps_json) : (r.loto_steps_json || []),
      ppe_items: typeof r.ppe_items_json === 'string' ? JSON.parse(r.ppe_items_json) : (r.ppe_items_json || []),
      hazards: typeof r.hazards_json === 'string' ? JSON.parse(r.hazards_json) : (r.hazards_json || []),
      zero_energy_verified: Boolean(r.zero_energy_verified),
    }));
  },

  // ---- AUDIT LOG ----
  async logAudit(entry: Omit<AuditLogEntry, 'id' | 'created_at'>): Promise<void> {
    const full: AuditLogEntry = {
      ...entry,
      id: `AUD-${randomUUID().slice(0, 8)}`,
      created_at: new Date().toISOString(),
    };
    memoryStore.auditLog.unshift(full);
    if (memoryStore.auditLog.length > 500) memoryStore.auditLog.pop();
    if (!mysqlReady) return;
    await pool.query(
      'INSERT INTO audit_log (id, user_id, user_role, action, entity_type, entity_id, details_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [full.id, full.user_id, full.user_role, full.action, full.entity_type, full.entity_id, JSON.stringify(full.details), toMysqlDateTime(full.created_at)],
    );
  },

  async listAuditLogs(limit = 50): Promise<AuditLogEntry[]> {
    if (!mysqlReady) return memoryStore.auditLog.slice(0, limit);
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ?', [limit]);
    return (rows as any[]).map(r => ({
      ...r,
      details: r.details_json ? (typeof r.details_json === 'string' ? JSON.parse(r.details_json) : r.details_json) : {},
    }));
  },

  // ---- GUIDED MAINTENANCE CASES ----
  async listCases(userId?: string, includeAll = false): Promise<MaintenanceCase[]> {
    if (!mysqlReady) {
      return Array.from(memoryStore.cases.values())
        .filter(c => includeAll || !userId || c.user_id === userId)
        .map(c => ({
          ...c,
          images: [...(memoryStore.caseImages.get(c.id) || c.images || [])],
          parts: [...(memoryStore.caseParts.get(c.id) || c.parts || [])],
        }))
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }

    const [rows] = includeAll || !userId
      ? await pool.query<RowDataPacket[]>('SELECT * FROM cases ORDER BY updated_at DESC LIMIT 100')
      : await pool.query<RowDataPacket[]>('SELECT * FROM cases WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100', [userId]);

    const cases: MaintenanceCase[] = [];
    for (const r of rows as any[]) {
      cases.push(await this.hydrateMysqlCaseRow(r));
    }
    return cases;
  },

  async findCaseById(id: string): Promise<MaintenanceCase | undefined> {
    if (!mysqlReady) {
      const c = memoryStore.cases.get(id);
      if (!c) return undefined;
      return {
        ...c,
        images: [...(memoryStore.caseImages.get(c.id) || c.images || [])],
        parts: [...(memoryStore.caseParts.get(c.id) || c.parts || [])],
      };
    }
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM cases WHERE id = ? LIMIT 1', [id]);
    if (!rows[0]) return undefined;
    return this.hydrateMysqlCaseRow(rows[0] as any);
  },

  async hydrateMysqlCaseRow(r: any): Promise<MaintenanceCase> {
    const parse = <T,>(val: unknown, fallback: T): T => {
      if (val === null || val === undefined) return fallback;
      if (typeof val === 'string') {
        try {
          return JSON.parse(val) as T;
        } catch {
          return fallback;
        }
      }
      return val as T;
    };

    const [imgRows] = await pool.query<RowDataPacket[]>('SELECT * FROM case_images WHERE case_id = ? ORDER BY uploaded_at ASC', [r.id]);
    const [partRows] = await pool.query<RowDataPacket[]>('SELECT * FROM case_parts WHERE case_id = ?', [r.id]);

    return {
      id: r.id,
      user_id: r.user_id,
      user_name: r.user_name || undefined,
      createdAt: typeof r.created_at === 'string' ? r.created_at : new Date(r.created_at).toISOString(),
      updatedAt: typeof r.updated_at === 'string' ? r.updated_at : new Date(r.updated_at).toISOString(),
      status: r.status,
      currentStep: r.current_step,
      completedSteps: parse(r.completed_steps_json, []),
      staleSteps: parse(r.stale_steps_json, []),
      equipment: parse(r.equipment_json, null),
      language: r.language || 'en',
      urgency: r.urgency || 'medium',
      transcript: parse(r.transcript_json, []),
      symptoms: parse(r.symptoms_json, []),
      copilotAnswer: parse(r.copilot_answer_json, null),
      images: (imgRows as any[]).map(ir => ({
        id: ir.id,
        case_id: ir.case_id,
        url: ir.url,
        thumb: ir.thumb,
        notes: ir.notes || '',
        mime_type: ir.mime_type,
        size_bytes: Number(ir.size_bytes || 0),
        uploaded_at: typeof ir.uploaded_at === 'string' ? ir.uploaded_at : new Date(ir.uploaded_at).toISOString(),
      })),
      diagnosis: parse(r.diagnosis_json, null),
      schedule: parse(r.schedule_json, null),
      parts: (partRows as any[]).map(pr => ({
        id: pr.id,
        case_id: pr.case_id,
        part_id: pr.part_id,
        partNo: pr.part_no,
        name: pr.name,
        qty: Number(pr.qty),
        stock: Number(pr.stock),
        cost: Number(pr.cost),
        leadTimeDays: Number(pr.lead_time_days),
        fitsSchedule: Boolean(pr.fits_schedule),
        supplier: pr.supplier || undefined,
        locationBin: pr.location_bin || undefined,
        selected: Boolean(pr.selected),
        poNumber: pr.po_number || null,
      })),
      partsConfirmed: Boolean(r.parts_confirmed),
      purchaseRequestId: r.purchase_request_id || null,
      report: parse(r.report_json, null),
      timeline: parse(r.timeline_json, []),
    };
  },

  async saveCase(c: MaintenanceCase): Promise<MaintenanceCase> {
    const saved: MaintenanceCase = {
      ...c,
      updatedAt: new Date().toISOString(),
      images: [...c.images],
      parts: [...c.parts],
    };
    memoryStore.cases.set(saved.id, saved);
    memoryStore.caseImages.set(saved.id, [...saved.images]);
    memoryStore.caseParts.set(saved.id, [...saved.parts]);

    if (!mysqlReady) return saved;
    await pool.query(
      `INSERT INTO cases (
        id, user_id, user_name, status, current_step, completed_steps_json, stale_steps_json,
        equipment_id, equipment_json, language, urgency, transcript_json, symptoms_json,
        copilot_answer_json, diagnosis_json, schedule_json, parts_confirmed, purchase_request_id,
        report_json, timeline_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        status = VALUES(status),
        current_step = VALUES(current_step),
        completed_steps_json = VALUES(completed_steps_json),
        stale_steps_json = VALUES(stale_steps_json),
        equipment_id = VALUES(equipment_id),
        equipment_json = VALUES(equipment_json),
        language = VALUES(language),
        urgency = VALUES(urgency),
        transcript_json = VALUES(transcript_json),
        symptoms_json = VALUES(symptoms_json),
        copilot_answer_json = VALUES(copilot_answer_json),
        diagnosis_json = VALUES(diagnosis_json),
        schedule_json = VALUES(schedule_json),
        parts_confirmed = VALUES(parts_confirmed),
        purchase_request_id = VALUES(purchase_request_id),
        report_json = VALUES(report_json),
        timeline_json = VALUES(timeline_json),
        updated_at = VALUES(updated_at)`,
      [
        saved.id,
        saved.user_id,
        saved.user_name || null,
        saved.status,
        saved.currentStep,
        JSON.stringify(saved.completedSteps),
        JSON.stringify(saved.staleSteps),
        saved.equipment?.id || null,
        saved.equipment ? JSON.stringify(saved.equipment) : null,
        saved.language,
        saved.urgency,
        JSON.stringify(saved.transcript),
        JSON.stringify(saved.symptoms),
        saved.copilotAnswer ? JSON.stringify(saved.copilotAnswer) : null,
        saved.diagnosis ? JSON.stringify(saved.diagnosis) : null,
        saved.schedule ? JSON.stringify(saved.schedule) : null,
        saved.partsConfirmed ? 1 : 0,
        saved.purchaseRequestId || null,
        saved.report ? JSON.stringify(saved.report) : null,
        JSON.stringify(saved.timeline),
        toMysqlDateTime(saved.createdAt),
        toMysqlDateTime(saved.updatedAt),
      ],
    );
    return saved;
  },

  async addCaseImages(caseId: string, imgs: CaseImageRecord[]): Promise<CaseImageRecord[]> {
    const existing = memoryStore.caseImages.get(caseId) || [];
    const next = [...existing, ...imgs];
    memoryStore.caseImages.set(caseId, next);
    const parent = memoryStore.cases.get(caseId);
    if (parent) {
      memoryStore.cases.set(caseId, { ...parent, images: next, updatedAt: new Date().toISOString() });
    }
    if (mysqlReady) {
      for (const im of imgs) {
        await pool.query(
          `INSERT INTO case_images (id, case_id, url, thumb, notes, mime_type, size_bytes, uploaded_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [im.id, caseId, im.url, im.thumb, im.notes, im.mime_type, im.size_bytes, toMysqlDateTime(im.uploaded_at)],
        );
      }
    }
    return next;
  },

  async updateCaseImageNote(caseId: string, imageId: string, notes: string): Promise<CaseImageRecord[]> {
    const existing = memoryStore.caseImages.get(caseId) || [];
    const next = existing.map(im => (im.id === imageId ? { ...im, notes } : im));
    memoryStore.caseImages.set(caseId, next);
    const parent = memoryStore.cases.get(caseId);
    if (parent) memoryStore.cases.set(caseId, { ...parent, images: next, updatedAt: new Date().toISOString() });
    if (mysqlReady) {
      await pool.query('UPDATE case_images SET notes = ? WHERE id = ? AND case_id = ?', [notes, imageId, caseId]);
    }
    return next;
  },

  async deleteCaseImage(caseId: string, imageId: string): Promise<CaseImageRecord[]> {
    const existing = memoryStore.caseImages.get(caseId) || [];
    const next = existing.filter(im => im.id !== imageId);
    memoryStore.caseImages.set(caseId, next);
    const parent = memoryStore.cases.get(caseId);
    if (parent) memoryStore.cases.set(caseId, { ...parent, images: next, updatedAt: new Date().toISOString() });
    if (mysqlReady) {
      await pool.query('DELETE FROM case_images WHERE id = ? AND case_id = ?', [imageId, caseId]);
    }
    return next;
  },

  async replaceCaseParts(caseId: string, parts: CasePartRecord[]): Promise<CasePartRecord[]> {
    memoryStore.caseParts.set(caseId, [...parts]);
    const parent = memoryStore.cases.get(caseId);
    if (parent) memoryStore.cases.set(caseId, { ...parent, parts: [...parts], updatedAt: new Date().toISOString() });
    if (mysqlReady) {
      await pool.query('DELETE FROM case_parts WHERE case_id = ?', [caseId]);
      for (const p of parts) {
        await pool.query(
          `INSERT INTO case_parts (
            id, case_id, part_id, part_no, name, qty, stock, cost, lead_time_days, fits_schedule, supplier, location_bin, selected, po_number
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            p.id, caseId, p.part_id, p.partNo, p.name, p.qty, p.stock, p.cost,
            p.leadTimeDays, p.fitsSchedule ? 1 : 0, p.supplier || null, p.locationBin || null,
            p.selected ? 1 : 0, p.poNumber || null,
          ],
        );
      }
    }
    return parts;
  },
};
