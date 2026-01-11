import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { AcknowledgementRepository } from './acknowledgement.repository';
import { PolicyService } from '../policy/policy.service';
import {
  AcknowledgementRequest,
  AcknowledgementRequestTriggerType,
  AcknowledgementRequestStatus,
} from '../entities/acknowledgement-request.entity';
import { Acknowledgement } from '../entities/acknowledgement.entity';
import { AcknowledgementCycle, AcknowledgementCycleTriggerType } from '../entities/acknowledgement-cycle.entity';
import { Employee } from '../entities/employee.entity';

/**
 * AcknowledgementService
 * 
 * Responsibilities:
 * - Create acknowledgement requests (onboarding, periodic, manual, policy update)
 * - Submit acknowledgements (employee actions)
 * - Enforce acknowledgement invariants (employee/policy_version match)
 * - Manage acknowledgement cycles for deduplication
 * 
 * Enforces invariants:
 * - Acknowledgement employee_id and policy_version_id must match request
 * - Uniqueness: (employee_id, policy_version_id, trigger_type, cycle_id)
 */
@Injectable()
export class AcknowledgementService {
  constructor(
    private readonly acknowledgementRepository: AcknowledgementRepository,
    private readonly policyService: PolicyService,
    private readonly dataSource: DataSource,
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
  ) {}

  /**
   * Create onboarding acknowledgement requests for a new employee.
   * 
   * Flow:
   * 1. Find applicable policy versions based on employee role
   * 2. Create cycle for this employee's onboarding
   * 3. Create requests for each applicable policy version
   * 4. Due date = joined_at + 30 days (or configured SLA)
   */
  async createOnboardingRequests(employeeId: number): Promise<AcknowledgementRequest[]> {
    const employee = await this.employeeRepo.findOne({ where: { id: employeeId } });
    if (!employee) {
      throw new NotFoundException(`Employee ${employeeId} not found`);
    }

    // Get applicable policy versions for employee's role
    const applicablePolicyVersions = await this.policyService.getApplicablePolicyVersions(
      employee.companyId,
      employee.role,
      employee.joinedAt, // Policies active at joining time
    );

    if (applicablePolicyVersions.length === 0) {
      return [];
    }

    // Create or reuse onboarding cycle for this employee
    const cycleLabel = `onboarding-${employeeId}-${employee.joinedAt.toISOString().split('T')[0]}`;
    const dueDate = new Date(employee.joinedAt);
    dueDate.setDate(dueDate.getDate() + 30); // 30 days SLA

    const cycle = await this.acknowledgementRepository.findOrCreateCycle(
      employee.companyId,
      cycleLabel,
      AcknowledgementCycleTriggerType.ONBOARDING,
      employee.joinedAt,
      dueDate,
    );

    // Create requests for each applicable policy version
    const requests: Partial<AcknowledgementRequest>[] = applicablePolicyVersions.map((pv) => ({
      companyId: employee.companyId,
      employeeId: employee.id,
      policyVersionId: pv.id,
      cycleId: cycle.id,
      triggerType: AcknowledgementRequestTriggerType.ONBOARDING,
      requestedAt: new Date(),
      dueAt: dueDate,
      status: AcknowledgementRequestStatus.PENDING,
    }));

    await this.acknowledgementRepository.bulkCreateAcknowledgementRequests(requests);

    return this.acknowledgementRepository.findAcknowledgementRequestsByEmployee(employeeId);
  }

  /**
   * Create periodic acknowledgement requests for a company.
   * 
   * Flow:
   * 1. Find all active employees at period start
   * 2. For each employee, find applicable policy versions requiring periodic re-ack
   * 3. Create cycle for this period (idempotent)
   * 4. Create requests (uniqueness constraint prevents duplicates on retries)
   * 
   * Edge cases:
   * - Employees who joined during period are excluded (handled by onboarding only)
   * - Policy versions without periodic_interval_days are skipped
   * - Archived policies are excluded
   */
  async createPeriodicRequests(
    companyId: number,
    cycleLabel: string,
    periodStart: Date,
    periodEnd: Date,
  ): Promise<number> {
    // Find employees active at period start
    const employees = await this.employeeRepo
      .createQueryBuilder('e')
      .where('e.company_id = :companyId', { companyId })
      .andWhere('e.joined_at <= :periodStart', { periodStart })
      .andWhere('e.active = :active', { active: true })
      .getMany();

    if (employees.length === 0) {
      return 0;
    }

    // Create or reuse cycle (idempotent)
    const cycle = await this.acknowledgementRepository.findOrCreateCycle(
      companyId,
      cycleLabel,
      AcknowledgementCycleTriggerType.PERIODIC,
      periodStart,
      periodEnd,
    );

    // Create requests for each employee
    const requests: Partial<AcknowledgementRequest>[] = [];

    for (const employee of employees) {
      // Get applicable policy versions for employee's role
      const applicablePolicyVersions = await this.policyService.getApplicablePolicyVersions(
        companyId,
        employee.role,
        periodStart, // Policies active at period start
      );

      // Filter: only versions requiring periodic acknowledgement
      const periodicVersions = applicablePolicyVersions.filter(
        (pv) => pv.periodicIntervalDays !== null,
      );

      for (const pv of periodicVersions) {
        requests.push({
          companyId,
          employeeId: employee.id,
          policyVersionId: pv.id,
          cycleId: cycle.id,
          triggerType: AcknowledgementRequestTriggerType.PERIODIC,
          requestedAt: new Date(),
          dueAt: periodEnd,
          status: AcknowledgementRequestStatus.PENDING,
        });
      }
    }

    if (requests.length > 0) {
      await this.acknowledgementRepository.bulkCreateAcknowledgementRequests(requests);
    }

    return requests.length;
  }

  /**
   * Create manual acknowledgement requests.
   * 
   * Used for:
   * - Ad-hoc compliance enforcement
   * - Policy update re-acknowledgements
   * - Targeted acknowledgement requests
   */
  async createManualRequests(
    companyId: number,
    employeeIds: number[],
    policyVersionIds: number[],
    dueAt: Date,
    cycleLabel?: string,
  ): Promise<number> {
    // Create cycle if label provided (for grouping)
    let cycleId: number | null = null;
    if (cycleLabel) {
      const cycle = await this.acknowledgementRepository.findOrCreateCycle(
        companyId,
        cycleLabel,
        AcknowledgementCycleTriggerType.MANUAL,
        new Date(),
        dueAt,
      );
      cycleId = cycle.id;
    }

    // Create requests for all combinations
    const requests: Partial<AcknowledgementRequest>[] = [];
    for (const employeeId of employeeIds) {
      for (const policyVersionId of policyVersionIds) {
        requests.push({
          companyId,
          employeeId,
          policyVersionId,
          cycleId,
          triggerType: AcknowledgementRequestTriggerType.MANUAL,
          requestedAt: new Date(),
          dueAt,
          status: AcknowledgementRequestStatus.PENDING,
        });
      }
    }

    if (requests.length > 0) {
      await this.acknowledgementRepository.bulkCreateAcknowledgementRequests(requests);
    }

    return requests.length;
  }

  /**
   * Submit an acknowledgement for a request.
   * 
   * Critical invariants enforced:
   * 1. Request must exist and be PENDING
   * 2. Employee ID must match request's employee ID (via path parameter)
   * 3. Acknowledgement employee_id and policy_version_id must match request
   * 4. Request marked as COMPLETED atomically
   * 
   * Edge case: Late acknowledgement (completed_at > due_at) is allowed.
   * SLA breach is tracked via escalation, not by preventing acknowledgement.
   */
  async submitAcknowledgement(
    employeeId: number,
    acknowledgementRequestId: number,
  ): Promise<Acknowledgement> {
    return this.dataSource.transaction(async (manager) => {
      const request = await manager.findOne(AcknowledgementRequest, {
        where: { id: acknowledgementRequestId },
      });

      if (!request) {
        throw new NotFoundException(`AcknowledgementRequest ${acknowledgementRequestId} not found`);
      }

      if (request.employeeId !== employeeId) {
        throw new BadRequestException('Employee ID does not match request');
      }

      if (request.status === AcknowledgementRequestStatus.COMPLETED) {
        throw new BadRequestException('Request already completed');
      }

      // Create acknowledgement
      const acknowledgement = manager.create(Acknowledgement, {
        acknowledgementRequestId: request.id,
        employeeId: request.employeeId,
        policyVersionId: request.policyVersionId,
        acknowledgedAt: new Date(),
      });

      // Validate invariants before saving
      acknowledgement.validateInvariants(request);

      await manager.save(acknowledgement);

      // Mark request as completed
      const completedAt = new Date();
      await manager.update(AcknowledgementRequest, request.id, {
        status: AcknowledgementRequestStatus.COMPLETED,
        completedAt,
      });

      return acknowledgement;
    });
  }

  /**
   * Get acknowledgement requests for an employee.
   */
  async getEmployeeRequests(employeeId: number): Promise<AcknowledgementRequest[]> {
    return this.acknowledgementRepository.findAcknowledgementRequestsByEmployee(employeeId);
  }

  /**
   * Get all overdue requests (for escalation job).
   */
  async getOverdueRequests(): Promise<AcknowledgementRequest[]> {
    return this.acknowledgementRepository.findOverdueRequests();
  }

  /**
   * Get acknowledgements for a policy.
   */
  async getAcknowledgementsByPolicy(policyId: number): Promise<Acknowledgement[]> {
    return this.acknowledgementRepository.findAcknowledgementsByPolicy(policyId);
  }
}
