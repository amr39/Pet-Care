const db = require('../src/config/db');

async function setupTestDb() {
  await db.initDb({ memory: true });
}

async function teardownTestDb() {
  await db.close();
}

module.exports = {
  setupTestDb,
  teardownTestDb,
};
