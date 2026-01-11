import { DataSource } from 'typeorm';
import { Company } from './entities/company.entity';
import { Employee } from './entities/employee.entity';
import { PolicyTemplate } from './entities/policy-template.entity';
import { PolicyTemplateVersion } from './entities/policy-template-version.entity';
import { Policy } from './entities/policy.entity';
import { PolicyVersion, PolicyVersionStatus } from './entities/policy-version.entity';
import { PolicyApplicability } from './entities/policy-applicability.entity';
import { AcknowledgementCycle, AcknowledgementCycleTriggerType } from './entities/acknowledgement-cycle.entity';
import { AcknowledgementRequest, AcknowledgementRequestTriggerType, AcknowledgementRequestStatus } from './entities/acknowledgement-request.entity';
import { Acknowledgement } from './entities/acknowledgement.entity';
import { Escalation } from './entities/escalation.entity';
import { TemplateUpgradeNotification } from './entities/template-upgrade-notification.entity';

/**
 * Seed script to populate the database with demo data.
 * 
 * Demonstrates:
 * - Multiple companies with employees
 * - Policy templates and template-based policies
 * - Custom policies
 * - Policy versioning and approval
 * - Role-based applicability
 * - Onboarding and periodic acknowledgement cycles
 * - Completed and overdue acknowledgements
 * - Escalations for SLA breaches
 */

async function seed() {
  const dataSource = new DataSource({
    type: 'sqlite',
    database: 'sprinto.db',
    entities: [
      Company,
      Employee,
      PolicyTemplate,
      PolicyTemplateVersion,
      Policy,
      PolicyVersion,
      PolicyApplicability,
      AcknowledgementCycle,
      AcknowledgementRequest,
      Acknowledgement,
      Escalation,
      TemplateUpgradeNotification,
    ],
    synchronize: true,
  });

  await dataSource.initialize();
  console.log('Database connected');

  // Clear existing data
  await dataSource.query('DELETE FROM escalations');
  await dataSource.query('DELETE FROM acknowledgements');
  await dataSource.query('DELETE FROM acknowledgement_requests');
  await dataSource.query('DELETE FROM acknowledgement_cycles');
  await dataSource.query('DELETE FROM policy_applicability');
  await dataSource.query('DELETE FROM policy_versions');
  await dataSource.query('DELETE FROM policies');
  await dataSource.query('DELETE FROM policy_template_versions');
  await dataSource.query('DELETE FROM policy_templates');
  await dataSource.query('DELETE FROM employees');
  await dataSource.query('DELETE FROM companies');
  console.log('Cleared existing data');

  // 1. Create Companies
  const company1 = await dataSource.getRepository(Company).save({
    name: 'TechCorp Inc',
  });

  const company2 = await dataSource.getRepository(Company).save({
    name: 'SecureCloud Ltd',
  });

  console.log(`Created ${2} companies`);

  // 2. Create Employees for Company 1
  const cto = await dataSource.getRepository(Employee).save({
    companyId: company1.id,
    name: 'Alice Johnson',
    role: 'CTO',
    joinedAt: new Date('2023-01-01'),
    active: true,
  });

  const engineer1 = await dataSource.getRepository(Employee).save({
    companyId: company1.id,
    name: 'Bob Smith',
    role: 'Engineering',
    joinedAt: new Date('2024-06-15'),
    active: true,
  });

  const engineer2 = await dataSource.getRepository(Employee).save({
    companyId: company1.id,
    name: 'Charlie Davis',
    role: 'Engineering',
    joinedAt: new Date('2025-12-01'),
    active: true,
  });

  const hr = await dataSource.getRepository(Employee).save({
    companyId: company1.id,
    name: 'Diana Lee',
    role: 'HR',
    joinedAt: new Date('2024-03-20'),
    active: true,
  });

  console.log(`Created ${4} employees`);

  // 3. Create Policy Templates (Sprinto-managed)
  const infosecTemplate = await dataSource.getRepository(PolicyTemplate).save({
    policyType: 'Information Security Policy',
  });

  const acceptableUseTemplate = await dataSource.getRepository(PolicyTemplate).save({
    policyType: 'Acceptable Use Policy',
  });

  const dataProtectionTemplate = await dataSource.getRepository(PolicyTemplate).save({
    policyType: 'Data Protection Policy',
  });

  console.log(`Created ${3} policy templates`);

  // 4. Create Template Versions
  const infosecV1 = await dataSource.getRepository(PolicyTemplateVersion).save({
    policyTemplateId: infosecTemplate.id,
    versionNumber: 1,
    content: 'Information Security Policy v1.0 - Employees must use strong passwords, enable MFA, and report security incidents.',
  });

  const infosecV2 = await dataSource.getRepository(PolicyTemplateVersion).save({
    policyTemplateId: infosecTemplate.id,
    versionNumber: 2,
    content: 'Information Security Policy v2.0 - Updated: Employees must use strong passwords (min 12 chars), enable MFA, encrypt sensitive data, and report security incidents within 24 hours.',
  });

  const acceptableUseV1 = await dataSource.getRepository(PolicyTemplateVersion).save({
    policyTemplateId: acceptableUseTemplate.id,
    versionNumber: 1,
    content: 'Acceptable Use Policy v1.0 - Company resources must be used for business purposes only. No unauthorized software installation.',
  });

  const dataProtectionV1 = await dataSource.getRepository(PolicyTemplateVersion).save({
    policyTemplateId: dataProtectionTemplate.id,
    versionNumber: 1,
    content: 'Data Protection Policy v1.0 - Personal data must be processed lawfully, stored securely, and deleted when no longer needed.',
  });

  console.log(`Created ${4} template versions`);

  // 5. Create Policies from Templates
  const infosecPolicy = await dataSource.getRepository(Policy).save({
    companyId: company1.id,
    policyType: 'Information Security Policy',
  });

  // Version 1 (ACTIVE) - based on template v1
  const infosecPolicyV1 = await dataSource.getRepository(PolicyVersion).save({
    policyId: infosecPolicy.id,
    versionNumber: 1,
    status: PolicyVersionStatus.ACTIVE,
    content: infosecV1.content,
    config: { slaHours: 24 },
    sourceTemplateVersionId: infosecV1.id,
    approvedById: cto.id,
    approvedAt: new Date('2024-01-15'),
    activeFrom: new Date('2024-02-01'),
    periodicIntervalDays: 365, // Annual re-acknowledgement
  });

  // Version 2 (DRAFT) - upgraded to template v2, not yet approved
  const infosecPolicyV2 = await dataSource.getRepository(PolicyVersion).save({
    policyId: infosecPolicy.id,
    versionNumber: 2,
    status: PolicyVersionStatus.DRAFT,
    content: infosecV2.content,
    config: { slaHours: 24 },
    sourceTemplateVersionId: infosecV2.id,
    periodicIntervalDays: 365,
  });

  const acceptableUsePolicy = await dataSource.getRepository(Policy).save({
    companyId: company1.id,
    policyType: 'Acceptable Use Policy',
  });

  const acceptableUsePolicyV1 = await dataSource.getRepository(PolicyVersion).save({
    policyId: acceptableUsePolicy.id,
    versionNumber: 1,
    status: PolicyVersionStatus.ACTIVE,
    content: acceptableUseV1.content,
    sourceTemplateVersionId: acceptableUseV1.id,
    approvedById: cto.id,
    approvedAt: new Date('2024-01-15'),
    activeFrom: new Date('2024-02-01'),
    periodicIntervalDays: 365,
  });

  // 6. Create Custom Policy (not from template)
  const remoteWorkPolicy = await dataSource.getRepository(Policy).save({
    companyId: company1.id,
    policyType: 'Remote Work Policy',
  });

  const remoteWorkPolicyV1 = await dataSource.getRepository(PolicyVersion).save({
    policyId: remoteWorkPolicy.id,
    versionNumber: 1,
    status: PolicyVersionStatus.ACTIVE,
    content: 'Remote Work Policy v1.0 - Employees working remotely must use company VPN, secure home network, and maintain regular communication with their team.',
    config: { vpnRequired: true },
    sourceTemplateVersionId: null, // Custom policy
    approvedById: cto.id,
    approvedAt: new Date('2024-03-01'),
    activeFrom: new Date('2024-03-15'),
    periodicIntervalDays: null, // No periodic re-ack required
  });

  console.log(`Created ${3} policies with ${4} versions`);

  // 7. Configure Policy Applicability
  // Infosec applies to all roles
  await dataSource.getRepository(PolicyApplicability).save([
    { companyId: company1.id, policyId: infosecPolicy.id, employeeRole: 'Engineering' },
    { companyId: company1.id, policyId: infosecPolicy.id, employeeRole: 'HR' },
    { companyId: company1.id, policyId: infosecPolicy.id, employeeRole: 'CTO' },
  ]);

  // Acceptable Use applies to all roles
  await dataSource.getRepository(PolicyApplicability).save([
    { companyId: company1.id, policyId: acceptableUsePolicy.id, employeeRole: 'Engineering' },
    { companyId: company1.id, policyId: acceptableUsePolicy.id, employeeRole: 'HR' },
    { companyId: company1.id, policyId: acceptableUsePolicy.id, employeeRole: 'CTO' },
  ]);

  // Remote Work applies only to Engineering
  await dataSource.getRepository(PolicyApplicability).save([
    { companyId: company1.id, policyId: remoteWorkPolicy.id, employeeRole: 'Engineering' },
  ]);

  console.log(`Configured policy applicability`);

  // 8. Create Acknowledgement Cycles
  // Onboarding cycle for engineer1 (Bob)
  const bobOnboardingCycle = await dataSource.getRepository(AcknowledgementCycle).save({
    companyId: company1.id,
    label: 'onboarding-bob-2024-06-15',
    triggerType: AcknowledgementCycleTriggerType.ONBOARDING,
    periodStart: new Date('2024-06-15'),
    periodEnd: new Date('2024-07-15'), // 30 days
  });

  // Onboarding cycle for engineer2 (Charlie) - recent
  const charlieOnboardingCycle = await dataSource.getRepository(AcknowledgementCycle).save({
    companyId: company1.id,
    label: 'onboarding-charlie-2025-12-01',
    triggerType: AcknowledgementCycleTriggerType.ONBOARDING,
    periodStart: new Date('2025-12-01'),
    periodEnd: new Date('2025-12-31'),
  });

  // Periodic cycle for 2025 annual acknowledgements
  const annual2025Cycle = await dataSource.getRepository(AcknowledgementCycle).save({
    companyId: company1.id,
    label: '2025-annual',
    triggerType: AcknowledgementCycleTriggerType.PERIODIC,
    periodStart: new Date('2025-01-01'),
    periodEnd: new Date('2025-12-31'),
  });

  console.log(`Created ${3} acknowledgement cycles`);

  // 9. Create Acknowledgement Requests
  // Bob's onboarding requests (completed)
  const bobReq1 = await dataSource.getRepository(AcknowledgementRequest).save({
    companyId: company1.id,
    employeeId: engineer1.id,
    policyVersionId: infosecPolicyV1.id,
    cycleId: bobOnboardingCycle.id,
    triggerType: AcknowledgementRequestTriggerType.ONBOARDING,
    requestedAt: new Date('2024-06-15'),
    dueAt: new Date('2024-07-15'),
    status: AcknowledgementRequestStatus.COMPLETED,
    completedAt: new Date('2024-06-20'),
  });

  const bobReq2 = await dataSource.getRepository(AcknowledgementRequest).save({
    companyId: company1.id,
    employeeId: engineer1.id,
    policyVersionId: acceptableUsePolicyV1.id,
    cycleId: bobOnboardingCycle.id,
    triggerType: AcknowledgementRequestTriggerType.ONBOARDING,
    requestedAt: new Date('2024-06-15'),
    dueAt: new Date('2024-07-15'),
    status: AcknowledgementRequestStatus.COMPLETED,
    completedAt: new Date('2024-06-21'),
  });

  const bobReq3 = await dataSource.getRepository(AcknowledgementRequest).save({
    companyId: company1.id,
    employeeId: engineer1.id,
    policyVersionId: remoteWorkPolicyV1.id,
    cycleId: bobOnboardingCycle.id,
    triggerType: AcknowledgementRequestTriggerType.ONBOARDING,
    requestedAt: new Date('2024-06-15'),
    dueAt: new Date('2024-07-15'),
    status: AcknowledgementRequestStatus.COMPLETED,
    completedAt: new Date('2024-06-22'),
  });

  // Charlie's onboarding requests (some pending, one overdue)
  const charlieReq1 = await dataSource.getRepository(AcknowledgementRequest).save({
    companyId: company1.id,
    employeeId: engineer2.id,
    policyVersionId: infosecPolicyV1.id,
    cycleId: charlieOnboardingCycle.id,
    triggerType: AcknowledgementRequestTriggerType.ONBOARDING,
    requestedAt: new Date('2025-12-01'),
    dueAt: new Date('2025-12-31'),
    status: AcknowledgementRequestStatus.PENDING,
  });

  const charlieReq2 = await dataSource.getRepository(AcknowledgementRequest).save({
    companyId: company1.id,
    employeeId: engineer2.id,
    policyVersionId: acceptableUsePolicyV1.id,
    cycleId: charlieOnboardingCycle.id,
    triggerType: AcknowledgementRequestTriggerType.ONBOARDING,
    requestedAt: new Date('2025-12-01'),
    dueAt: new Date('2025-12-10'), // Already overdue
    status: AcknowledgementRequestStatus.PENDING,
  });

  const charlieReq3 = await dataSource.getRepository(AcknowledgementRequest).save({
    companyId: company1.id,
    employeeId: engineer2.id,
    policyVersionId: remoteWorkPolicyV1.id,
    cycleId: charlieOnboardingCycle.id,
    triggerType: AcknowledgementRequestTriggerType.ONBOARDING,
    requestedAt: new Date('2025-12-01'),
    dueAt: new Date('2025-12-31'),
    status: AcknowledgementRequestStatus.COMPLETED,
    completedAt: new Date('2025-12-05'),
  });

  // Periodic requests for 2025 (for employees active at period start)
  const dianaPeriodicReq1 = await dataSource.getRepository(AcknowledgementRequest).save({
    companyId: company1.id,
    employeeId: hr.id,
    policyVersionId: infosecPolicyV1.id,
    cycleId: annual2025Cycle.id,
    triggerType: AcknowledgementRequestTriggerType.PERIODIC,
    requestedAt: new Date('2025-01-05'),
    dueAt: new Date('2025-12-31'),
    status: AcknowledgementRequestStatus.COMPLETED,
    completedAt: new Date('2025-01-10'),
  });

  const dianaPeriodicReq2 = await dataSource.getRepository(AcknowledgementRequest).save({
    companyId: company1.id,
    employeeId: hr.id,
    policyVersionId: acceptableUsePolicyV1.id,
    cycleId: annual2025Cycle.id,
    triggerType: AcknowledgementRequestTriggerType.PERIODIC,
    requestedAt: new Date('2025-01-05'),
    dueAt: new Date('2025-12-31'),
    status: AcknowledgementRequestStatus.PENDING,
  });

  console.log(`Created ${8} acknowledgement requests`);

  // 10. Create Acknowledgements (for completed requests)
  await dataSource.getRepository(Acknowledgement).save({
    acknowledgementRequestId: bobReq1.id,
    employeeId: engineer1.id,
    policyVersionId: infosecPolicyV1.id,
    acknowledgedAt: new Date('2024-06-20'),
  });

  await dataSource.getRepository(Acknowledgement).save({
    acknowledgementRequestId: bobReq2.id,
    employeeId: engineer1.id,
    policyVersionId: acceptableUsePolicyV1.id,
    acknowledgedAt: new Date('2024-06-21'),
  });

  await dataSource.getRepository(Acknowledgement).save({
    acknowledgementRequestId: bobReq3.id,
    employeeId: engineer1.id,
    policyVersionId: remoteWorkPolicyV1.id,
    acknowledgedAt: new Date('2024-06-22'),
  });

  await dataSource.getRepository(Acknowledgement).save({
    acknowledgementRequestId: charlieReq3.id,
    employeeId: engineer2.id,
    policyVersionId: remoteWorkPolicyV1.id,
    acknowledgedAt: new Date('2025-12-05'),
  });

  await dataSource.getRepository(Acknowledgement).save({
    acknowledgementRequestId: dianaPeriodicReq1.id,
    employeeId: hr.id,
    policyVersionId: infosecPolicyV1.id,
    acknowledgedAt: new Date('2025-01-10'),
  });

  console.log(`Created ${5} acknowledgements`);

  // 11. Create Escalations (for overdue requests)
  await dataSource.getRepository(Escalation).save({
    acknowledgementRequestId: charlieReq2.id,
    escalatedTo: 'CTO',
    escalatedAt: new Date('2025-12-11'),
    reason: 'SLA breach: acknowledgement overdue since 2025-12-10',
  });

  console.log(`Created ${1} escalation`);

  console.log('\n✅ Seed data created successfully!');
  console.log('\nSummary:');
  console.log('- 2 companies');
  console.log('- 4 employees (CTO, 2 Engineers, 1 HR)');
  console.log('- 3 policy templates with 4 versions');
  console.log('- 3 policies (2 template-based, 1 custom) with 4 versions');
  console.log('- Policy applicability configured by role');
  console.log('- 3 acknowledgement cycles (2 onboarding, 1 annual)');
  console.log('- 8 acknowledgement requests (5 completed, 3 pending/overdue)');
  console.log('- 5 acknowledgements');
  console.log('- 1 escalation for overdue acknowledgement');
  console.log('\nDemo scenarios:');
  console.log('- Bob (Engineer): Completed all onboarding acknowledgements');
  console.log('- Charlie (Engineer): Has 1 overdue, 1 pending, 1 completed acknowledgement');
  console.log('- Diana (HR): Completed periodic infosec, has pending acceptable use');
  console.log('- Infosec Policy has v2 in DRAFT (template upgrade scenario)');

  await dataSource.destroy();
}

seed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
