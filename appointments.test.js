const request = require('supertest');
const app = require('../src/app');
const { setupTestDb, teardownTestDb } = require('./testHelper');

let ownerToken1;
let ownerToken2;
let vetToken;
let adminToken;

beforeAll(async () => {
  await setupTestDb();

  const o1 = await request(app).post('/api/v1/auth/login').send({ email: 'john.doe@example.com', password: 'OwnerPass123!' });
  ownerToken1 = o1.body.data.token;

  const o2 = await request(app).post('/api/v1/auth/login').send({ email: 'sarah.jenkins@example.com', password: 'OwnerPass123!' });
  ownerToken2 = o2.body.data.token;

  const vet = await request(app).post('/api/v1/auth/login').send({ email: 'dr.smith@petcare.local', password: 'VetPass123!' });
  vetToken = vet.body.data.token;

  const adm = await request(app).post('/api/v1/auth/login').send({ email: 'admin@petcare.local', password: 'AdminPass123!' });
  adminToken = adm.body.data.token;
});

afterAll(async () => {
  await teardownTestDb();
});

describe('Appointment Booking & Workflow API', () => {
  let bookedApptId;

  // Use a future date for appointments (e.g., 2026-11-15 10:00:00)
  const futureSlotStart = '2026-11-16 10:00:00';

  it('AC-08: Fetches calculated availability slots for a veterinarian', async () => {
    const res = await request(app)
      .get('/api/v1/veterinarians/1/availability?date=2026-11-16');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.slots)).toBe(true);
    expect(res.body.data.slots.length).toBeGreaterThan(0);
  });

  it('Rejects appointment booking with invalid pet ownership', async () => {
    // Owner 1 attempts to book using Pet 3 (owned by Owner 2)
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${ownerToken1}`)
      .send({
        petId: 3,
        vetId: 1,
        serviceId: 1,
        startTime: futureSlotStart,
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN_PET_ACCESS');
  });

  it('AC-09: Successfully books an available appointment slot', async () => {
    // Owner 1 books for Pet 1 (Max)
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${ownerToken1}`)
      .send({
        petId: 1,
        vetId: 1,
        serviceId: 1, // General Exam, 30 min, $55
        startTime: futureSlotStart,
        notes: 'Routine checkup booking.',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('PENDING');
    expect(res.body.data.servicePriceSnapshot).toBe(55);
    bookedApptId = res.body.data.id;
  });

  it('AC-09: Rejects overlapping booking attempt for the same veterinarian (409 Conflict)', async () => {
    // Owner 2 attempts to book the exact same slot with Dr. Smith
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${ownerToken2}`)
      .send({
        petId: 3, // Sarah's dog Luna
        vetId: 1, // Dr. Smith
        serviceId: 1,
        startTime: futureSlotStart,
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('SLOT_ALREADY_BOOKED');
  });

  it('AC-10: Authorized veterinarian transitions status to CONFIRMED', async () => {
    const res = await request(app)
      .patch(`/api/v1/appointments/${bookedApptId}/status`)
      .set('Authorization', `Bearer ${vetToken}`)
      .send({
        status: 'CONFIRMED',
        reason: 'Confirmed by attending veterinarian',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('CONFIRMED');
  });

  it('AC-10: Rejects invalid status transition (CONFIRMED -> REJECTED)', async () => {
    const res = await request(app)
      .patch(`/api/v1/appointments/${bookedApptId}/status`)
      .set('Authorization', `Bearer ${vetToken}`)
      .send({
        status: 'REJECTED',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
  });

  it('Allows pet owner to cancel eligible appointment', async () => {
    const res = await request(app)
      .post(`/api/v1/appointments/${bookedApptId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken1}`)
      .send({
        reason: 'Scheduling conflict with work.',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('CANCELLED');
  });
});
