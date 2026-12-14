const request = require('supertest');
const app = require('../src/app');
const { setupTestDb, teardownTestDb } = require('./testHelper');

let ownerToken1;
let ownerToken2;

beforeAll(async () => {
  await setupTestDb();

  // Log in Owner 1 (John Doe, id=4)
  const res1 = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'john.doe@example.com', password: 'OwnerPass123!' });
  ownerToken1 = res1.body.data.token;

  // Log in Owner 2 (Sarah Jenkins, id=5)
  const res2 = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'sarah.jenkins@example.com', password: 'OwnerPass123!' });
  ownerToken2 = res2.body.data.token;
});

afterAll(async () => {
  await teardownTestDb();
});

describe('Pet Management API', () => {
  let createdPetId;

  it('AC-06: Allows an owner to retrieve their own pets', async () => {
    const res = await request(app)
      .get('/api/v1/pets')
      .set('Authorization', `Bearer ${ownerToken1}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    // John Doe owns Max and Bella from seed data
    expect(res.body.data.length).toBeGreaterThanOrEqual(2);
    expect(res.body.data.every(p => p.owner_id === 4)).toBe(true);
  });

  it('AC-06: Allows an owner to create a new pet profile', async () => {
    const res = await request(app)
      .post('/api/v1/pets')
      .set('Authorization', `Bearer ${ownerToken1}`)
      .send({
        name: 'Rocky',
        species: 'Dog',
        breed: 'Border Collie',
        dateOfBirth: '2022-03-15',
        gender: 'MALE',
        weightKg: 20.5,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Rocky');
    expect(res.body.data.owner_id).toBe(4);
    createdPetId = res.body.data.id;
  });

  it('Retrieves detailed pet profile including medical and appointment history', async () => {
    const res = await request(app)
      .get(`/api/v1/pets/${createdPetId}`)
      .set('Authorization', `Bearer ${ownerToken1}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Rocky');
  });

  it('AC-05: IDOR Protection - Owner 2 CANNOT access Owner 1\'s pet', async () => {
    const res = await request(app)
      .get(`/api/v1/pets/${createdPetId}`)
      .set('Authorization', `Bearer ${ownerToken2}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN_PET_ACCESS');
  });

  it('Allows the rightful owner to update pet details', async () => {
    const res = await request(app)
      .patch(`/api/v1/pets/${createdPetId}`)
      .set('Authorization', `Bearer ${ownerToken1}`)
      .send({
        weightKg: 22.0,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.weight_kg).toBe(22.0);
  });

  it('Allows deleting an eligible pet with no medical/appointment history', async () => {
    const res = await request(app)
      .delete(`/api/v1/pets/${createdPetId}`)
      .set('Authorization', `Bearer ${ownerToken1}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.action).toBe('DELETED');
  });

  it('Applies safe deactivation policy for pets with clinical/appointment history', async () => {
    // Pet 1 (Max) has historical appointments in seed data
    const res = await request(app)
      .delete('/api/v1/pets/1')
      .set('Authorization', `Bearer ${ownerToken1}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.action).toBe('DEACTIVATED');
  });
});
