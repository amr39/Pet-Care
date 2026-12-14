# 🐾 PetCare – Pet Health & Veterinary Management System

PetCare is a full-stack responsive web application that connects pet owners with certified veterinarians and clinical staff. It provides electronic health records (EHR), automated immunization tracking, concurrency-safe online appointment reservations, and secure online payments.

Built with **Node.js, Express.js, MySQL 8.0 (with zero-config SQLite fallback), HTML5, Vanilla CSS3, and Vanilla JavaScript**.

---

## 🌟 Key Features

### 1. 🐕 Pet Management
- Complete profile tracking: species, breed, date of birth, gender, weight, and avatar.
- Safe deactivation policy preserves historical clinical encounters and receipts when deleting pet records.
- Comprehensive medical overview uniting appointments, diagnoses, and vaccinations in one view.

### 2. 📅 Real-Time Concurrency-Safe Appointments
- Dynamic doctor availability calculated directly from weekly schedules minus booked slots.
- Concurrency conflict protection: simultaneous booking requests cannot reserve overlapping slots.
- Service price snapshot captured at booking time to protect historical financial integrity.
- Formal status state machine: `PENDING` → `CONFIRMED` → `COMPLETED` / `CANCELLED` / `REJECTED`.
- Complete audit history table (`appointment_status_history`) for compliance.

### 3. 📋 Electronic Medical Records & Vaccinations
- Authenticated veterinarians document formal clinical diagnoses, treatments, and exam notes.
- Insecure Direct Object Reference (IDOR) protection: pet owners only have access to their own pets' medical data.
- Vaccination tracker with automatic calculation and visual highlighting of upcoming or overdue boosters.

### 4. 💳 Online Payments & Webhook Verification
- Multi-provider gateway architecture with official Stripe integration alongside an offline university demo sandbox.
- Authoritative server-side verification: browser redirects alone cannot mark transactions as paid.
- Duplicate event idempotency protection: cryptographic webhook signature verification and event audit logging.

### 5. 📊 Smart Role-Adaptive Dashboards
- **Pet Owner**: Pet cards, upcoming visit alerts, pending payment reminders, quick-booking wizard.
- **Veterinarian**: Daily agenda, patient records, rapid appointment confirmation, and clinical authoring.
- **Administrator**: Hospital-wide KPI metrics, user account management, service catalog editor, financial audit trail.

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Node.js** v18+ (tested and verified on Node.js v24)
- **npm** v9+
- Optional: **MySQL** 8.0+ (the system automatically boots with an embedded zero-config database if MySQL is not running)

### 2. Installation
```bash
# Clone the repository and navigate into the project directory
cd pet_care

# Install dependencies (already pre-installed in workspace)
npm install
```

### 3. Environment Configuration
Copy the provided `.env.example` file to `.env`:
```bash
cp .env.example .env
```
Default `.env` configuration works out of the box with zero external dependencies:
```env
PORT=3000
NODE_ENV=development
DB_CLIENT=sqlite
PAYMENT_PROVIDER=mock_sandbox
JWT_SECRET=super_secret_jwt_key_petcare_2026_unbreakable_dev_token
JWT_EXPIRES_IN=7d
BASE_URL=http://localhost:3000
```

### 4. Database Setup
- **Instant Development Mode**: Zero setup needed! When `DB_CLIENT=sqlite` (default), the database self-initializes and pre-seeds all demo accounts, veterinarians, pets, services, and schedules.
- **MySQL 8.0 Mode**:
  1. Create a MySQL database:
     ```sql
     CREATE DATABASE petcare_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
     ```
  2. Import schema and seed files:
     ```bash
     mysql -u root -p petcare_db < database/schema.sql
     mysql -u root -p petcare_db < database/seed.sql
     ```
  3. In `.env`, set `DB_CLIENT=mysql`, `DB_HOST=127.0.0.1`, `DB_USER=root`, `DB_PASSWORD=your_password`.

---

## 🧪 Automated Testing

PetCare includes a comprehensive automated test suite built with **Jest** and **Supertest** verifying authentication, role permissions, pet CRUD, scheduling concurrency, clinical records, and payment webhooks:

```bash
# Execute the automated test suite
npm test
```

### Test Suite Summary:
- `tests/auth.test.js`: Registration, duplicate email rejection (AC-02), public role restrictions (AC-03), login validation, session tokens.
- `tests/pets.test.js`: Pet creation, retrieval, updates, IDOR access protection (AC-05), safe deactivation policy.
- `tests/appointments.test.js`: Schedule calculation (AC-08), overlapping booking collision rejection (AC-09), state transitions (AC-10), cancellation rules.
- `tests/medical.test.js`: Clinical authoring restriction to veterinarians (AC-11), owner read-only history (AC-12), IDOR isolation.
- `tests/payments.test.js`: Checkout creation (AC-13), authoritative verification (AC-14 & AC-15), webhook idempotency (AC-16).

**Result**: **31 / 31 tests passing (100% green)**.

---

## 🏃 Running the Application

Start the web server:
```bash
npm start
```
Visit the application in your browser:
```
http://localhost:3000
```

---

## 🔑 Pre-Seeded Demonstration Accounts

The platform includes convenient **one-click login buttons** directly on the sign-in page:

| Role | Email | Password | Access / Capabilities |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@petcare.local` | `AdminPass123!` | KPI stats, User manager, Service catalog, Financial audit |
| **Veterinarian** | `dr.smith@petcare.local` | `VetPass123!` | Internal medicine schedule, Clinical records, Appointment status |
| **Veterinarian** | `dr.garcia@petcare.local` | `VetPass123!` | Orthopedic surgery schedule, Medical records, Patient charts |
| **Pet Owner** | `john.doe@example.com` | `OwnerPass123!` | Manages pets *Max* & *Bella*, Books visits, Online payments |
| **Pet Owner** | `sarah.jenkins@example.com` | `OwnerPass123!` | Manages pet *Luna*, Views immunizations |

---

## 📁 Project Directory Structure

```
pet_care/
├── database/
│   ├── schema.sql            # MySQL 8.0 DDL database schema
│   ├── seed.sql              # Realistic seed data (users, vets, pets, services)
│   └── petcare.sqlite        # SQLite local fallback database
├── docs/
│   ├── ARCHITECTURE.md       # System Architecture & MVC UML Class Diagram
│   ├── API.md                # RESTful API v1 documentation
│   ├── ERD.md                # Entity Relationship Diagram & Schema specification
│   └── SRS.md                # Software Requirements Specification
├── public/                   # Client-side static assets (CSS & JS View Controllers)
│   ├── css/
│   │   └── styles.css        # Responsive design system & tokens
│   └── js/
│       ├── api.js            # Fetch API client & notification system
│       ├── auth.js           # Session manager & navigation bar controller
│       ├── home.js           # Public homepage showcase controller
│       ├── services.js       # Services catalog search & rendering
│       ├── veterinarians.js  # Veterinarian directory & live availability modal
│       ├── dashboard.js      # Role-adaptive dashboard controller
│       ├── pets.js           # Pet profiles & clinical history modal
│       ├── book.js           # 4-Step real-time appointment booking wizard
│       ├── appointments.js   # Appointment list, filtering, and audit history
│       ├── checkout.js       # Payment verification & printable receipt
│       └── admin.js          # Platform administration console controller
├── src/                      # Backend MVC application source code
│   ├── config/
│   │   ├── db.js             # Dual-engine database adapter (MySQL & SQLite)
│   │   └── env.js            # Centralized environment configuration
│   ├── controllers/          # MVC Controller layer (HTTP handlers & View serving)
│   │   ├── adminController.js
│   │   ├── appointmentController.js
│   │   ├── authController.js
│   │   ├── medicalController.js
│   │   ├── paymentController.js
│   │   ├── petController.js
│   │   ├── serviceController.js
│   │   ├── vetController.js
│   │   └── viewController.js
│   ├── middleware/           # Express security & validation middleware
│   │   ├── auth.js           # JWT & Role-based access control
│   │   ├── errorHandler.js   # Standardized JSON error response handler
│   │   └── rateLimiter.js    # Rate limiting protection
│   ├── models/               # MVC Model layer (entities & SQL persistence)
│   │   ├── AppointmentModel.js
│   │   ├── BaseModel.js
│   │   ├── MedicalRecordModel.js
│   │   ├── PaymentModel.js
│   │   ├── PetModel.js
│   │   ├── ServiceModel.js
│   │   ├── UserModel.js
│   │   ├── VaccinationModel.js
│   │   └── VeterinarianModel.js
│   ├── routes/               # API & HTML View route definitions
│   │   ├── adminRoutes.js
│   │   ├── appointmentRoutes.js
│   │   ├── authRoutes.js
│   │   ├── medicalRoutes.js
│   │   ├── paymentRoutes.js
│   │   ├── petRoutes.js
│   │   ├── serviceRoutes.js
│   │   ├── vetRoutes.js
│   │   └── viewRoutes.js
│   ├── services/             # External provider adapters
│   │   └── stripeAdapter.js  # Payment provider adapter
│   ├── views/                # MVC View layer (HTML5 presentation templates)
│   │   ├── admin.html
│   │   ├── appointments.html
│   │   ├── book.html
│   │   ├── checkout.html
│   │   ├── dashboard.html
│   │   ├── index.html
│   │   ├── login.html
│   │   ├── pets.html
│   │   ├── register.html
│   │   ├── services.html
│   │   └── veterinarians.html
│   ├── app.js                # Express app setup and middleware configuration
│   └── server.js             # HTTP server entrypoint
├── tests/                    # Automated testing suite
│   ├── appointments.test.js
│   ├── auth.test.js
│   ├── medical.test.js
│   ├── payments.test.js
│   ├── pets.test.js
│   └── testHelper.js
├── .env.example              # Sample environment template
├── .gitignore
├── package.json
└── README.md
```

---

## 🔒 Security Architecture
1. **Password Security**: Bcrypt with minimum 10 salt rounds. Plaintext passwords never recorded.
2. **Authorization**: Strict role separation (`OWNER`, `VET`, `ADMIN`). Public registration is restricted to `OWNER`.
3. **IDOR Mitigation**: All queries accessing pets, clinical records, or payments verify resource ownership against `req.user.id`.
4. **Injection Defense**: All SQL queries utilize parameterized inputs (`?` placeholders).
5. **Rate Limiting**: Critical authentication endpoints protected against brute-force attacks.
6. **Financial Integrity**: Prices calculated from immutable database snapshots; payments verified through authoritative provider handshakes.
