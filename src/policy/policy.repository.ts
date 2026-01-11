import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThanOrEqual, MoreThan, IsNull, Or } from 'typeorm';
import { Policy } from '../entities/policy.entity';
import { PolicyVersion, PolicyVersionStatus } from '../entities/policy-version.entity';
import { PolicyApplicability } from '../entities/policy-applicability.entity';

/**
 * PolicyRepository
 * 
 * Data access layer for Policy, PolicyVersion, and PolicyApplicability.
 * Encapsulates TypeORM queries and enforces domain constraints.
 */
@Injectable()
export class PolicyRepository {
  constructor(
    @InjectRepository(Policy)
    private readonly policyRepo: Repository<Policy>,
    @InjectRepository(PolicyVersion)
    private readonly policyVersionRepo: Repository<PolicyVersion>,
    @InjectRepository(PolicyApplicability)
    private readonly applicabilityRepo: Repository<PolicyApplicability>,
  ) {}

  async createPolicy(data: Partial<Policy>): Promise<Policy> {
    const policy = this.policyRepo.create(data);
    return this.policyRepo.save(policy);
  }

  async findPolicyById(id: number): Promise<Policy | null> {
    return this.policyRepo.findOne({ where: { id } });
  }

  async findPoliciesByCompany(companyId: number): Promise<Policy[]> {
    return this.policyRepo.find({
      where: { companyId },
      relations: ['versions'],
      order: { createdAt: 'DESC' },
    });
  }

  async createPolicyVersion(data: Partial<PolicyVersion>): Promise<PolicyVersion> {
    const version = this.policyVersionRepo.create(data);
    return this.policyVersionRepo.save(version);
  }

  async findPolicyVersionById(id: number): Promise<PolicyVersion | null> {
    return this.policyVersionRepo.findOne({ where: { id } });
  }

  async findVersionsByPolicy(policyId: number): Promise<PolicyVersion[]> {
    return this.policyVersionRepo.find({
      where: { policyId },
      order: { versionNumber: 'DESC' },
    });
  }

  async getMaxVersionNumber(policyId: number): Promise<number> {
    const result = await this.policyVersionRepo
      .createQueryBuilder('pv')
      .select('MAX(pv.version_number)', 'max')
      .where('pv.policy_id = :policyId', { policyId })
      .getRawOne();
    return result?.max || 0;
  }

  /**
   * Find the currently ACTIVE policy version at a given time.
   * Respects active_from and active_to timestamps.
   */
  async findActivePolicyVersion(
    policyId: number,
    atTime: Date = new Date(),
  ): Promise<PolicyVersion | null> {
    return this.policyVersionRepo
      .createQueryBuilder('pv')
      .where('pv.policy_id = :policyId', { policyId })
      .andWhere('pv.status = :status', { status: PolicyVersionStatus.ACTIVE })
      .andWhere(
        '(pv.active_from IS NULL OR pv.active_from <= :atTime)',
        { atTime },
      )
      .andWhere(
        '(pv.active_to IS NULL OR pv.active_to > :atTime)',
        { atTime },
      )
      .getOne();
  }

  /**
   * Find all ACTIVE policy versions for a company at a given time.
   * Used by scheduler to generate acknowledgement requests.
   */
  async findActivePolicyVersionsByCompany(
    companyId: number,
    atTime: Date = new Date(),
  ): Promise<PolicyVersion[]> {
    return this.policyVersionRepo
      .createQueryBuilder('pv')
      .innerJoin('pv.policy', 'p')
      .where('p.company_id = :companyId', { companyId })
      .andWhere('p.archived_at IS NULL') // Exclude archived policies
      .andWhere('pv.status = :status', { status: PolicyVersionStatus.ACTIVE })
      .andWhere(
        '(pv.active_from IS NULL OR pv.active_from <= :atTime)',
        { atTime },
      )
      .andWhere(
        '(pv.active_to IS NULL OR pv.active_to > :atTime)',
        { atTime },
      )
      .getMany();
  }

  /**
   * Update policy version status (for approval and superseding).
   */
  async updatePolicyVersion(
    id: number,
    data: Partial<PolicyVersion>,
  ): Promise<void> {
    await this.policyVersionRepo.update(id, data);
  }

  /**
   * Find the currently ACTIVE version for a policy (if any).
   * Used to supersede when approving a new version.
   */
  async findCurrentActiveVersion(policyId: number): Promise<PolicyVersion | null> {
    return this.policyVersionRepo.findOne({
      where: {
        policyId,
        status: PolicyVersionStatus.ACTIVE,
      },
    });
  }

  /**
   * Create or update policy applicability rule.
   */
  async upsertPolicyApplicability(
    data: Partial<PolicyApplicability>,
  ): Promise<PolicyApplicability> {
    const existing = await this.applicabilityRepo.findOne({
      where: {
        policyId: data.policyId,
        employeeRole: data.employeeRole,
      },
    });

    if (existing) {
      return existing;
    }

    const applicability = this.applicabilityRepo.create(data);
    return this.applicabilityRepo.save(applicability);
  }

  /**
   * Find applicable policy IDs for a given employee role.
   * Excludes archived policies.
   */
  async findApplicablePolicyIds(
    companyId: number,
    employeeRole: string,
  ): Promise<number[]> {
    const results = await this.applicabilityRepo
      .createQueryBuilder('pa')
      .innerJoin('pa.policy', 'p')
      .select('pa.policy_id', 'policyId')
      .where('pa.company_id = :companyId', { companyId })
      .andWhere('pa.employee_role = :employeeRole', { employeeRole })
      .andWhere('p.archived_at IS NULL') // Exclude archived policies
      .getRawMany();

    return results.map((r) => parseInt(r.policyId));
  }

  /**
   * Archive a policy.
   */
  async archivePolicy(policyId: number): Promise<void> {
    await this.policyRepo.update(policyId, { archivedAt: new Date() });
  }
}
