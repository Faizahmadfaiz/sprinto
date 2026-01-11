# Sprinto - Policy Acknowledgement System

A backend system for managing policy acknowledgements in compliance-driven organizations. Designed for audit-first, time-aware, and version-controlled policy management.

## Overview

This system solves the problem of tracking employee policy acknowledgements for compliance audits (SOC 2, ISO 27001, etc.). It ensures that companies are always audit-ready by capturing policy acknowledgements as immutable, time-bound events.

### Key Features

- **Versioned Policies**: Immutable policy versions with approval workflows
- **Template-Based or Custom**: Use Sprinto-managed templates or create custom policies
- **Role-Based Applicability**: Different policies for different employee roles
- **Multiple Acknowledgement Triggers**: Onboarding, periodic (annual), manual, policy updates
- **SLA Tracking & Escalation**: Automatic detection and escalation of overdue acknowledgements
- **Audit-Safe**: Complete historical trail with no data mutation
- **Time-Aware**: Supports scheduled policy activation and temporal queries

## Tech Stack

- **Framework**: NestJS (Node.js TypeScript framework)
- **Database**: SQLite (dev) / PostgreSQL (production) via TypeORM
- **ORM**: TypeORM with entity-based schema
- **Scheduling**: @nestjs/schedule for background jobs
- **Language**: TypeScript

## Architecture

### Module Structure

```
src/
├── entities/          # TypeORM entities (shared domain models)
├── company/          # Company & employee management
├── policy/           # Policy lifecycle & versioning
├── template/         # Policy template management
├── acknowledgement/  # Acknowledgement requests & submissions
├── escalation/       # SLA breach escalations
└── scheduler/        # Background jobs (onboarding, periodic, overdue detection)
```

### Core Domain Model

```
Policy (identity)
  └── PolicyVersion (immutable snapshots)
       ├── DRAFT → ACTIVE → SUPERSEDED
       └── activeFrom (time-aware activation)

AcknowledgementRequest (obligation)
  └── Acknowledgement (action)
       └── Tied to specific employee + policy version + time

AcknowledgementCycle (grouping for audit & deduplication)
  ├── ONBOARDING
  ├── PERIODIC (e.g., 2025-annual)
  ├── MANUAL
  └── POLICY_UPDATE

Escalation (immutable SLA breach record)
```

## Setup

### Prerequisites

- Node.js >= 18.0.0
- npm

### Installation

```bash
# Clone the repository
cd sprinto

# Install dependencies
npm install

# Create .env file (optional, uses SQLite by default)
cp .env.example .env

# Build the project
npm run build

# Seed the database with demo data
npm run seed

# Start the development server
npm run start:dev
```

The server will start on `http://localhost:3000`.

### Environment Variables

```env
# Application
NODE_ENV=development
PORT=3000

# Database (SQLite - default)
DB_TYPE=sqlite
DB_DATABASE=sprinto.db

# Database (PostgreSQL - optional)
# DB_TYPE=postgres
# DB_HOST=localhost
# DB_PORT=5432
# DB_USERNAME=postgres
# DB_PASSWORD=postgres
# DB_DATABASE=sprinto
```

## API Documentation

All endpoints are prefixed with `/api`.

### Company & Employee Management

#### Create Company
```bash
POST /api/companies
Content-Type: application/json

{
  "name": "TechCorp Inc"
}
```

#### Create Employee
```bash
POST /api/companies/:companyId/employees
Content-Type: application/json

{
  "name": "Alice Johnson",
  "role": "Engineering",
  "joinedAt": "2025-01-15T00:00:00Z"
}
```

#### List Employees
```bash
GET /api/companies/:companyId/employees
```

### Policy Management

#### Create Policy (from template or custom)
```bash
POST /api/companies/:companyId/policies
Content-Type: application/json

{
  "policyType": "Information Security Policy",
  "content": "Employees must use strong passwords...",
  "config": { "slaHours": 24 },
  "sourceTemplateVersionId": 1,  # Optional: use template
  "periodicIntervalDays": 365     # Optional: annual re-ack
}
```

#### Create New Policy Version
```bash
POST /api/policies/:policyId/versions
Content-Type: application/json

{
  "content": "Updated policy content...",
  "config": { "slaHours": 48 },
  "periodicIntervalDays": 365
}
```

#### Approve Policy Version
```bash
POST /api/policy-versions/:versionId/approve
Content-Type: application/json

{
  "approverId": 1,
  "activeFrom": "2025-02-01T00:00:00Z"  # Optional: schedule activation
}
```

#### Configure Policy Applicability
```bash
POST /api/companies/:companyId/policy-applicability
Content-Type: application/json

{
  "policyId": 1,
  "employeeRole": "Engineering"
}
```

#### List Policies
```bash
GET /api/companies/:companyId/policies
```

#### List Policy Versions
```bash
GET /api/policies/:policyId/versions
```

### Acknowledgement Workflows

#### Create Manual Acknowledgement Requests
```bash
POST /api/acknowledgement-requests
Content-Type: application/json

{
  "companyId": 1,
  "employeeIds": [2, 3],
  "policyVersionIds": [1, 2],
  "dueAt": "2025-02-28T23:59:59Z",
  "cycleLabel": "manual-batch-2025-01"  # Optional: for audit grouping
}
```

#### Get Employee's Acknowledgement Requests
```bash
GET /api/employees/:employeeId/acknowledgement-requests
```

#### Submit Acknowledgement
```bash
POST /api/employees/:employeeId/acknowledgement-requests/:requestId/acknowledge
```

Response:
```json
{
  "message": "Acknowledgement submitted successfully",
  "acknowledgement": {
    "id": 1,
    "acknowledgedAt": "2025-01-15T10:30:00Z",
    "employeeId": 2,
    "policyVersionId": 1
  }
}
```

### Audit & Reporting

#### Get Policy Acknowledgements (Audit View)
```bash
GET /api/policies/:policyId/acknowledgements
```

#### Get Company Escalations
```bash
GET /api/companies/:companyId/escalations
```

### Template Upgrades

#### List Pending Template Upgrades
```bash
GET /api/companies/:companyId/template-upgrades
```

#### Accept Template Upgrade
```bash
POST /api/template-upgrades/:upgradeId/accept
```

Creates a new PolicyVersion in DRAFT based on the latest template.

#### Skip Template Upgrade
```bash
POST /api/template-upgrades/:upgradeId/skip
```

### Internal Endpoints (Scheduler)

#### Trigger Onboarding Acknowledgements
```bash
POST /api/internal/trigger-onboarding/:employeeId
```

#### Trigger Periodic Acknowledgements
```bash
POST /api/internal/trigger-periodic
Content-Type: application/json

{
  "companyId": 1,
  "cycleLabel": "2025-annual",
  "periodStart": "2025-01-01T00:00:00Z",
  "periodEnd": "2025-12-31T23:59:59Z"
}
```

## Database Schema

### Key Tables

- **companies**: Customer organizations
- **employees**: Employees within companies
- **policy_templates**: Sprinto-managed templates
- **policy_template_versions**: Immutable template versions
- **policies**: Policy identities (stable)
- **policy_versions**: Immutable policy snapshots (DRAFT → ACTIVE → SUPERSEDED)
- **policy_applicability**: Role-based policy mapping (policy_id → employee_role)
- **acknowledgement_cycles**: Groups requests for audit & deduplication
- **acknowledgement_requests**: Obligations (with SLA tracking)
- **acknowledgements**: Actions (immutable audit evidence)
- **escalations**: SLA breach records (idempotent)

### Uniqueness Constraints

- `policy_applicability(policy_id, employee_role)` - One mapping per policy/role
- `acknowledgement_requests(employee_id, policy_version_id, trigger_type, cycle_id)` - Prevents duplicates on retries
- `escalations(acknowledgement_request_id)` - One escalation per request (idempotency)

## Design Decisions

### 1. Versioning Instead of In-Place Mutation

All policies are immutable. Changes create new versions. This preserves historical correctness for audits and allows temporal queries ("what was active at time T?").

### 2. Separation of Request vs Acknowledgement

- **AcknowledgementRequest**: Obligation (with due date, SLA)
- **Acknowledgement**: Action taken by employee

This separation enables accurate SLA tracking, overdue detection, and escalation without losing historical context.

### 3. Cycle-Based Grouping

`AcknowledgementCycle` groups requests (e.g., "2025-annual", "onboarding-123") for:
- Audit clarity: "Which employees completed the 2025 cycle?"
- Idempotency: Retries reuse same cycle_id, preventing duplicates

### 4. Time-Aware Activation

`policy_versions.active_from` is separate from `approved_at`. Allows approving a policy now but activating it later (e.g., at midnight UTC, start of month).

### 5. Policy Applicability by policy_id (not policy_type)

Ties applicability to concrete policies, not types. Supports:
- Custom policies (not from templates)
- Multiple policies of same type per company
- Policy replacement scenarios

### 6. Audit-First Philosophy

Prioritizes preserving historical truth over maintaining a simplified current state. Escalations and acknowledgements are never deleted or modified, even in edge cases.

## Edge Cases Handled

### Employee Joins Close to Periodic Cycle

- Periodic acknowledgements only for employees active at period start
- New joiners handled exclusively via onboarding (no overlap)

### Policy Version Changes While Requests Are Pending

- Existing requests tied to old versions remain unchanged
- Employees can complete old version requests
- Optional re-acknowledgement for new version via new requests

### Escalation and Acknowledgement Race Conditions

- If escalation created just before acknowledgement:
  - Both records preserved (historical truth)
  - Escalation reflects SLA breach at that time

### Periodic Cycle Retries

- Uniqueness constraint prevents duplicate requests
- Retries reuse same `cycle_id` (idempotent)

### Scheduled Activation vs Approval

- Approval time ≠ activation time
- Requests before `active_from` target previous ACTIVE version
- Requests after `active_from` target new ACTIVE version

## Background Jobs

### Escalation Detection (Hourly)

```typescript
@Cron(CronExpression.EVERY_HOUR)
async detectAndEscalateOverdueRequests()
```

- Finds PENDING requests where `due_at < now`
- Creates escalations idempotently (one per request)
- Preserves escalations even if acknowledgement happens later

### Annual Periodic Trigger (Jan 1st)

```typescript
@Cron('0 0 1 1 *')
async triggerAnnualAcknowledgements()
```

Example placeholder for triggering periodic acknowledgements.

## Demo Data

Run `npm run seed` to populate the database with demo data:

- **TechCorp Inc**: Company with 4 employees
  - Alice (CTO): Approver
  - Bob (Engineering): Completed all onboarding acknowledgements
  - Charlie (Engineering): Has 1 overdue, 1 pending, 1 completed
  - Diana (HR): Completed periodic, has pending

- **3 Policies**:
  - Information Security (template-based, v2 in DRAFT)
  - Acceptable Use (template-based)
  - Remote Work (custom policy)

- **Acknowledgement Scenarios**:
  - Onboarding cycles for Bob and Charlie
  - 2025 annual periodic cycle
  - 1 escalation for Charlie's overdue request

## Testing the API

### Example Flow: Create and Approve a Policy

```bash
# 1. Create a company
curl -X POST http://localhost:3000/api/companies \
  -H "Content-Type: application/json" \
  -d '{"name":"TestCorp"}'

# 2. Create an employee (CTO)
curl -X POST http://localhost:3000/api/companies/1/employees \
  -H "Content-Type: application/json" \
  -d '{
    "name":"John Doe",
    "role":"CTO",
    "joinedAt":"2025-01-01T00:00:00Z"
  }'

# 3. Create a policy
curl -X POST http://localhost:3000/api/companies/1/policies \
  -H "Content-Type: application/json" \
  -d '{
    "policyType":"Security Policy",
    "content":"All employees must use MFA.",
    "periodicIntervalDays":365
  }'

# 4. Approve the policy version
curl -X POST http://localhost:3000/api/policy-versions/1/approve \
  -H "Content-Type: application/json" \
  -d '{"approverId":1}'

# 5. Configure applicability
curl -X POST http://localhost:3000/api/companies/1/policy-applicability \
  -H "Content-Type: application/json" \
  -d '{
    "policyId":1,
    "employeeRole":"CTO"
  }'

# 6. Trigger onboarding acknowledgements
curl -X POST http://localhost:3000/api/internal/trigger-onboarding/1

# 7. Get employee's pending requests
curl http://localhost:3000/api/employees/1/acknowledgement-requests

# 8. Submit acknowledgement
curl -X POST http://localhost:3000/api/employees/1/acknowledgement-requests/1/acknowledge
```

## Project Structure

```
sprinto/
├── docs/
│   ├── sprinto-policy-ack-design.md    # Detailed system design
│   └── USER_STORIES.md                  # Backend user stories
├── src/
│   ├── entities/                        # TypeORM entities
│   ├── company/                         # Company & employee module
│   ├── policy/                          # Policy management
│   ├── template/                        # Template management
│   ├── acknowledgement/                 # Acknowledgement workflows
│   ├── escalation/                      # Escalation handling
│   ├── scheduler/                       # Background jobs
│   ├── app.module.ts                    # Root module
│   ├── main.ts                          # Bootstrap
│   └── seed.ts                          # Seed script
├── package.json
├── tsconfig.json
├── nest-cli.json
└── README.md
```

## License

MIT

## Notes

- **Authorization & Validation**: Intentionally out of scope (as per requirements)
- **Audit-First**: Design prioritizes historical correctness over convenience
- **Time-Aware**: All timestamps are explicit; state is derived from time
- **Immutable**: PolicyVersions, Acknowledgements, Escalations are never mutated
- **Idempotent**: Background jobs and critical operations are retry-safe

## Contact

For questions or feedback about this implementation, please refer to the detailed design documentation in `docs/sprinto-policy-ack-design.md`.
