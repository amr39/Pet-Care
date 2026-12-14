const fs = require('fs');
const path = require('path');
const config = require('./env');

let mysqlPool = null;
let sqliteDb = null;
let activeClient = 'sqlite';

/**
 * Initializes the database connection pool or SQLite instance.
 */
async function initDb(options = {}) {
  const clientType = options.client || config.db.client;
  
  if (clientType === 'mysql') {
    try {
      const mysql = require('mysql2/promise');
      mysqlPool = mysql.createPool({
        host: config.db.host,
        port: config.db.port,
        user: config.db.user,
        password: config.db.password,
        database: config.db.database,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        decimalNumbers: true,
      });
      // Test connectivity
      const conn = await mysqlPool.getConnection();
      conn.release();
      activeClient = 'mysql';
      console.log(`[Database] Connected successfully to MySQL at ${config.db.host}:${config.db.port}/${config.db.database}`);
      return;
    } catch (err) {
      console.warn(`[Database] MySQL connection failed (${err.message}). Falling back to embedded SQLite.`);
    }
  }

  // SQLite fallback
  activeClient = 'sqlite';
  const { DatabaseSync } = require('node:sqlite');
  
  const dbPath = options.memory ? ':memory:' : (options.file || config.db.sqliteFile);
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  sqliteDb = new DatabaseSync(dbPath);
  sqliteDb.exec('PRAGMA foreign_keys = ON;');
  
  setupSqliteTablesAndSeed(sqliteDb);
  console.log(`[Database] SQLite active (${dbPath === ':memory:' ? 'In-Memory' : dbPath})`);
}

function setupSqliteTablesAndSeed(db) {
  // Check if tables already exist
  const tableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users';").all();
  if (tableCheck.length > 0) {
    return; // Already initialized
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'OWNER',
      phone TEXT,
      address TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS veterinarians (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      specialty TEXT NOT NULL,
      license_number TEXT,
      bio TEXT,
      consultation_fee REAL NOT NULL DEFAULT 50.00,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS pets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      species TEXT NOT NULL,
      breed TEXT,
      date_of_birth TEXT,
      gender TEXT NOT NULL DEFAULT 'UNKNOWN',
      weight_kg REAL,
      image_url TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      price REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      duration_minutes INTEGER NOT NULL DEFAULT 30,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS vet_availability (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vet_id INTEGER NOT NULL,
      day_of_week INTEGER NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      slot_duration_minutes INTEGER NOT NULL DEFAULT 30,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (vet_id) REFERENCES veterinarians(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      appointment_reference TEXT NOT NULL UNIQUE,
      owner_id INTEGER NOT NULL,
      pet_id INTEGER NOT NULL,
      vet_id INTEGER NOT NULL,
      service_id INTEGER NOT NULL,
      service_price_snapshot REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      start_time DATETIME NOT NULL,
      end_time DATETIME NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      notes TEXT,
      cancellation_reason TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE RESTRICT,
      FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE RESTRICT,
      FOREIGN KEY (vet_id) REFERENCES veterinarians(id) ON DELETE RESTRICT,
      FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS appointment_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      appointment_id INTEGER NOT NULL,
      previous_status TEXT,
      new_status TEXT NOT NULL,
      changed_by_user_id INTEGER,
      reason TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
      FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS medical_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pet_id INTEGER NOT NULL,
      vet_id INTEGER NOT NULL,
      appointment_id INTEGER,
      examination_date TEXT NOT NULL,
      diagnosis TEXT NOT NULL,
      treatment TEXT NOT NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE RESTRICT,
      FOREIGN KEY (vet_id) REFERENCES veterinarians(id) ON DELETE RESTRICT,
      FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS vaccinations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pet_id INTEGER NOT NULL,
      medical_record_id INTEGER,
      vaccine_name TEXT NOT NULL,
      administration_date TEXT NOT NULL,
      next_due_date TEXT,
      batch_number TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE RESTRICT,
      FOREIGN KEY (medical_record_id) REFERENCES medical_records(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      appointment_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      status TEXT NOT NULL DEFAULT 'PENDING',
      provider_name TEXT NOT NULL DEFAULT 'stripe',
      transaction_reference TEXT,
      checkout_session_id TEXT,
      idempotency_key TEXT UNIQUE,
      paid_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS payment_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payment_id INTEGER NOT NULL,
      event_id TEXT NOT NULL UNIQUE,
      event_type TEXT NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PROCESSED',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE
    );
  `);

 // Seed default demonstration records
if (config.env !== 'production') {
  db.exec(`
    INSERT INTO users (id, email, password_hash, full_name, role, phone, address, is_active) VALUES
    (1, 'admin@petcare.local', '$2b$10$YlmHl2rYnw.czOF9IHi85Ohmyo/d.JLbLRSvYH7XPb709Ypwottmy', 'System Administrator', 'ADMIN', '+1-555-0100', '100 Medical Center Blvd, Metro City', 1),
    (2, 'dr.smith@petcare.local', '$2b$10$Fz7tqxv7WRXKm1q25f/QJu.qL.kAcEHp669AlgkI4JmDHcko9klve', 'Dr. Emily Smith, DVM', 'VET', '+1-555-0101', 'Veterinary Wing A, PetCare Hospital', 1),
    (3, 'dr.garcia@petcare.local', '$2b$10$Fz7tqxv7WRXKm1q25f/QJu.qL.kAcEHp669AlgkI4JmDHcko9klve', 'Dr. Carlos Garcia, DVM', 'VET', '+1-555-0102', 'Surgical Pavilion B, PetCare Hospital', 1),
    (4, 'john.doe@example.com', '$2b$10$YZrjjH6Zl4TZ7/JwU76eaO96ZjsufZNz69Za6sVba1Q/f.Gq6yQi2', 'John Doe', 'OWNER', '+1-555-0201', '742 Evergreen Terrace, Springfield', 1),
    (5, 'sarah.jenkins@example.com', '$2b$10$YZrjjH6Zl4TZ7/JwU76eaO96ZjsufZNz69Za6sVba1Q/f.Gq6yQi2', 'Sarah Jenkins', 'OWNER', '+1-555-0202', '124 Conch Street, Pacific Pines', 1),
    (6, 'michael.brown@example.com', '$2b$10$YZrjjH6Zl4TZ7/JwU76eaO96ZjsufZNz69Za6sVba1Q/f.Gq6yQi2', 'Michael Brown', 'OWNER', '+1-555-0203', '456 Elmwood Drive, Maplewood', 1);

    INSERT INTO veterinarians (id, user_id, specialty, license_number, bio, consultation_fee, is_active) VALUES
    (1, 2, 'Canine & Feline Internal Medicine', 'VET-NY-89421', 'Board-certified specialist in companion animal preventive medicine, diagnostics, and wellness nutrition.', 60.00, 1),
    (2, 3, 'Veterinary Surgery & Orthopedics', 'VET-NY-91254', 'Expert veterinary orthopedic surgeon specializing in soft-tissue procedures and rehabilitation.', 85.00, 1);

    INSERT INTO services (id, name, description, price, currency, duration_minutes, is_active) VALUES
    (1, 'General Wellness Examination', 'Comprehensive physical examination covering vital signs, heart, lungs, eyes, ears, and coat.', 55.00, 'USD', 30, 1),
    (2, 'Comprehensive Core Vaccination', 'Standard booster vaccination panel tailored to age, species, and lifestyle requirements.', 45.00, 'USD', 30, 1),
    (3, 'Dental Cleaning & Oral Care', 'Ultrasonic dental scaling, polishing, and complete oral cavity health assessment.', 120.00, 'USD', 60, 1),
    (4, 'Orthopedic & Joint Consultation', 'Specialized physical evaluation of gait, joint range of motion, and structural mobility.', 95.00, 'USD', 45, 1),
    (5, 'Emergency & Urgent Triage', 'Rapid assessment and immediate clinical intervention for acute injuries or unexpected symptoms.', 80.00, 'USD', 30, 1),
    (6, 'Nutritional & Allergy Consultation', 'Customized dietary planning for metabolic balance, food sensitivities, and healthy weight.', 40.00, 'USD', 30, 1);

    INSERT INTO vet_availability (id, vet_id, day_of_week, start_time, end_time, slot_duration_minutes, is_active) VALUES
    (1, 1, 1, '09:00:00', '17:00:00', 30, 1),
    (2, 1, 2, '09:00:00', '17:00:00', 30, 1),
    (3, 1, 3, '09:00:00', '17:00:00', 30, 1),
    (4, 1, 4, '09:00:00', '17:00:00', 30, 1),
    (5, 1, 5, '09:00:00', '17:00:00', 30, 1),
    (6, 2, 1, '10:00:00', '18:00:00', 30, 1),
    (7, 2, 2, '10:00:00', '18:00:00', 30, 1),
    (8, 2, 3, '10:00:00', '18:00:00', 30, 1),
    (9, 2, 4, '10:00:00', '18:00:00', 30, 1),
    (10, 2, 5, '10:00:00', '18:00:00', 30, 1);

    INSERT INTO pets (id, owner_id, name, species, breed, date_of_birth, gender, weight_kg, image_url, is_active) VALUES
    (1, 4, 'Max', 'Dog', 'Golden Retriever', '2021-04-12', 'MALE', 31.50, 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=600&q=80', 1),
    (2, 4, 'Bella', 'Cat', 'Siamese', '2022-08-19', 'FEMALE', 4.20, 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80', 1),
    (3, 5, 'Luna', 'Dog', 'French Bulldog', '2023-01-05', 'FEMALE', 11.80, 'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=600&q=80', 1),
    (4, 6, 'Charlie', 'Cat', 'European Shorthair', '2020-11-23', 'MALE', 5.10, 'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=600&q=80', 1);

    INSERT INTO appointments (id, appointment_reference, owner_id, pet_id, vet_id, service_id, service_price_snapshot, currency, start_time, end_time, status, notes) VALUES
    (1, 'APPT-2026-001', 4, 1, 1, 1, 55.00, 'USD', '2026-10-10 10:00:00', '2026-10-10 10:30:00', 'COMPLETED', 'Routine bi-annual wellness examination.'),
    (2, 'APPT-2026-002', 4, 2, 1, 2, 45.00, 'USD', '2026-10-12 11:00:00', '2026-10-12 11:30:00', 'COMPLETED', 'Annual rabies and feline core booster.'),
    (3, 'APPT-2026-003', 5, 3, 2, 4, 95.00, 'USD', '2026-10-20 14:00:00', '2026-10-20 14:45:00', 'CONFIRMED', 'Follow-up consultation on right hind leg mobility.'),
    (4, 'APPT-2026-004', 6, 4, 1, 3, 120.00, 'USD', '2026-10-22 09:30:00', '2026-10-22 10:30:00', 'PENDING', 'Dental tartar accumulation check.');

    INSERT INTO appointment_status_history (appointment_id, previous_status, new_status, changed_by_user_id, reason) VALUES
    (1, NULL, 'PENDING', 4, 'Appointment booked by pet owner'),
    (1, 'PENDING', 'CONFIRMED', 2, 'Confirmed by clinic staff'),
    (1, 'CONFIRMED', 'COMPLETED', 2, 'Consultation completed'),
    (2, NULL, 'PENDING', 4, 'Appointment booked by pet owner'),
    (2, 'PENDING', 'CONFIRMED', 2, 'Confirmed upon payment clearance'),
    (2, 'CONFIRMED', 'COMPLETED', 2, 'Vaccination administered'),
    (3, NULL, 'PENDING', 5, 'Appointment booked by pet owner'),
    (3, 'PENDING', 'CONFIRMED', 3, 'Confirmed by Dr. Garcia'),
    (4, NULL, 'PENDING', 6, 'Appointment booked by pet owner');

    INSERT INTO medical_records (id, pet_id, vet_id, appointment_id, examination_date, diagnosis, treatment, notes) VALUES
    (1, 1, 1, 1, '2026-10-10', 'Healthy adult canine in ideal physical condition. Mild seasonal dermatitis on lower abdomen.', 'Topical antiseptic shampoo twice weekly. Probiotic dietary supplement.', 'Patient is alert and responsive. Body condition score 5/9.'),
    (2, 2, 1, 2, '2026-10-12', 'Healthy feline. Excellent oral health and coat sheen.', 'Administered FVRCP annual booster subcutaneously in right shoulder.', 'Temperature normal (38.4C). No adverse reactions.');

    INSERT INTO vaccinations (id, pet_id, medical_record_id, vaccine_name, administration_date, next_due_date, batch_number, notes) VALUES
    (1, 1, 1, 'Rabies 3-Year Booster', '2025-05-15', '2028-05-15', 'RAB-9921-X', 'Administered right rear limb.'),
    (2, 1, 1, 'DHPP Canine Core Booster', '2026-04-10', '2027-04-10', 'DHPP-552-A', 'Annual canine core vaccination.'),
    (3, 2, 2, 'FVRCP Feline Core Booster', '2026-10-12', '2027-10-12', 'FVR-774-B', 'Feline viral rhinotracheitis, calicivirus, and panleukopenia.'),
    (4, 3, NULL, 'Canine Bordetella (Kennel Cough)', '2026-08-01', '2027-02-01', 'BOR-331-C', 'Oral mucosal administration.');

    INSERT INTO payments (id, appointment_id, amount, currency, status, provider_name, transaction_reference, checkout_session_id, idempotency_key, paid_at) VALUES
    (1, 1, 55.00, 'USD', 'PAID', 'stripe', 'ch_test_3N8xYzLkdIwHub1a0PetCare', 'cs_test_a1b2c3d4e5f6g7h8i9j0', 'idemp_appt_1_seed', '2026-10-10 09:55:00'),
    (2, 2, 45.00, 'USD', 'PAID', 'stripe', 'ch_test_9M2kLpQrtVbEwX7z8PetCare', 'cs_test_k1l2m3n4o5p6q7r8s9t0', 'idemp_appt_2_seed', '2026-10-12 10:45:00'),
    (3, 3, 95.00, 'USD', 'PAID', 'stripe', 'ch_test_7P4qRsTuVwXyZaBcDePetCare', 'cs_test_u1v2w3x4y5z6a7b8c9d0', 'idemp_appt_3_seed', '2026-10-15 12:30:00'),
    (4, 4, 120.00, 'USD', 'PENDING', 'stripe', NULL, 'cs_test_pending_appt_4_dummy', 'idemp_appt_4_seed', NULL);

    INSERT INTO payment_events (payment_id, event_id, event_type, payload, status) VALUES
    (1, 'evt_test_checkout_completed_1', 'checkout.session.completed', '{"id":"evt_test_checkout_completed_1","type":"checkout.session.completed","data":{"object":{"id":"cs_test_a1b2c3d4e5f6g7h8i9j0","payment_status":"paid"}}}', 'PROCESSED'),
    (2, 'evt_test_checkout_completed_2', 'checkout.session.completed', '{"id":"evt_test_checkout_completed_2","type":"checkout.session.completed","data":{"object":{"id":"cs_test_k1l2m3n4o5p6q7r8s9t0","payment_status":"paid"}}}', 'PROCESSED'),
    (3, 'evt_test_checkout_completed_3', 'checkout.session.completed', '{"id":"evt_test_checkout_completed_3","type":"checkout.session.completed","data":{"object":{"id":"cs_test_u1v2w3x4y5z6a7b8c9d0","payment_status":"paid"}}}', 'PROCESSED');
   `);
  }
}

/**
 * Universal query runner matching the `[rows, fields]` interface of mysql2/promise.
 */
async function query(sql, params = []) {
  if (activeClient === 'mysql' && mysqlPool) {
    return await mysqlPool.query(sql, params);
  }

  // SQLite execution
  if (!sqliteDb) {
    await initDb();
  }

  const trimmedSql = sql.trim();
  const isSelect = /^SELECT|^PRAGMA|^SHOW|^DESCRIBE/i.test(trimmedSql);

  // Normalize parameters: undefined -> null, boolean -> 1/0
  const normalizedParams = (params || []).map(p => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    return p;
  });

  if (isSelect) {
    const stmt = sqliteDb.prepare(trimmedSql);
    const rows = stmt.all(...normalizedParams);
    return [rows, null];
  } else {
    const stmt = sqliteDb.prepare(trimmedSql);
    const info = stmt.run(...normalizedParams);
    return [{
      insertId: Number(info.lastInsertRowid),
      affectedRows: info.changes,
      changedRows: info.changes,
    }, null];
  }
}

/**
 * Execute within a transaction with callback
 */
async function transaction(callback) {
  if (activeClient === 'mysql' && mysqlPool) {
    const conn = await mysqlPool.getConnection();
    await conn.beginTransaction();
    try {
      const result = await callback({
        query: (sql, params) => conn.query(sql, params),
      });
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  // SQLite transaction
  if (!sqliteDb) {
    await initDb();
  }
  sqliteDb.exec('BEGIN TRANSACTION;');
  try {
    const result = await callback({
      query: (sql, params) => query(sql, params),
    });
    sqliteDb.exec('COMMIT;');
    return result;
  } catch (err) {
    sqliteDb.exec('ROLLBACK;');
    throw err;
  }
}

async function close() {
  if (mysqlPool) {
    await mysqlPool.end();
    mysqlPool = null;
  }
  if (sqliteDb) {
    sqliteDb.close();
    sqliteDb = null;
  }
}

function getActiveClient() {
  return activeClient;
}

module.exports = {
  initDb,
  query,
  transaction,
  close,
  getActiveClient,
};
