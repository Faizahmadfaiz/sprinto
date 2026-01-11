# User Stories - Policy Acknowledgement System

This document outlines backend-oriented user stories for the policy acknowledgement system. Each story includes preconditions, main flow, and important edge cases.

---

## Story 1: Create Policy from Template or Custom

**Actor:** System Admin / Backend Service

**Preconditions:**
- Company exists
- If using template: PolicyTemplate and PolicyTemplateVersion exist
- If custom: Admin provides policy content directly

**Main Flow:**
1. Admin calls `POST /companies/{companyId}/policies` with:
   - `policy_type` (e.g., "Infosec Policy")
   - Optional: `template_version_id` to generate from template
   - Optional: `content` for custom policy
   - Optional: `config` (JSON) for policy-specific configuration
2. System creates a new `Policy` record
3. System creates first `PolicyVersion` (version 1) in `DRAFT` status
4. If template-based: `source_template_version_id` is set
5. If custom: `source_template_version_id` is null
6. Policy is ready for approval

**Edge Cases:**
- Template version doesn't exist → Return error
- Policy with same type already exists → Allowed (multiple policies of same type per company)
- Config validation → Out of scope (assumed handled externally)

---

## Story 2: Create New Policy Version (Update Policy)

**Actor:** System Admin / Backend Service

**Preconditions:**
- Policy exists with at least one PolicyVersion
- Current ACTIVE PolicyVersion exists (or policy is new with only DRAFT)

**Main Flow:**
1. Admin calls `POST /policies/{policyId}/versions` with:
   - Updated `content` and/or `config`
   - Optional: `source_template_version_id` if upgrading from template
2. System creates new `PolicyVersion` with:
   - `version_number` = previous max + 1
   - `status` = `DRAFT`
   - `active_from` = null (set on approval)
   - `periodic_interval_days` = copied from previous version (or null)
3. Existing ACTIVE version remains ACTIVE
4. New version is ready for approval

**Edge Cases:**
- Policy is archived → Return error (archived policies cannot be updated)
- No changes detected → Still create new version (immutability principle)
- Previous version is DRAFT → Still create new version (allows multiple drafts)

---

## Story 3: Approve Policy Version and Activate

**Actor:** Authorized Approver (e.g., CTO)

**Preconditions:**
- PolicyVersion exists in `DRAFT` status
- Approver employee exists
- If policy has existing ACTIVE version, it will be superseded

**Main Flow:**
1. Approver calls `POST /policy-versions/{policyVersionId}/approve` with:
   - Optional: `active_from` timestamp (defaults to now if not provided)
2. System updates PolicyVersion:
   - `status` = `ACTIVE`
   - `approved_by` = approver employee_id
   - `approved_at` = current timestamp
   - `active_from` = provided timestamp or now
3. System finds any existing ACTIVE PolicyVersion for same Policy:
   - Updates `status` = `SUPERSEDED`
   - Sets `active_to` = `active_from` of new version (if applicable)
4. PolicyVersion is now ACTIVE and can be acknowledged

**Edge Cases:**
- Future-dated `active_from`: Version approved but not yet active
  - Requests generated before `active_from` target previous ACTIVE version
  - Requests generated after `active_from` target new ACTIVE version
- No existing ACTIVE version: First version activation (no superseding)
- Concurrent approval attempts: Database constraint ensures only one ACTIVE per policy

---

## Story 4: Trigger Onboarding Acknowledgements

**Actor:** Background Scheduler (triggered on employee creation)

**Preconditions:**
- New employee created with `joined_at` timestamp
- Employee has a `role`
- Company has at least one ACTIVE PolicyVersion
- Policy applicability rules exist for employee's role

**Main Flow:**
1. System creates an `AcknowledgementCycle`:
   - `trigger_type` = `ONBOARDING`
   - `label` = e.g., `"onboarding-{employee_id}-{joined_at}"`
   - `period_start` = `joined_at`
   - `period_end` = `joined_at + 30 days` (or configured SLA)
2. System queries `policy_applicability` for employee's role
3. For each applicable policy:
   - Find current ACTIVE PolicyVersion (respecting `active_from` timing)
   - Skip if policy is archived
4. For each applicable ACTIVE PolicyVersion:
   - Create `AcknowledgementRequest`:
     - `trigger_type` = `ONBOARDING`
     - `cycle_id` = created cycle
     - `due_at` = `joined_at + 30 days` (or configured SLA)
     - `status` = `PENDING`
5. Requests are ready for employee acknowledgement

**Edge Cases:**
- Employee joins during periodic cycle: Only onboarding requests created (no periodic overlap)
- Policy becomes ACTIVE after employee joins: Only policies ACTIVE at `joined_at` are included
- No applicable policies: Cycle created but no requests (valid state)
- Duplicate trigger: Uniqueness constraint prevents duplicate requests for same cycle

---

## Story 5: Trigger Periodic Acknowledgements

**Actor:** Background Scheduler (runs on schedule, e.g., annually)

**Preconditions:**
- Company has policies with `periodic_interval_days` set
- Employees exist who were active at period start
- Policy applicability rules exist

**Main Flow:**
1. System determines current compliance period (e.g., calendar year 2025)
2. System creates or reuses `AcknowledgementCycle`:
   - `trigger_type` = `PERIODIC`
   - `label` = e.g., `"2025-annual"`
   - `period_start` = start of compliance period
   - `period_end` = end of compliance period
   - Idempotent: If cycle exists, reuse it
3. System finds all employees who:
   - Were active at `period_start` (not new joiners during period)
   - Are still active (or were active during period)
4. For each eligible employee:
   - Query applicable policies for employee's role
   - For each applicable policy:
     - Find ACTIVE PolicyVersion that requires periodic acknowledgement (`periodic_interval_days` is not null)
     - Skip if policy is archived
5. For each (employee, policy_version) pair:
   - Check uniqueness: `(employee_id, policy_version_id, PERIODIC, cycle_id)`
   - If not exists, create `AcknowledgementRequest`:
     - `trigger_type` = `PERIODIC`
     - `cycle_id` = cycle
     - `due_at` = `period_end` or `period_start + periodic_interval_days`
     - `status` = `PENDING`
6. Requests are ready for employee acknowledgement

**Edge Cases:**
- Job retries: Reusing same `cycle_id` ensures idempotency via uniqueness constraint
- Employee joins mid-period: Not included (handled by onboarding only)
- Policy version changes during period: Requests created for version ACTIVE at period start
- Multiple periodic intervals: Each policy version defines its own interval
- Partial failure: Retry only creates missing requests (idempotent)

---

## Story 6: Create Manual Acknowledgement Requests

**Actor:** System Admin / Designated Authority

**Preconditions:**
- Company exists
- Target employees exist
- Policies exist (can be any status, but typically ACTIVE)

**Main Flow:**
1. Admin calls `POST /acknowledgement-requests` with:
   - `employee_ids[]` (array)
   - `policy_version_ids[]` (array)
   - `due_at` timestamp
   - Optional: `cycle_id` or `cycle_label` for grouping
2. System creates or reuses `AcknowledgementCycle` if provided:
   - `trigger_type` = `MANUAL`
   - `label` = provided label or auto-generated
3. For each (employee, policy_version) pair:
   - Validate employee belongs to company
   - Validate policy_version belongs to company
   - Check uniqueness: `(employee_id, policy_version_id, MANUAL, cycle_id)`
   - If not exists, create `AcknowledgementRequest`:
     - `trigger_type` = `MANUAL`
     - `cycle_id` = cycle (if provided)
     - `due_at` = provided timestamp
     - `status` = `PENDING`
4. Requests are ready for employee acknowledgement

**Edge Cases:**
- Employee already has pending request for same policy: Uniqueness prevents duplicate
- Policy version is DRAFT: Allowed (admin can request acknowledgement of draft)
- Invalid employee/policy: Return error for invalid pairs
- Batch partial failure: Some requests created, others fail (transactional per request)

---

## Story 7: Submit Acknowledgement

**Actor:** Employee

**Preconditions:**
- AcknowledgementRequest exists in `PENDING` status
- Request is not overdue (or overdue but still acceptable)
- Employee matches request's employee_id

**Main Flow:**
1. Employee calls `POST /employees/{employeeId}/acknowledgement-requests/{ackRequestId}/acknowledge`
2. System validates:
   - `employeeId` matches request's `employee_id`
   - Request exists and is `PENDING`
   - Request's `policy_version_id` is still valid
3. System creates `Acknowledgement` record:
   - `acknowledgement_request_id` = request id
   - `employee_id` = request's employee_id (enforced match)
   - `policy_version_id` = request's policy_version_id (enforced match)
   - `acknowledged_at` = current timestamp
4. System updates `AcknowledgementRequest`:
   - `status` = `COMPLETED`
   - `completed_at` = current timestamp
5. Acknowledgement is recorded as immutable audit evidence

**Edge Cases:**
- Request already completed: Return error (idempotent check)
- Employee mismatch: Return error (path parameter enforces employee)
- Policy version superseded: Still valid (employee acknowledged the version that was active when requested)
- Late acknowledgement: `completed_at` > `due_at` is allowed (SLA breach tracked separately via escalation)
- Concurrent acknowledgement: Database constraint prevents duplicate acknowledgements per request

---

## Story 8: Detect Overdue Acknowledgements and Escalate

**Actor:** Background Scheduler (runs periodically, e.g., daily)

**Preconditions:**
- AcknowledgementRequests exist
- Some requests may be overdue

**Main Flow:**
1. Scheduler runs periodically (e.g., every hour)
2. System queries `AcknowledgementRequests` where:
   - `status` = `PENDING`
   - `due_at` < current timestamp
   - No escalation exists yet (idempotency check)
3. For each overdue request:
   - Check if escalation already exists (idempotency)
   - If not, create `Escalation`:
     - `acknowledgement_request_id` = request id
     - `escalated_to` = configured escalation target (e.g., "CTO")
     - `escalated_at` = current timestamp
     - `reason` = "SLA breach: acknowledgement overdue"
4. Escalations are immutable records of compliance gaps

**Edge Cases:**
- Acknowledgement happens just before escalation: Both records preserved (historical truth)
- Multiple overdue requests for same employee: Each creates separate escalation
- Job retries: Idempotency check prevents duplicate escalations
- Request completed after escalation: Escalation remains (audit history preserved)
- Future-dated due_at: Not included in overdue scan

---

## Story 9: Handle Policy Version Change During Pending Requests

**Actor:** System (automatic behavior)

**Preconditions:**
- AcknowledgementRequests exist for PolicyVersion v1 (ACTIVE)
- New PolicyVersion v2 is approved and becomes ACTIVE
- v1 transitions to SUPERSEDED
- Some requests for v1 are still PENDING

**Main Flow:**
1. When v2 becomes ACTIVE:
   - v1 status changes to SUPERSEDED
   - Existing PENDING requests for v1 remain unchanged
2. Employees can still acknowledge v1 if they have pending requests
3. Optional: System may create new requests for v2 (policy update trigger)
4. Both versions' acknowledgements are valid audit evidence

**Edge Cases:**
- Employee has pending request for v1, acknowledges after v2 is active: Valid (acknowledged the version that was requested)
- New employee joins after v2 is active: Gets requests for v2 only
- Periodic cycle includes both versions: Requests created for version ACTIVE at period start
- Re-acknowledgement required: New requests created for v2, old requests for v1 remain

---

## Story 10: Configure Policy Applicability by Role

**Actor:** System Admin

**Preconditions:**
- Company exists
- Policies exist
- Employee roles are known

**Main Flow:**
1. Admin configures `policy_applicability`:
   - For each (policy_id, employee_role) pair:
     - Create or update `PolicyApplicability` record
2. System enforces uniqueness: `(policy_id, employee_role)`
3. Applicability is used when:
   - Generating onboarding requests
   - Generating periodic requests
   - Generating manual requests
4. Archived policies are excluded from applicability lookups

**Edge Cases:**
- Policy is archived: Existing applicability remains but is ignored in lookups
- Policy applicability changes: Only affects future request generation
- Role doesn't exist yet: Applicability can be pre-configured
- Multiple policies of same type: Each has separate applicability (policy_id based)

---

## Story 11: Track Audit History

**Actor:** Auditor / System Admin

**Preconditions:**
- System has historical data (policies, versions, acknowledgements, escalations)

**Main Flow:**
1. Auditor queries audit endpoints:
   - `GET /policies/{policyId}/acknowledgements` - All acknowledgements for a policy
   - `GET /employees/{employeeId}/acknowledgement-requests` - Employee's request history
   - `GET /companies/{companyId}/escalations` - All escalations for company
2. System returns immutable historical records:
   - All PolicyVersions (DRAFT, ACTIVE, SUPERSEDED)
   - All AcknowledgementRequests (PENDING, COMPLETED)
   - All Acknowledgements with timestamps
   - All Escalations with timestamps
3. Auditor can reconstruct:
   - What policy version was active at time T
   - Which employees acknowledged which versions
   - Which requests were overdue and escalated
   - Complete timeline of compliance events

**Edge Cases:**
- Policy version superseded: All versions remain in history
- Employee deactivated: Historical data preserved
- Escalation followed by acknowledgement: Both records visible (shows late compliance)

---

## Story 12: Template Upgrade Detection and Prompt

**Actor:** System (background job) / Customer Admin

**Preconditions:**
- Policy was created from template
- PolicyVersion has `source_template_version_id`
- Sprinto releases new template version

**Main Flow:**
1. Background job detects policies with outdated template versions:
   - Find ACTIVE PolicyVersions with `source_template_version_id`
   - Compare to latest `PolicyTemplateVersion` for same template
   - If outdated, create or update `TemplateUpgradeNotification`:
     - `status` = `PENDING`
     - `current_template_version_id` = version used
     - `latest_template_version_id` = latest available
2. Admin calls `GET /companies/{companyId}/template-upgrades`:
   - Returns pending upgrade notifications
3. Admin can:
   - Accept: `POST /policies/{policyId}/template-upgrades/{upgradeId}/accept`
     - Creates new PolicyVersion in DRAFT seeded from latest template
   - Skip: `POST /policies/{policyId}/template-upgrades/{upgradeId}/skip`
     - Updates notification `status` = `SKIPPED`
     - Active policy continues unchanged

**Edge Cases:**
- Multiple template versions released: Only latest is shown
- Policy already upgraded: Notification marked as resolved
- Custom policy (no template): No upgrade notification

---

## Summary of Key Behaviors

1. **Immutability**: PolicyVersions, Acknowledgements, Escalations are never mutated
2. **Time-Aware**: Activation time (`active_from`) separate from approval; requests respect timing
3. **Idempotency**: Cycle-based grouping prevents duplicate requests on retries
4. **Audit-First**: Historical records preserved even when superseded or late
5. **Separation of Concerns**: Requests (obligations) vs Acknowledgements (actions) vs Escalations (breaches)
6. **Role-Based**: Applicability tied to concrete `policy_id`, not `policy_type`
