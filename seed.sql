-- =====================================================================
-- PetCare - Seed Data (Realistic Demonstration & Development Data)
-- Passwords:
-- Admin: AdminPass123!
-- Vets:  VetPass123!
-- Owners: OwnerPass123!
-- =====================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- 1. Insert Users
-- Hashes generated via bcryptjs (10 rounds):
-- Admin: $2b$10$YlmHl2rYnw.czOF9IHi85Ohmyo/d.JLbLRSvYH7XPb709Ypwottmy
-- Vet:   $2b$10$Fz7tqxv7WRXKm1q25f/QJu.qL.kAcEHp669AlgkI4JmDHcko9klve
-- Owner: $2b$10$YZrjjH6Zl4TZ7/JwU76eaO96ZjsufZNz69Za6sVba1Q/f.Gq6yQi2

INSERT INTO users (id, email, password_hash, full_name, role, phone, address, is_active) VALUES
(1, 'admin@petcare.local', '$2b$10$YlmHl2rYnw.czOF9IHi85Ohmyo/d.JLbLRSvYH7XPb709Ypwottmy', 'System Administrator', 'ADMIN', '+1-555-0100', '100 Medical Center Blvd, Suite 10, Metro City', 1),
(2, 'dr.smith@petcare.local', '$2b$10$Fz7tqxv7WRXKm1q25f/QJu.qL.kAcEHp669AlgkI4JmDHcko9klve', 'Dr. Emily Smith, DVM', 'VET', '+1-555-0101', 'Veterinary Wing A, PetCare Hospital', 1),
(3, 'dr.garcia@petcare.local', '$2b$10$Fz7tqxv7WRXKm1q25f/QJu.qL.kAcEHp669AlgkI4JmDHcko9klve', 'Dr. Carlos Garcia, DVM', 'VET', '+1-555-0102', 'Surgical Pavilion B, PetCare Hospital', 1),
(4, 'john.doe@example.com', '$2b$10$YZrjjH6Zl4TZ7/JwU76eaO96ZjsufZNz69Za6sVba1Q/f.Gq6yQi2', 'John Doe', 'OWNER', '+1-555-0201', '742 Evergreen Terrace, Springfield', 1),
(5, 'sarah.jenkins@example.com', '$2b$10$YZrjjH6Zl4TZ7/JwU76eaO96ZjsufZNz69Za6sVba1Q/f.Gq6yQi2', 'Sarah Jenkins', 'OWNER', '+1-555-0202', '124 Conch Street, Pacific Pines', 1),
(6, 'michael.brown@example.com', '$2b$10$YZrjjH6Zl4TZ7/JwU76eaO96ZjsufZNz69Za6sVba1Q/f.Gq6yQi2', 'Michael Brown', 'OWNER', '+1-555-0203', '456 Elmwood Drive, Maplewood', 1);

-- 2. Insert Veterinarians
INSERT INTO veterinarians (id, user_id, specialty, license_number, bio, consultation_fee, is_active) VALUES
(1, 2, 'Canine & Feline Internal Medicine', 'VET-NY-89421', 'Board-certified specialist with over 10 years of experience in companion animal preventive medicine, diagnostics, and wellness nutrition.', 60.00, 1),
(2, 3, 'Veterinary Surgery & Orthopedics', 'VET-NY-91254', 'Expert veterinary orthopedic surgeon specializing in soft-tissue procedures, joint rehabilitation, and critical care emergency surgery.', 85.00, 1);

-- 3. Insert Services
INSERT INTO services (id, name, description, price, currency, duration_minutes, is_active) VALUES
(1, 'General Wellness Examination', 'Comprehensive physical examination covering vital signs, heart, lungs, eyes, ears, coat, and musculoskeletal health.', 55.00, 'USD', 30, 1),
(2, 'Comprehensive Core Vaccination', 'Standard booster vaccination panel tailored to age, species, and lifestyle requirements.', 45.00, 'USD', 30, 1),
(3, 'Dental Cleaning & Oral Care', 'Ultrasonic dental scaling, polishing, and complete oral cavity health assessment under veterinary supervision.', 120.00, 'USD', 60, 1),
(4, 'Orthopedic & Joint Consultation', 'Specialized physical evaluation of gait, joint range of motion, and structural mobility.', 95.00, 'USD', 45, 1),
(5, 'Emergency & Urgent Triage', 'Rapid assessment and immediate clinical intervention for acute injuries or unexpected illness symptoms.', 80.00, 'USD', 30, 1),
(6, 'Nutritional & Allergy Consultation', 'Customized dietary planning for metabolic balance, food sensitivities, and healthy weight management.', 40.00, 'USD', 30, 1);

-- 4. Insert Vet Availability (Monday to Friday, 09:00 to 17:00)
-- Days: 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri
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

-- 5. Insert Pets
INSERT INTO pets (id, owner_id, name, species, breed, date_of_birth, gender, weight_kg, image_url, is_active) VALUES
(1, 4, 'Max', 'Dog', 'Golden Retriever', '2021-04-12', 'MALE', 31.50, 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=600&q=80', 1),
(2, 4, 'Bella', 'Cat', 'Siamese', '2022-08-19', 'FEMALE', 4.20, 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80', 1),
(3, 5, 'Luna', 'Dog', 'French Bulldog', '2023-01-05', 'FEMALE', 11.80, 'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=600&q=80', 1),
(4, 6, 'Charlie', 'Cat', 'European Shorthair', '2020-11-23', 'MALE', 5.10, 'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=600&q=80', 1);

-- 6. Insert Sample Appointments
INSERT INTO appointments (id, appointment_reference, owner_id, pet_id, vet_id, service_id, service_price_snapshot, currency, start_time, end_time, status, notes) VALUES
(1, 'APPT-2026-001', 4, 1, 1, 1, 55.00, 'USD', '2026-10-10 10:00:00', '2026-10-10 10:30:00', 'COMPLETED', 'Routine bi-annual wellness examination.'),
(2, 'APPT-2026-002', 4, 2, 1, 2, 45.00, 'USD', '2026-10-12 11:00:00', '2026-10-12 11:30:00', 'COMPLETED', 'Annual rabies and feline core booster.'),
(3, 'APPT-2026-003', 5, 3, 2, 4, 95.00, 'USD', '2026-10-20 14:00:00', '2026-10-20 14:45:00', 'CONFIRMED', 'Follow-up consultation on right hind leg mobility.'),
(4, 'APPT-2026-004', 6, 4, 1, 3, 120.00, 'USD', '2026-10-22 09:30:00', '2026-10-22 10:30:00', 'PENDING', 'Dental tartar accumulation check.');

-- 7. Insert Appointment Status History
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

-- 8. Insert Medical Records
INSERT INTO medical_records (id, pet_id, vet_id, appointment_id, examination_date, diagnosis, treatment, notes) VALUES
(1, 1, 1, 1, '2026-10-10', 'Healthy adult canine in ideal physical condition. Mild seasonal dermatitis on lower abdomen.', 'Topical antiseptic shampoo twice weekly. Probiotic dietary supplement.', 'Patient is alert and responsive. Heart and lung sounds clear. Body condition score 5/9.'),
(2, 2, 1, 2, '2026-10-12', 'Healthy feline. Excellent oral health and coat sheen.', 'Administered FVRCP annual booster subcutaneously in right shoulder.', 'Temperature normal (38.4C). No adverse post-vaccination reactions observed during observation period.');

-- 9. Insert Vaccinations
INSERT INTO vaccinations (id, pet_id, medical_record_id, vaccine_name, administration_date, next_due_date, batch_number, notes) VALUES
(1, 1, 1, 'Rabies 3-Year Booster', '2025-05-15', '2028-05-15', 'RAB-9921-X', 'Administered right rear limb.'),
(2, 1, 1, 'DHPP Canine Core Booster', '2026-04-10', '2027-04-10', 'DHPP-552-A', 'Annual canine core vaccination.'),
(3, 2, 2, 'FVRCP Feline Core Booster', '2026-10-12', '2027-10-12', 'FVR-774-B', 'Feline viral rhinotracheitis, calicivirus, and panleukopenia.'),
(4, 3, NULL, 'Canine Bordetella (Kennel Cough)', '2026-08-01', '2027-02-01', 'BOR-331-C', 'Oral mucosal administration.');

-- 10. Insert Payments (Test/Sandbox data)
INSERT INTO payments (id, appointment_id, amount, currency, status, provider_name, transaction_reference, checkout_session_id, idempotency_key, paid_at) VALUES
(1, 1, 55.00, 'USD', 'PAID', 'stripe', 'ch_test_3N8xYzLkdIwHub1a0PetCare', 'cs_test_a1b2c3d4e5f6g7h8i9j0', 'idemp_appt_1_seed', '2026-10-10 09:55:00'),
(2, 2, 45.00, 'USD', 'PAID', 'stripe', 'ch_test_9M2kLpQrtVbEwX7z8PetCare', 'cs_test_k1l2m3n4o5p6q7r8s9t0', 'idemp_appt_2_seed', '2026-10-12 10:45:00'),
(3, 3, 95.00, 'USD', 'PAID', 'stripe', 'ch_test_7P4qRsTuVwXyZaBcDePetCare', 'cs_test_u1v2w3x4y5z6a7b8c9d0', 'idemp_appt_3_seed', '2026-10-15 12:30:00'),
(4, 4, 120.00, 'USD', 'PENDING', 'stripe', NULL, 'cs_test_pending_appt_4_dummy', 'idemp_appt_4_seed', NULL);

-- 11. Insert Payment Events
INSERT INTO payment_events (payment_id, event_id, event_type, payload, status) VALUES
(1, 'evt_test_checkout_completed_1', 'checkout.session.completed', '{"id":"evt_test_checkout_completed_1","type":"checkout.session.completed","data":{"object":{"id":"cs_test_a1b2c3d4e5f6g7h8i9j0","payment_status":"paid"}}}', 'PROCESSED'),
(2, 'evt_test_checkout_completed_2', 'checkout.session.completed', '{"id":"evt_test_checkout_completed_2","type":"checkout.session.completed","data":{"object":{"id":"cs_test_k1l2m3n4o5p6q7r8s9t0","payment_status":"paid"}}}', 'PROCESSED'),
(3, 'evt_test_checkout_completed_3', 'checkout.session.completed', '{"id":"evt_test_checkout_completed_3","type":"checkout.session.completed","data":{"object":{"id":"cs_test_u1v2w3x4y5z6a7b8c9d0","payment_status":"paid"}}}', 'PROCESSED');

SET FOREIGN_KEY_CHECKS = 1;
