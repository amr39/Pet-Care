const bcrypt = require('bcryptjs');
const db = require('../src/config/db');
const UserModel = require('../src/models/UserModel');

async function createAdmin() {
  if (process.env.NODE_ENV !== 'production') {
    throw new Error('Production mode required.');
  }

  const email = (process.env.ADMIN_EMAIL || '')
    .trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!email || password.length < 16 ||
      Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Valid ADMIN_EMAIL and a 16+ character ADMIN_PASSWORD are required (maximum 72 bytes).');
  }

  await db.initDb();

  const admins = await UserModel.findAll({ role: 'ADMIN' });

  if (admins.length > 0) {
    throw new Error('An administrator already exists.');
  }

  const hash = await bcrypt.hash(password, 12);

  await UserModel.create({
    email,
    passwordHash: hash,
    fullName: process.env.ADMIN_NAME || 'PetCare Admin',
    role: 'ADMIN',
  });

  console.log('Administrator created successfully.');
}

createAdmin()
  .catch(err => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => db.close());
