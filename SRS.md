# Software Requirements Specification (SRS)
## PetCare – Pet Health & Veterinary Management System

### 1. Introduction
#### 1.1 Purpose
PetCare is a responsive full-stack web application designed for companion animal healthcare management. It establishes a secure digital ecosystem connecting pet owners, licensed veterinarians, and clinic administrators for online appointment reservations, electronic health records (EHR), immunization tracking, and online payments.

#### 1.2 Scope
- **Client Web Interface**: Vanilla HTML5, CSS3, JavaScript SPA/multi-page hybrid.
- **Backend Service**: Node.js & Express.js RESTful API architecture (`/api/v1`).
- **Persistence Layer**: MySQL 8.0+ transactional relational database with embedded SQLite fallback for local development and testing.
- **Payment Processing**: Multi-provider payment gateway adapter supporting Stripe test/live mode alongside an offline sandbox simulator.

---

### 2. User Roles & Permission Matrix
| Functional Capability | Pet Owner | Veterinarian | Administrator |
| :--- | :---: | :---: | :---: |
| Self-Registration & Authentication | Yes (Default) | No (Admin Credentialed) | No (Seeded/Admin) |
| Manage Own Pet Profiles | Yes (CRUD) | Read Only (Patients) | Full Access |
| View Services & Doctor Profiles | Yes | Yes | Yes |
| Real-time Slot Availability Lookup | Yes | Yes | Yes |
| Book Appointments | Yes (Own Pets) | No | Yes |
| Cancel Appointments | Yes (Pending/Confirmed) | Yes | Yes |
| Update Clinical Appointment Status | No | Yes (Assigned Only) | Yes |
| Author Medical & Diagnostic Records | No (Read Own Pets) | Yes | Yes |
| Document Immunization & Boosters | No (Read Own Pets) | Yes | Yes |
| Initiate & Complete Online Payment | Yes | No | Read Only |
| Modify Working Availability Schedule | No | Yes (Own Schedule) | Yes |
| Manage User Accounts & Services | No | No | Yes (Full Control) |

---

### 3. Functional Requirements
#### 3.1 Authentication & Security (SEC)
- **SEC-01**: Passwords must be hashed using bcrypt with salt rounds >= 10. Plaintext passwords must never be stored.
- **SEC-02**: Public registration endpoints must enforce the `OWNER` role by default and reject client-supplied `ADMIN` or `VET` role elevations.
- **SEC-03**: Secure JWT session management stored in HttpOnly cookies and supported via `Authorization: Bearer` headers.
- **SEC-04**: Defense against Insecure Direct Object References (IDOR) on pets, medical records, appointments, and payments.
- **SEC-05**: Rate limiting on sensitive authentication routes (maximum 100 requests / 15 minutes).

#### 3.2 Pet Management (PET)
- **PET-01**: Owners can register pets with name, species, breed, date of birth, gender, weight, and photo URL.
- **PET-02**: Pet deletion enforces a safe deactivation policy (`is_active = 0`) if clinical consultations or immunization history exist, preserving auditability.

#### 3.3 Appointment Scheduling (APT)
- **APT-01**: Dynamic slot calculation partitions working days into 30-minute intervals and automatically removes overlapping reservations.
- **APT-02**: Transactional isolation prevents concurrent booking conflicts (AC-09).
- **APT-03**: Service price snapshot is permanently recorded at booking time to protect historical financial integrity against future price changes.

#### 3.4 Medical & Immunization Records (MED)
- **MED-01**: Only authenticated veterinarians and administrators can document clinical diagnoses and treatments.
- **MED-02**: Pet owners have read-only access to their verified pets' medical records.
- **MED-03**: Vaccination records track vaccine name, administration date, batch number, and upcoming booster due date.

#### 3.5 Online Payment Processing (PAY)
- **PAY-01**: Payment amount is strictly derived from the database service price snapshot, never client-submitted amounts.
- **PAY-02**: Browser redirect returns do not mark payments as completed; authoritative verification via provider API or signed webhook is required (AC-14, AC-15).
- **PAY-03**: Duplicate webhook events are handled idempotently via unique event ID tracking in `payment_events` (AC-16).
