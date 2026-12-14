const request = require('supertest');
const app = require('../src/app');
const { setupTestDb, teardownTestDb } = require('./testHelper');

let ownerToken1;
let ownerToken2;
let vetToken;

beforeAll(async () => {
  await setupTestDb();

  const o1 = await request(app).post('/api/v1/auth/login').send({ email: 'john.doe@example.com', password: 'OwnerPass123!' });
  ownerToken1 = o1.body.data.token;

  const o2 = await request(app).post('/api/v1/auth/login').send({ email: 'sarah.jenkins@example.com', password: 'OwnerPass123!' });
  ownerToken2 = o2.body.data.token;

  const vet = await request(app).post('/api/v1/auth/login').send({ email: 'dr.smith@petcare.local', password: 'VetPass123!' });
  vetToken = vet.body.data.token;
});

afterAll(async () => {
  await teardownTestDb();
});

describe('Medical Records & Vaccination History API', () => {
  let createdRecordId;

  it('AC-11: Rejects medical record creation by pet owner (403 Forbidden)', async () => {
    const res = await request(app)
      .post('/api/v1/pets/1/medical-records')
      .set('Authorization', `Bearer ${ownerToken1}`)
      .send({
        diagnosis: 'Owner claims pet seems tired',
        treatment: 'Rest',
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('AC-11: Allows authorized veterinarian to create clinical record', async () => {
    const res = await request(app)
      .post('/api/v1/pets/1/medical-records')
      .set('Authorization', `Bearer ${vetToken}`)
      .send({
        examinationDate: '2026-11-01',
        diagnosis: 'Bilateral mild conjunctivitis',
        treatment: 'Prescribed ofloxacin ophthalmic solution 0.3% drops twice daily for 7 days.',
        notes: 'Follow-up exam recommended if discharge persists beyond 5 days.',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.diagnosis).toContain('conjunctivitis');
    createdRecordId = res.body.data.id;
  });

  it('AC-12: Allows pet owner to view their pet\'s medical history', async () => {
    const res = await request(app)
      .get('/api/v1/pets/1/medical-records')
      .set('Authorization', `Bearer ${ownerToken1}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.some(r => r.id === createdRecordId)).toBe(true);
  });

  it('AC-05: IDOR Protection - Owner 2 cannot view medical history of Owner 1\'s pet', async () => {
    const res = await request(app)
      .get('/api/v1/pets/1/medical-records')
      .set('Authorization', `Bearer ${ownerToken2}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN_PET_ACCESS');
  });

  it('AC-11: Veterinarian creates vaccination record', async () => {
    const res = await request(app)
      .post('/api/v1/pets/1/vaccinations')
      .set('Authorization', `Bearer ${vetToken}`)
      .send({
        vaccineName: 'Leptospirosis 4-Way Booster',
        administrationDate: '2026-11-01',
        nextDueDate: '2027-11-01',
        batchNumber: 'LEP-90812-B',
        notes: 'Subcutaneous injection left shoulder.',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.vaccine_name).toContain('Leptospirosis');
  });

  it('AC-12: Pet owner retrieves vaccination history', async () => {
    const res = await request(app)
      .get('/api/v1/pets/1/vaccinations')
      .set('Authorization', `Bearer ${ownerToken1}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });
});
