import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

let techToken = '';
let supervisorToken = '';
let adminToken = '';

describe('Guided Maintenance Flow (/api/cases) Unit & E2E Tests', () => {
  beforeAll(async () => {
    const [tRes, sRes, aRes] = await Promise.all([
      request(app).post('/api/auth/login').send({ demoRole: 'technician' }),
      request(app).post('/api/auth/login').send({ demoRole: 'supervisor' }),
      request(app).post('/api/auth/login').send({ demoRole: 'admin' }),
    ]);
    techToken = tRes.body.token;
    supervisorToken = sRes.body.token;
    adminToken = aRes.body.token;
  });

  it('requires JWT authentication and enforces case ownership scoping (admins see all)', async () => {
    const unauth = await request(app).get('/api/cases');
    expect(unauth.status).toBe(401);

    const created = await request(app)
      .post('/api/cases')
      .set('Authorization', `Bearer ${techToken}`)
      .send({ language: 'en' });
    expect(created.status).toBe(201);
    const caseId = created.body.case.id;

    // Supervisor (non-owner, non-admin) cannot read technician's case
    const otherUser = await request(app)
      .get(`/api/cases/${caseId}`)
      .set('Authorization', `Bearer ${supervisorToken}`);
    expect(otherUser.status).toBe(403);

    // Admin can inspect all cases
    const adminRead = await request(app)
      .get(`/api/cases/${caseId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRead.status).toBe(200);
    expect(adminRead.body.case.id).toBe(caseId);
  });

  it('prompts machine clarification when utterance omits machine details and marks downstream steps stale on edit', async () => {
    const created = await request(app)
      .post('/api/cases')
      .set('Authorization', `Bearer ${techToken}`)
      .send({ language: 'en' });
    const caseId = created.body.case.id;

    const unclear = await request(app)
      .post(`/api/cases/${caseId}/extract`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ transcript: 'There is an unusual loud knocking and oil drip nearby.' });
    expect(unclear.status).toBe(200);
    expect(unclear.body.needsClarification).toBe(true);
    expect(unclear.body.clarificationQuestion).toBe('Which machine is this?');
    expect(unclear.body.candidates.length).toBeGreaterThan(0);

    // Assign Pump P-101, diagnose, then switch machine to Compressor EQ-1010 -> diagnosis marked stale
    const assigned = await request(app)
      .patch(`/api/cases/${caseId}`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ equipmentId: 'P-101' });
    expect(assigned.status).toBe(200);

    const diag = await request(app)
      .post(`/api/cases/${caseId}/diagnose`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({});
    expect(diag.status).toBe(200);

    const switched = await request(app)
      .patch(`/api/cases/${caseId}`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ equipmentId: 'EQ-1010' });
    expect(switched.status).toBe(200);
    expect(switched.body.case.staleSteps).toContain('diagnosis');
  });

  it('runs complete E2E Guided Flow: Copilot extract -> Photo upload -> Diagnosis -> Schedule+LOTO -> Fault-matched Parts -> Case PDF', async () => {
    // 1. Create Case
    const createRes = await request(app)
      .post('/api/cases')
      .set('Authorization', `Bearer ${techToken}`)
      .send({ language: 'en' });
    expect(createRes.status).toBe(201);
    const caseId = createRes.body.case.id;

    // 2. Extract transcript for compressor symptom
    const extractRes = await request(app)
      .post(`/api/cases/${caseId}/extract`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ transcript: 'The compressor is making a loud noise and getting hot' });
    expect(extractRes.status).toBe(200);
    expect(extractRes.body.case.equipment.type).toBe('compressor');
    expect(extractRes.body.case.symptoms.length).toBeGreaterThan(0);
    expect(extractRes.body.case.copilotAnswer.citations.length).toBeGreaterThan(0);
    expect(extractRes.body.case.copilotAnswer.warnings.length).toBeGreaterThan(0);

    // Reject non-image upload cleanly
    const badUpload = await request(app)
      .post(`/api/cases/${caseId}/images`)
      .set('Authorization', `Bearer ${techToken}`)
      .attach('images', Buffer.from('not an image'), { filename: 'note.txt', contentType: 'text/plain' });
    expect(badUpload.status).toBe(400);

    // 3. Upload sample photo with annotation note
    const imgRes = await request(app)
      .post(`/api/cases/${caseId}/images`)
      .set('Authorization', `Bearer ${techToken}`)
      .field('notesJson', JSON.stringify(['Oil sheen around compressor cooler fins']))
      .attach('images', TINY_PNG, { filename: 'compressor-cooler.png', contentType: 'image/png' });
    expect(imgRes.status).toBe(201);
    expect(imgRes.body.case.images.length).toBe(1);
    expect(imgRes.body.case.images[0].notes).toContain('Oil sheen');

    // 4. Diagnose case (local-checklist mode when no OpenAI key is configured)
    const diagRes = await request(app)
      .post(`/api/cases/${caseId}/diagnose`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({
        checkedChecklistItems: ['Abnormal heat, scorched paint, or >95°C housing/cooler hot spot'],
      });
    expect(diagRes.status).toBe(200);
    expect(diagRes.body.case.diagnosis.mode).toBe('local-checklist');
    expect(diagRes.body.case.diagnosis.faults.length).toBeGreaterThan(0);
    expect(diagRes.body.case.diagnosis.warnings.length).toBeGreaterThan(0);
    expect(diagRes.body.case.diagnosis.citations.length).toBeGreaterThan(0);

    // 5. Predictive schedule & inline LOTO work order creation
    const schedGet = await request(app)
      .get(`/api/cases/${caseId}/schedule`)
      .set('Authorization', `Bearer ${techToken}`);
    expect(schedGet.status).toBe(200);
    expect(schedGet.body.lotoSteps.length).toBeGreaterThan(0);

    const schedPost = await request(app)
      .post(`/api/cases/${caseId}/schedule`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({
        recommendedDate: schedGet.body.case.schedule.recommendedDate,
        signLoto: true,
        lotoSteps: schedGet.body.lotoSteps.map((step: string) => ({ step, verified: true })),
        ppeItems: schedGet.body.ppeItems.map((item: string) => ({ item, checked: true })),
        zeroEnergyVerified: true,
      });
    expect(schedPost.status).toBe(201);
    expect(schedPost.body.workOrder.id).toBeTruthy();
    expect(schedPost.body.workOrder.status).toBe('in_progress');
    expect(schedPost.body.case.schedule.lotoSignedOff).toBe(true);

    // 6. Spare parts matching & purchase request confirmation
    const partsGet = await request(app)
      .get(`/api/cases/${caseId}/parts`)
      .set('Authorization', `Bearer ${techToken}`);
    expect(partsGet.status).toBe(200);
    expect(partsGet.body.case.parts.length).toBeGreaterThan(0);

    const partsConfirm = await request(app)
      .post(`/api/cases/${caseId}/parts`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({
        parts: partsGet.body.case.parts.map((p: any, idx: number) => ({
          id: p.id,
          part_id: p.part_id,
          qty: idx === 0 ? 2 : 1,
          selected: true,
        })),
        createPurchaseRequest: true,
      });
    expect(partsConfirm.status).toBe(200);
    expect(partsConfirm.body.purchaseRequestId).toMatch(/^PR-/);
    expect(partsConfirm.body.totalCost).toBeGreaterThan(0);

    // 7. Compile final Case Report + download valid PDF & Markdown
    const repPost = await request(app)
      .post(`/api/cases/${caseId}/report`)
      .set('Authorization', `Bearer ${techToken}`);
    expect(repPost.status).toBe(201);
    expect(repPost.body.case.status).toBe('completed');
    expect(repPost.body.markdown).toContain(caseId);
    expect(repPost.body.markdown).toContain('Spare Parts Bill of Materials');
    expect(repPost.body.markdown).toContain('Sign-Off & Verification Block');

    const pdfRes = await request(app)
      .get(`/api/cases/${caseId}/report/pdf`)
      .set('Authorization', `Bearer ${techToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.body.slice(0, 4).toString()).toBe('%PDF');

    const reportsList = await request(app).get('/api/reports');
    expect(reportsList.status).toBe(200);
    expect(reportsList.body.reports.some((r: any) => r.id === repPost.body.report.id)).toBe(true);
  });
});
