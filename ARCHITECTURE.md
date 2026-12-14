# System Architecture & MVC Implementation Class Diagram
## PetCare – Pet Health & Veterinary Management System

---

## 1. Applied Architectural Patterns

Based on the actual implementation of the refactored codebase, the PetCare platform implements the following architectural patterns:

1. **Model-View-Controller (MVC) Pattern (Core Application Pattern)**:
   - **Model (`src/models/`)**: Encapsulates all relational database interactions, entity persistence, transactional locking, and data integrity rules across 11 database tables (`BaseModel` and 8 domain models).
   - **View (`src/views/` + `public/`)**: Pure HTML5 presentation pages (`src/views/*.html`) paired with shared CSS design tokens (`public/css/styles.css`) and client-side UI/API scripts (`public/js/*.js`) that render role-adaptive interfaces and communicate asynchronously with the REST API.
   - **Controller (`src/controllers/`)**: 8 domain REST controllers plus `viewController.js` that handle incoming HTTP requests, enforce validation and authorization/IDOR rules, coordinate Model operations (and payment gateway calls), and return standardized JSON envelopes or HTML views.

2. **Client-Server RESTful API Architecture**:
   - The browser frontend (`src/views/` + `public/js/`) acts as a client communicating over HTTP/JSON with the Express.js REST API mounted at `/api/v1/*`.
   - `public/js/api.js` serves as the centralized Fetch API client, attaching JWT `Authorization: Bearer` tokens and handling 401 session expiration.

3. **Intercepting Filter / Middleware Pipeline (`src/middleware/`)**:
   - Express middleware layers (`helmet`, `cors`, `cookie-parser`, `express.json` with `rawBody`, `rateLimiter`, `auth`, `errorHandler`) process requests before and after Controllers.
   - `auth.js` delegates user/vet lookup to `UserModel` and `VeterinarianModel` (zero raw SQL in middleware).

4. **Adapter Pattern (`src/config/db.js`, `src/services/stripeAdapter.js`)**:
   - **Database Adapter (`src/config/db.js`)**: Abstracts MySQL 8.0 (`mysql2/promise`) and embedded SQLite (`node:sqlite`) behind a unified `[rows, fields]` `query()` and `transaction()` interface.
   - **Payment Gateway Adapter (`src/services/stripeAdapter.js`)**: Abstracts Stripe Checkout / Webhook verification alongside an offline sandbox simulator (`mock_sandbox`).

---

## 2. System Component Communication & Layering

```
[ Browser Client (HTML Views + public/js/* + public/css/styles.css) ]
        |                                       ^
        | GET / (pages) & /css, /js             | JSON (/api/v1/*) & HTML Views
        v                                       |
[ Express App & Middleware Pipeline (src/app.js, src/middleware/*) ]
   |- helmet, cors, cookieParser, json(rawBody), rateLimiter
   |- authenticate / requireRoles / optionalAuth  ---> UserModel / VeterinarianModel
        |
        v
[ Routing Layer (src/routes/*) ]
   |- viewRoutes.js -> viewController.js -> src/views/*.html
   |- authRoutes, petRoutes, serviceRoutes, vetRoutes,
      appointmentRoutes, medicalRoutes, paymentRoutes, adminRoutes
        |
        v
[ Controller Layer (src/controllers/*) ]
   |- Request validation, RBAC & IDOR checks, workflow orchestration
   |- Calls Models and stripeAdapter
        |                                       |
        v                                       v
[ Model Layer (src/models/*) ]         [ Payment Adapter (stripeAdapter.js) ]
   |- BaseModel + 8 Domain Models
        |
        v
[ Database Adapter (src/config/db.js) ] ---> MySQL 8.0 / SQLite (database/petcare.sqlite)
```

---

## 3. Role of Each Model, View, and Controller

### 3.1 Model Layer (`src/models/`)

| Model | File | Database Tables | Responsibilities |
| :--- | :--- | :--- | :--- |
| **`BaseModel`** | `src/models/BaseModel.js` | *Shared base* | Provides `query()`, `transaction()`, `createError()`, and `buildUpdateClause()` for parameterized updates across all models. |
| **`UserModel`** | `src/models/UserModel.js` | `users` | User lookup (`findActiveAuthById`, `findById`, `findByEmail`, `existsByEmail`), account creation (`create`), profile/status updates, and admin user counts. |
| **`VeterinarianModel`** | `src/models/VeterinarianModel.js` | `veterinarians`, `vet_availability` | Vet directory queries, vet-by-user resolution, transactional vet account + default Mon–Fri schedule creation, and weekly schedule replacement. |
| **`PetModel`** | `src/models/PetModel.js` | `pets` | Owner-scoped and admin/vet pet listing, pet detail retrieval with owner metadata, creation with default species imagery, updates, historical dependency checks, safe deactivation (`is_active = 0`), and hard deletion. |
| **`ServiceModel`** | `src/models/ServiceModel.js` | `services` | Active/all clinical service queries, creation, and updates. |
| **`AppointmentModel`** | `src/models/AppointmentModel.js` | `appointments`, `appointment_status_history` | Role-scoped appointment queries, overlap-locked transactional booking (`createBookingWithLock`), state-machine constants (`ALLOWED_TRANSITIONS`), cancellation & status transitions with audit history, and dashboard metrics. |
| **`MedicalRecordModel`** | `src/models/MedicalRecordModel.js` | `medical_records` | Clinical diagnosis/treatment queries per pet or record ID, vet authorship resolution, creation, and updates. |
| **`VaccinationModel`** | `src/models/VaccinationModel.js` | `vaccinations` | Pet immunization history retrieval (standalone and linked to medical records) and vaccination recording. |
| **`PaymentModel`** | `src/models/PaymentModel.js` | `payments`, `payment_events` | Payment record lookup, pending record creation, checkout session binding, transactional payment clearance + automatic appointment confirmation (`markPaidAndConfirmAppointment`), webhook idempotency checking (`findEventByEventId`), and revenue KPIs. |

### 3.2 View Layer (`src/views/` + `public/`)

- **HTML Page Templates (`src/views/*.html`)**: Pure markup templates with zero inline business logic:
  - `index.html`: Public landing page, benefits, featured services, and vet spotlight.
  - `services.html`: Searchable veterinary services catalog.
  - `veterinarians.html`: Certified veterinarian directory with live availability inspection modal.
  - `login.html` & `register.html`: Authentication and owner registration forms.
  - `dashboard.html`: Role-adaptive dashboard (Owner / Vet / Admin) + vet medical record modal.
  - `pets.html`: Pet management grid, add/edit pet modal, and clinical history chart modal.
  - `book.html`: 4-step real-time appointment booking wizard.
  - `appointments.html`: Filterable appointments table, details modal, audit trail, and payment actions.
  - `checkout.html`: Server-verified payment confirmation and printable receipt.
  - `admin.html`: Platform administration console (KPIs, Users, Services, Appointments, Payments).
- **Presentation Styling (`public/css/styles.css`)**: Unified design system tokens, cards, tables, modals, badges, and responsive layout rules.
- **Client-Side View Scripts (`public/js/*.js`)**:
  - `api.js`: Shared Fetch API client, JWT storage, toast notifications, modal helpers, and currency/date/badge formatters.
  - `auth.js`: Dynamic role-aware navbar rendering (`renderNavbar`), login/register form handling, logout, and HTML escaping.
  - `home.js`, `services.js`, `veterinarians.js`, `checkout.js`, `dashboard.js`, `pets.js`, `book.js`, `appointments.js`, `admin.js`: Page-specific DOM rendering and API event handlers.

### 3.3 Controller Layer (`src/controllers/`)

| Controller | File | Responsibilities |
| :--- | :--- | :--- |
| **`viewController`** | `src/controllers/viewController.js` | Maps page routes (`/`, `/*.html`) to HTML views in `src/views/`. |
| **`authController`** | `src/controllers/authController.js` | Handles `register`, `login`, `logout`, `getMe`, `updateMe`; enforces bcrypt password hashing, JWT issuance, HttpOnly cookies, and blocks public role elevation. |
| **`petController`** | `src/controllers/petController.js` | Handles `getPets`, `getPetById`, `createPet`, `updatePet`, `deletePet`; enforces IDOR ownership checks and safe deactivation vs hard deletion. |
| **`serviceController`** | `src/controllers/serviceController.js` | Handles `getServices`, `getServiceById`, `createService`, `updateService`; validates pricing and admin visibility flags. |
| **`vetController`** | `src/controllers/vetController.js` | Handles `getVeterinarians`, `getVetById`, `getVetAvailability`, `updateVetAvailability`; computes open time slots from `VeterinarianModel` rules minus `AppointmentModel` bookings. |
| **`appointmentController`** | `src/controllers/appointmentController.js` | Handles `getAppointments`, `getAppointmentById`, `bookAppointment`, `cancelAppointment`, `updateAppointmentStatus`; validates pet/service/vet, past-time guard, IDOR ownership, and state transitions. |
| **`medicalController`** | `src/controllers/medicalController.js` | Handles `getPetMedicalRecords`, `getMedicalRecordById`, `createMedicalRecord`, `updateMedicalRecord`, `getPetVaccinations`, `createVaccination`; enforces read IDOR and vet authorship checks. |
| **`paymentController`** | `src/controllers/paymentController.js` | Handles `initiatePayment`, `verifyPayment`, `getPaymentById`, `getPaymentsByAppointment`, `handleWebhook`; coordinates `PaymentModel`, `AppointmentModel`, and `stripeAdapter`. |
| **`adminController`** | `src/controllers/adminController.js` | Handles `getDashboard`, `getUsers`, `updateUserStatus`, `createVeterinarian`, `getAppointments`, `getPayments`; aggregates KPIs across Models and prevents admin self-deactivation. |

---

## 4. Implementation UML Class Diagram (MVC)

```mermaid
classDiagram
    direction TB

    %% ==================== MODEL LAYER ====================
    namespace ModelLayer {
        class BaseModel {
            <<abstract>>
            +query(sql, params)$ Promise
            +transaction(callback)$ Promise
            +createError(message, status, code, details)$ Error
            +buildUpdateClause(columnMap)$ Object
        }

        class UserModel {
            +findActiveAuthById(userId)$ Promise
            +findById(userId)$ Promise
            +findByEmail(email)$ Promise
            +existsByEmail(email)$ Promise
            +create(userData)$ Promise
            +updateProfile(userId, profileData)$ Promise
            +findAll(filters)$ Promise
            +updateStatus(userId, isActive)$ Promise
            +getDashboardCounts()$ Promise
        }

        class VeterinarianModel {
            +findAll(showAll)$ Promise
            +findById(vetId)$ Promise
            +findActiveById(vetId)$ Promise
            +findByUserId(userId)$ Promise
            +findFirstActiveId()$ Promise
            +createAccountWithDefaultSchedule(vetData)$ Promise
            +getAvailabilityByDay(vetId, dayOfWeek)$ Promise
            +replaceSchedule(vetId, scheduleEntries)$ Promise
        }

        class PetModel {
            +findByOwner(ownerId)$ Promise
            +findAllWithOwners(filterOwnerId)$ Promise
            +findById(petId)$ Promise
            +findByIdWithOwner(petId)$ Promise
            +create(petData)$ Promise
            +update(petId, petData)$ Promise
            +hasHistoricalRecords(petId)$ Promise
            +deactivate(petId)$ Promise
            +hardDelete(petId)$ Promise
            +countActive()$ Promise
        }

        class ServiceModel {
            +findAll(showAll)$ Promise
            +findById(serviceId)$ Promise
            +create(serviceData)$ Promise
            +update(serviceId, data)$ Promise
        }

        class AppointmentModel {
            +ALLOWED_TRANSITIONS$ Object
            +findAllForRole(user, filters)$ Promise
            +findByIdWithDetails(appointmentId)$ Promise
            +findRawById(appointmentId)$ Promise
            +findByIdWithVetUser(appointmentId)$ Promise
            +findWithServiceAndOwner(appointmentId)$ Promise
            +findByPetIdSummary(petId, limit)$ Promise
            +findBookedForVetOnDate(vetId, startOfDay, endOfDay)$ Promise
            +getStatusHistory(appointmentId)$ Promise
            +createBookingWithLock(bookingData)$ Promise
            +cancelWithHistory(id, prev, userId, reason)$ Promise
            +updateStatusWithHistory(id, prev, next, userId, reason)$ Promise
            +getDashboardStats()$ Promise
            +getRecentForDashboard(limit)$ Promise
        }

        class MedicalRecordModel {
            +findByPetId(petId)$ Promise
            +findSimpleByPetId(petId)$ Promise
            +findByIdWithDetails(recordId)$ Promise
            +findByIdWithVetUser(recordId)$ Promise
            +create(recordData)$ Promise
            +update(recordId, data)$ Promise
        }

        class VaccinationModel {
            +findByPetId(petId)$ Promise
            +findByPetIdWithRecords(petId)$ Promise
            +findByMedicalRecordId(medicalRecordId)$ Promise
            +create(vaccinationData)$ Promise
        }

        class PaymentModel {
            +findById(paymentId)$ Promise
            +findByIdWithAppointment(paymentId)$ Promise
            +findByIdWithDetails(paymentId)$ Promise
            +findByAppointmentId(appointmentId)$ Promise
            +findPaidByAppointment(appointmentId)$ Promise
            +findPendingByAppointment(appointmentId)$ Promise
            +createPending(data)$ Promise
            +updateCheckoutSession(paymentId, sessionId, provider)$ Promise
            +markPaidAndConfirmAppointment(data)$ Promise
            +findEventByEventId(eventId)$ Promise
            +findEventsByPaymentId(paymentId)$ Promise
            +processWebhookPaymentCompleted(data)$ Promise
            +findAllWithDetails()$ Promise
            +getDashboardStats()$ Promise
            +getRecentForDashboard(limit)$ Promise
        }
    }

    %% ==================== CONTROLLER LAYER ====================
    namespace ControllerLayer {
        class ViewController {
            +PAGE_MAP Object
            +serveView(req, res, next) void
        }

        class AuthController {
            +register(req, res, next) Promise
            +login(req, res, next) Promise
            +logout(req, res) Promise
            +getMe(req, res, next) Promise
            +updateMe(req, res, next) Promise
        }

        class PetController {
            +getPets(req, res, next) Promise
            +getPetById(req, res, next) Promise
            +createPet(req, res, next) Promise
            +updatePet(req, res, next) Promise
            +deletePet(req, res, next) Promise
        }

        class ServiceController {
            +getServices(req, res, next) Promise
            +getServiceById(req, res, next) Promise
            +createService(req, res, next) Promise
            +updateService(req, res, next) Promise
        }

        class VetController {
            +getVeterinarians(req, res, next) Promise
            +getVetById(req, res, next) Promise
            +getVetAvailability(req, res, next) Promise
            +updateVetAvailability(req, res, next) Promise
        }

        class AppointmentController {
            +getAppointments(req, res, next) Promise
            +getAppointmentById(req, res, next) Promise
            +bookAppointment(req, res, next) Promise
            +cancelAppointment(req, res, next) Promise
            +updateAppointmentStatus(req, res, next) Promise
        }

        class MedicalController {
            +getPetMedicalRecords(req, res, next) Promise
            +getMedicalRecordById(req, res, next) Promise
            +createMedicalRecord(req, res, next) Promise
            +updateMedicalRecord(req, res, next) Promise
            +getPetVaccinations(req, res, next) Promise
            +createVaccination(req, res, next) Promise
        }

        class PaymentController {
            +initiatePayment(req, res, next) Promise
            +verifyPayment(req, res, next) Promise
            +getPaymentById(req, res, next) Promise
            +getPaymentsByAppointment(req, res, next) Promise
            +handleWebhook(req, res) Promise
        }

        class AdminController {
            +getDashboard(req, res, next) Promise
            +getUsers(req, res, next) Promise
            +updateUserStatus(req, res, next) Promise
            +createVeterinarian(req, res, next) Promise
            +getAppointments(req, res, next) Promise
            +getPayments(req, res, next) Promise
        }
    }

    %% ==================== VIEW LAYER ====================
    namespace ViewLayer {
        class ApiClient {
            <<public/js/api.js>>
            +API_BASE String
            +getToken() String
            +getUser() Object
            +setSession(user, token) void
            +clearSession() void
            +request(endpoint, options) Promise
            +get(endpoint) Promise
            +post(endpoint, body) Promise
            +patch(endpoint, body) Promise
            +put(endpoint, body) Promise
            +delete(endpoint) Promise
        }

        class AuthViewScript {
            <<public/js/auth.js>>
            +renderNavbar() void
            +initAuthForms() void
            +handleLogout() Promise
        }

        class PublicViews {
            <<src/views/ + public/js/>>
            +index.html / home.js
            +services.html / services.js
            +veterinarians.html / veterinarians.js
            +login.html / register.html
        }

        class PortalViews {
            <<src/views/ + public/js/>>
            +dashboard.html / dashboard.js
            +pets.html / pets.js
            +book.html / book.js
            +appointments.html / appointments.js
            +checkout.html / checkout.js
            +admin.html / admin.js
        }
    }

    %% ==================== INFRASTRUCTURE / ADAPTERS ====================
    namespace InfrastructureLayer {
        class DatabaseAdapter {
            <<src/config/db.js>>
            +initDb(options) Promise
            +query(sql, params) Promise
            +transaction(callback) Promise
            +close() Promise
            +getActiveClient() String
        }

        class StripeAdapter {
            <<src/services/stripeAdapter.js>>
            +createCheckoutSession(params) Promise
            +retrievePaymentStatus(sessionId, record) Promise
            +verifyWebhookSignature(payload, sig) Object
        }

        class AuthMiddleware {
            <<src/middleware/auth.js>>
            +authenticate(req, res, next) Promise
            +requireRoles(...roles) Function
            +optionalAuth(req, res, next) Promise
        }
    }

    %% Inheritance (Models -> BaseModel)
    BaseModel <|-- UserModel
    BaseModel <|-- VeterinarianModel
    BaseModel <|-- PetModel
    BaseModel <|-- ServiceModel
    BaseModel <|-- AppointmentModel
    BaseModel <|-- MedicalRecordModel
    BaseModel <|-- VaccinationModel
    BaseModel <|-- PaymentModel

    %% BaseModel -> DatabaseAdapter
    BaseModel --> DatabaseAdapter : queries & transactions

    %% Middleware -> Models
    AuthMiddleware ..> UserModel : validates active user
    AuthMiddleware ..> VeterinarianModel : attaches vetId

    %% Controllers -> Models & Adapters
    AuthController --> UserModel
    AuthController --> VeterinarianModel
    PetController --> PetModel
    PetController --> AppointmentModel
    PetController --> VaccinationModel
    PetController --> MedicalRecordModel
    ServiceController --> ServiceModel
    VetController --> VeterinarianModel
    VetController --> AppointmentModel
    AppointmentController --> AppointmentModel
    AppointmentController --> PetModel
    AppointmentController --> ServiceModel
    AppointmentController --> VeterinarianModel
    AppointmentController --> PaymentModel
    MedicalController --> MedicalRecordModel
    MedicalController --> VaccinationModel
    MedicalController --> PetModel
    MedicalController --> VeterinarianModel
    PaymentController --> PaymentModel
    PaymentController --> AppointmentModel
    PaymentController --> StripeAdapter
    AdminController --> UserModel
    AdminController --> VeterinarianModel
    AdminController --> PetModel
    AdminController --> AppointmentModel
    AdminController --> PaymentModel

    %% Views <-> Controllers
    ViewController --> PublicViews : serves HTML
    ViewController --> PortalViews : serves HTML
    PublicViews --> ApiClient : uses
    PortalViews --> ApiClient : uses
    AuthViewScript --> ApiClient : uses
    ApiClient ..> AuthController : /api/v1/auth
    ApiClient ..> PetController : /api/v1/pets
    ApiClient ..> ServiceController : /api/v1/services
    ApiClient ..> VetController : /api/v1/veterinarians
    ApiClient ..> AppointmentController : /api/v1/appointments
    ApiClient ..> MedicalController : /api/v1/medical-records
    ApiClient ..> PaymentController : /api/v1/payments
    ApiClient ..> AdminController : /api/v1/admin
```
