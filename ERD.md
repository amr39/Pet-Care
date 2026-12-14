# Entity Relationship Diagram (ERD) & Database Architecture
## PetCare System Database Design (MySQL 8.0+)

### Mermaid ER Diagram

```mermaid
erDiagram
    users ||--o{ pets : "owns"
    users ||--o| veterinarians : "credentialed_as"
    users ||--o{ appointments : "books"
    users ||--o{ appointment_status_history : "audits"
    veterinarians ||--o{ vet_availability : "schedules"
    veterinarians ||--o{ appointments : "attends"
    veterinarians ||--o{ medical_records : "authors"
    pets ||--o{ appointments : "receives"
    pets ||--o{ medical_records : "diagnosed_in"
    pets ||--o{ vaccinations : "immunized_with"
    services ||--o{ appointments : "categorizes"
    appointments ||--o{ appointment_status_history : "tracks"
    appointments ||--o{ medical_records : "generates"
    appointments ||--o{ payments : "billed_under"
    medical_records ||--o{ vaccinations : "records"
    payments ||--o{ payment_events : "logged_by"

    users {
        int id PK
        string email UK
        string password_hash
        string full_name
        enum role "OWNER, VET, ADMIN"
        string phone
        text address
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    veterinarians {
        int id PK
        int user_id FK
        string specialty
        string license_number
        text bio
        decimal consultation_fee
        boolean is_active
        timestamp created_at
    }

    pets {
        int id PK
        int owner_id FK
        string name
        string species
        string breed
        date date_of_birth
        enum gender "MALE, FEMALE, UNKNOWN"
        decimal weight_kg
        string image_url
        boolean is_active
        timestamp created_at
    }

    services {
        int id PK
        string name
        text description
        decimal price
        string currency
        int duration_minutes
        boolean is_active
        timestamp created_at
    }

    vet_availability {
        int id PK
        int vet_id FK
        tinyint day_of_week
        time start_time
        time end_time
        int slot_duration_minutes
        boolean is_active
    }

    appointments {
        int id PK
        string appointment_reference UK
        int owner_id FK
        int pet_id FK
        int vet_id FK
        int service_id FK
        decimal service_price_snapshot
        string currency
        datetime start_time
        datetime end_time
        enum status "PENDING, CONFIRMED, COMPLETED, CANCELLED, REJECTED"
        text notes
        text cancellation_reason
        timestamp created_at
    }

    appointment_status_history {
        int id PK
        int appointment_id FK
        string previous_status
        string new_status
        int changed_by_user_id FK
        text reason
        timestamp created_at
    }

    medical_records {
        int id PK
        int pet_id FK
        int vet_id FK
        int appointment_id FK
        date examination_date
        text diagnosis
        text treatment
        text notes
        timestamp created_at
    }

    vaccinations {
        int id PK
        int pet_id FK
        int medical_record_id FK
        string vaccine_name
        date administration_date
        date next_due_date
        string batch_number
        text notes
        timestamp created_at
    }

    payments {
        int id PK
        int appointment_id FK
        decimal amount
        string currency
        enum status "PENDING, PAID, FAILED, CANCELLED, REFUNDED"
        string provider_name
        string transaction_reference
        string checkout_session_id
        string idempotency_key UK
        datetime paid_at
        timestamp created_at
    }

    payment_events {
        int id PK
        int payment_id FK
        string event_id UK
        string event_type
        text payload
        string status
        timestamp created_at
    }
```

---

### Database Integrity & Safe Deactivation Rules
1. **Financial Immutability**: `service_price_snapshot` in `appointments` decouples historical booking fees from ongoing catalog price modifications.
2. **Safe Deactivation Policy**: Deleting a pet with existing clinical or appointment associations flips `is_active = 0` rather than executing a hard cascade deletion. This preserves historical EHR compliance and auditability.
3. **Idempotency Protection**: `payment_events.event_id` enforces a unique constraint, protecting against duplicate webhook replay attacks.
