# REST API Specification (v1)
## Base Path: `/api/v1`

All responses follow the standardized JSON envelope format:

### Success Envelope
```json
{
  "success": true,
  "data": { ... }
}
```

### Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable description."
  }
}
```

---

## 1. Authentication & Profile
- `POST /api/v1/auth/register`
  - Body: `{ email, password, fullName, phone, address }`
  - Status: `201 Created`
  - Response: `{ user: { id, email, fullName, role }, token }`
- `POST /api/v1/auth/login`
  - Body: `{ email, password }`
  - Status: `200 OK`
  - Sets HttpOnly `token` cookie and returns JWT payload.
- `POST /api/v1/auth/logout`
  - Status: `200 OK`
  - Clears authentication cookie.
- `GET /api/v1/auth/me`
  - Headers: `Authorization: Bearer <token>`
  - Status: `200 OK`
  - Returns authenticated user details and linked veterinarian profile if applicable.
- `PATCH /api/v1/users/me`
  - Body: `{ fullName?, phone?, address? }`
  - Status: `200 OK`

---

## 2. Pet Profiles
- `GET /api/v1/pets`
  - Query: `ownerId?` (Admin/Vet only)
  - Status: `200 OK`
  - Returns array of active pet profiles.
- `POST /api/v1/pets`
  - Body: `{ name, species, breed?, dateOfBirth?, gender?, weightKg?, imageUrl? }`
  - Status: `201 Created`
- `GET /api/v1/pets/:petId`
  - Status: `200 OK` | `403 Forbidden` (IDOR check)
  - Returns pet profile including recent appointments, vaccinations, and medical records.
- `PATCH /api/v1/pets/:petId`
  - Body: `{ name?, breed?, weightKg?, imageUrl? }`
  - Status: `200 OK`
- `DELETE /api/v1/pets/:petId`
  - Status: `200 OK`
  - Enforces safe deactivation policy if medical/appointment records exist.

---

## 3. Veterinary Services
- `GET /api/v1/services`
  - Query: `all=true` (Admin only)
  - Status: `200 OK`
  - Returns catalog of active clinical services.
- `POST /api/v1/services` *(Admin only)*
  - Body: `{ name, description, price, durationMinutes, currency?, isActive? }`
  - Status: `201 Created`
- `PATCH /api/v1/services/:serviceId` *(Admin only)*
  - Body: `{ name?, description?, price?, durationMinutes?, isActive? }`
  - Status: `200 OK`

---

## 4. Veterinarians & Availability
- `GET /api/v1/veterinarians`
  - Status: `200 OK`
  - Returns active doctor profiles with specialties, bios, and consultation fees.
- `GET /api/v1/veterinarians/:vetId/availability`
  - Query: `date=YYYY-MM-DD`
  - Status: `200 OK`
  - Returns dynamic time slots with `available: true/false` reflecting working hours and existing reservations.
- `PUT /api/v1/veterinarians/:vetId/availability` *(Vet/Admin)*
  - Body: `{ schedules: [{ dayOfWeek, startTime, endTime, slotDurationMinutes }] }`
  - Status: `200 OK`

---

## 5. Appointments Workflow
- `GET /api/v1/appointments`
  - Query: `status?`, `vetId?`, `date?`
  - Status: `200 OK`
- `POST /api/v1/appointments` *(Owner only)*
  - Body: `{ petId, vetId, serviceId, startTime, notes? }`
  - Status: `201 Created` | `409 Conflict` (overlapping reservation rejection)
- `GET /api/v1/appointments/:appointmentId`
  - Status: `200 OK` | `403 Forbidden`
  - Returns appointment details with audit trail history and payment events.
- `POST /api/v1/appointments/:appointmentId/cancel`
  - Body: `{ reason? }`
  - Status: `200 OK`
- `PATCH /api/v1/appointments/:appointmentId/status` *(Vet/Admin)*
  - Body: `{ status: 'CONFIRMED'|'COMPLETED'|'REJECTED', reason? }`
  - Status: `200 OK` | `400 Bad Request` (invalid state transition)

---

## 6. Clinical & Vaccination Records
- `GET /api/v1/pets/:petId/medical-records`
  - Status: `200 OK` (IDOR protected)
- `POST /api/v1/pets/:petId/medical-records` *(Vet/Admin only)*
  - Body: `{ examinationDate, diagnosis, treatment, notes?, appointmentId? }`
  - Status: `201 Created`
- `GET /api/v1/medical-records/:recordId`
  - Status: `200 OK`
- `PATCH /api/v1/medical-records/:recordId` *(Author Vet/Admin)*
  - Body: `{ diagnosis?, treatment?, notes? }`
  - Status: `200 OK`
- `GET /api/v1/pets/:petId/vaccinations`
  - Status: `200 OK`
- `POST /api/v1/pets/:petId/vaccinations` *(Vet/Admin only)*
  - Body: `{ vaccineName, administrationDate, nextDueDate?, batchNumber?, notes? }`
  - Status: `201 Created`

---

## 7. Payments & Webhooks
- `POST /api/v1/appointments/:appointmentId/payments`
  - Status: `200 OK`
  - Returns checkout URL and session ID.
- `GET /api/v1/payments/:paymentId`
  - Status: `200 OK`
- `POST /api/v1/payments/:paymentId/verify`
  - Status: `200 OK`
  - Queries provider adapter authoritatively, confirms appointment on clearance.
- `POST /api/v1/payments/webhook/:provider`
  - Headers: `stripe-signature: <sig>`
  - Status: `200 OK`
  - Verifies cryptographic signature and processes event idempotently.

---

## 8. Administration Console
- `GET /api/v1/admin/dashboard`
  - Status: `200 OK`
  - Computes hospital KPI counts and revenue metrics.
- `GET /api/v1/admin/users`
  - Status: `200 OK`
- `PATCH /api/v1/admin/users/:userId/status`
  - Body: `{ isActive: boolean }`
  - Status: `200 OK`
- `POST /api/v1/admin/veterinarians`
  - Body: `{ email, password, fullName, specialty, consultationFee, licenseNumber, bio }`
  - Status: `201 Created`
- `GET /api/v1/admin/appointments`
  - Status: `200 OK`
- `GET /api/v1/admin/payments`
  - Status: `200 OK`
