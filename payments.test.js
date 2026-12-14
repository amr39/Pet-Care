const request = require('supertest');
const app = require('../src/app');
const { setupTestDb, teardownTestDb } = require('./testHelper');

let ownerToken1;
let ownerToken2;
let testApptId;

beforeAll(async () => {
  await setupTestDb();

  const o1 = await request(app).post('/api/v1/auth/login').send({ email: 'john.doe@example.com', password: 'OwnerPass123!' });
  ownerToken1 = o1.body.data.token;

  const o2 = await request(app).post('/api/v1/auth/login').send({ email: 'sarah.jenkins@example.com', password: 'OwnerPass123!' });
  ownerToken2 = o2.body.data.token;

  // Book an appointment for payment tests
  const bRes = await request(app)
    .post('/api/v1/appointments')
    .set('Authorization', `Bearer ${ownerToken1}`)
    .send({
      petId: 1,
      vetId: 1,
      serviceId: 2, // Comprehensive Core Vaccination ($45)
      startTime: '2026-12-01 11:00:00',
    });
  testApptId = bRes.body.data.id;
});

afterAll(async () => {
  await teardownTestDb();
});

describe('Online Payments & Verification API', () => {
  let paymentId;

  it('AC-13: Initiates payment and creates a PENDING payment record', async () => {
    const res = await request(app)
      .post(`/api/v1/appointments/${testApptId}/payments`)
      .set('Authorization', `Bearer ${ownerToken1}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.amount).toBe(45);
    expect(res.body.data.checkoutUrl).toBeDefined();
    expect(res.body.data.paymentId).toBeDefined();
    paymentId = res.body.data.paymentId;
  });

  it('AC-05: IDOR Protection - Owner 2 cannot pay or access Owner 1\'s payment', async () => {
    const res = await request(app)
      .get(`/api/v1/payments/${paymentId}`)
      .set('Authorization', `Bearer ${ownerToken2}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN_PAYMENT_ACCESS');
  });

  it('AC-14 & AC-15: Authoritative verification marks payment as PAID and confirms appointment', async () => {
    const res = await request(app)
      .post(`/api/v1/payments/${paymentId}/verify`)
      .set('Authorization', `Bearer ${ownerToken1}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('PAID');
    expect(res.body.data.payment.status).toBe('PAID');
    expect(res.body.data.payment.transaction_reference).toBeDefined();

    // Verify appointment status updated to CONFIRMED
    const apptRes = await request(app)
      .get(`/api/v1/appointments/${testApptId}`)
      .set('Authorization', `Bearer ${ownerToken1}`);

    expect(apptRes.body.data.status).toBe('CONFIRMED');
  });

  it('AC-16: Webhook processes events and enforces idempotency for duplicate events', async () => {
    const eventPayload = {
      id: 'evt_test_unique_idempotent_999',
      type: 'checkout.session.completed',
      client_reference_id: String(paymentId),
      data: {
        object: {
          id: 'cs_test_session_idempotent',
          client_reference_id: String(paymentId),
          payment_intent: 'pi_test_intent_999',
          metadata: { paymentId: String(paymentId) },
        },
      },
    };

    // First delivery
    const res1 = await request(app)
      .post('/api/v1/payments/webhook/stripe')
      .set('stripe-signature', 'mock_valid_signature')
      .send(eventPayload);

    expect(res1.status).toBe(200);
    expect(res1.body.received).toBe(true);

    // Duplicate delivery with same event ID (AC-16 idempotency)
    const res2 = await request(app)
      .post('/api/v1/payments/webhook/stripe')
      .set('stripe-signature', 'mock_valid_signature')
      .send(eventPayload);

    expect(res2.status).toBe(200);
    expect(res2.body.idempotent).toBe(true);
  });
});
