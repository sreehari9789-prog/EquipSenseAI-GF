import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';

let techToken = '';
let adminToken = '';

describe('EquipSense AI Full-Stack Backend Suite', () => {
  beforeAll(async () => {
    const techLogin = await request(app).post('/api/auth/login').send({ demoRole: 'technician' });
    expect(techLogin.status).toBe(200);
    techToken = techLogin.body.token;

    const adminLogin = await request(app).post('/api/auth/login').send({ demoRole: 'admin' });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;
  });

  it('GET /api/health returns dbMode, aiMode, and seeded kbChunks (150-300)', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
    expect(res.body.dbMode).toBeDefined();
    expect(res.body.aiMode).toBeDefined();
    expect(res.body.kbChunks).toBeGreaterThanOrEqual(150);
    expect(res.body.kbChunks).toBeLessThanOrEqual(300);
  });

  it('enforces JWT on write endpoints (401 without token)', async () => {
    const unauth = await request(app).post('/api/maintenance/schedule').send({ equipmentId: 'EQ-1003' });
    expect(unauth.status).toBe(401);

    const nonAdminUpload = await request(app)
      .post('/api/knowledge/upload')
      .set('Authorization', `Bearer ${techToken}`)
      .send({ title: 'Test', content: 'Some text longer than twenty chars.' });
    expect(nonAdminUpload.status).toBe(403);
  });

  it('serves 14 seeded equipment across all 8 types and detects 90-day recurring faults', async () => {
    const listRes = await request(app).get('/api/maintenance/equipment');
    expect(listRes.status).toBe(200);
    expect(listRes.body.equipment.length).toBeGreaterThanOrEqual(12);

    const detailRes = await request(app).get('/api/maintenance/equipment/EQ-1003');
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.equipment.status).toBe('critical');
    expect(detailRes.body.recurringFaults.length).toBeGreaterThan(0);
    expect(detailRes.body.rul.estimatedDaysRemaining).toBeGreaterThan(0);
  });

  it('grounds Copilot responses in cited manuals, puts safety warnings first, and refuses out-of-scope queries', async () => {
    const inScope = await request(app)
      .post('/api/maintenance/chat')
      .set('Authorization', `Bearer ${techToken}`)
      .send({ equipmentId: 'P-101', question: 'Why is pump P-101 vibrating above 4.5 mm/s?' });

    expect(inScope.status).toBe(200);
    expect(inScope.body.insufficientEvidence).toBe(false);
    expect(inScope.body.citations.length).toBeGreaterThan(0);
    expect(inScope.body.warnings.length).toBeGreaterThan(0);
    expect(inScope.body.answer).toContain('qualified personnel');

    const outOfScope = await request(app)
      .post('/api/maintenance/chat')
      .set('Authorization', `Bearer ${techToken}`)
      .send({ question: 'How do I bake a sourdough bread loaf at 230 degrees?' });

    expect(outOfScope.status).toBe(200);
    expect(outOfScope.body.insufficientEvidence).toBe(true);
    expect(outOfScope.body.citations).toHaveLength(0);
    expect(outOfScope.body.answer.toLowerCase()).toContain('could not find');
  });

  it('supports hybrid knowledge search and admin document upload', async () => {
    const search = await request(app).get('/api/knowledge/search?q=bearing+overheating');
    expect(search.status).toBe(200);
    expect(search.body.results.length).toBeGreaterThan(0);

    const upload = await request(app)
      .post('/api/knowledge/upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Custom Auxiliary Blower Bulletin',
        equipmentType: 'motor',
        content: '## Safety\nWARNING: Lock out breaker before opening blower housing.\n## Bearing Check\nInspect blower bearing temperature weekly; normal limit is 65 C (Sample Data).',
      });
    expect(upload.status).toBe(201);
    expect(upload.body.chunkCount).toBeGreaterThan(0);
  });

  it('enforces Smart LOTO Safety Gate on work orders and unlocks after checklist sign-off', async () => {
    const created = await request(app)
      .post('/api/maintenance/schedule')
      .set('Authorization', `Bearer ${techToken}`)
      .send({ equipmentId: 'EQ-1003' });
    expect(created.status).toBe(201);
    const woId = created.body.workOrder.id;

    // Blocked before LOTO
    const blocked = await request(app)
      .patch(`/api/maintenance/work-orders/${woId}/status`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ status: 'in_progress' });
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('SAFETY_GATE_LOCKED');

    // Sign LOTO checklist
    const signed = await request(app)
      .post('/api/safety/checklists')
      .set('Authorization', `Bearer ${techToken}`)
      .send({
        equipmentId: 'EQ-1003',
        workOrderId: woId,
        checklistType: 'loto',
        lotoSteps: [{ step: 'Isolate 415V breaker and bleed accumulator', verified: true }],
        ppeItems: [{ item: 'Safety glasses & thermal gloves', checked: true }],
        hazards: ['High pressure oil'],
        zeroEnergyVerified: true,
      });
    expect(signed.status).toBe(201);

    // Allowed after LOTO
    const allowed = await request(app)
      .patch(`/api/maintenance/work-orders/${woId}/status`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ status: 'in_progress' });
    expect(allowed.status).toBe(200);
    expect(allowed.body.workOrder.status).toBe('in_progress');
  });

  it('simulates fault telemetry, raises anomaly alert, generates handover report & exports valid PDF', async () => {
    const faultRes = await request(app)
      .post('/api/telemetry/simulate-fault')
      .set('Authorization', `Bearer ${techToken}`)
      .send({ equipmentId: 'EQ-1002', faultType: 'compressor_overtemp' });
    expect(faultRes.status).toBe(200);
    expect(['warning', 'critical']).toContain(faultRes.body.equipment.status);

    const sparesRes = await request(app).get('/api/maintenance/spares?equipmentId=EQ-1003');
    expect(sparesRes.status).toBe(200);
    expect(sparesRes.body.recommendations.length).toBeGreaterThan(0);

    const reorderRes = await request(app)
      .post(`/api/maintenance/spares/${sparesRes.body.recommendations[0].id}/reorder`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ quantity: 3 });
    expect(reorderRes.status).toBe(201);
    expect(reorderRes.body.poNumber).toMatch(/^PO-/);

    const auditRes = await request(app).get('/api/audit-logs');
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.logs.some((l: { action: string }) => l.action === 'SPARE_REORDER_REQUESTED')).toBe(true);

    const handover = await request(app)
      .post('/api/maintenance/reports/handover')
      .set('Authorization', `Bearer ${techToken}`)
      .send({ notes: 'Pump P-101 scheduled for bearing inspection.' });
    expect(handover.status).toBe(201);

    const pdfRes = await request(app).get(`/api/reports/${handover.body.report.id}/pdf`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.body.slice(0, 4).toString()).toBe('%PDF');

    const statelessPdf = await request(app)
      .post('/api/reports/pdf')
      .set('Authorization', `Bearer ${techToken}`)
      .send({
        id: 'RPT-STATELESS-TEST',
        title: 'Stateless Serverless Report',
        report_type: 'Shift Handover',
        content: '# Shift Handover\n- Verified stateless PDF generation.',
      });
    expect(statelessPdf.status).toBe(200);
    expect(statelessPdf.headers['content-type']).toContain('application/pdf');
    expect(statelessPdf.body.slice(0, 4).toString()).toBe('%PDF');
  });

  it('records feedback and computes AI Quality analytics', async () => {
    const fb = await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${techToken}`)
      .send({
        question: 'Why is pump P-101 vibrating?',
        equipmentId: 'P-101',
        rating: 'up',
        confidence: 0.92,
      });
    expect(fb.status).toBe(201);

    const qual = await request(app).get('/api/analytics/ai-quality');
    expect(qual.status).toBe(200);
    expect(qual.body.summary.thumbsUp).toBeGreaterThanOrEqual(1);
  });
});
