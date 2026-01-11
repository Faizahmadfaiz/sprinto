import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PolicyRepository } from './policy.repository';
import { Policy } from '../entities/policy.entity';
import { PolicyVersion, PolicyVersionStatus } from '../entities/policy-version.entity';
import { PolicyApplicability } from '../entities/policy-applicability.entity';

export interface CreatePolicyDto {
  companyId: number;
  policyType: string;
  content: string;
  config?: Record<string, any>;
  sourceTemplateVersionId?: number;
  periodicIntervalDays?: number;
}

export interface CreatePolicyVersionDto {
  content: string;
  config?: Record<string, any>;
  sourceTemplateVersionId?: number;
  periodicIntervalDays?: number;
}

/**
 * PolicyService
 * 
 * Responsibilities:
 * - Create policies (from template or custom)
 * - Create policy versions (updates)
 * - Approve and activate policy versions
 * - Manage policy applicability by role
 * - Query active policy versions at a given time
 * 
 * Enforces invariants:
 * - Only one ACTIVE PolicyVersion per Policy at any time
 * - PolicyVersions are immutable after creation
 */
@Injectable()
export class PolicyService {
  constructor(private readonly policyRepository: PolicyRepository) {}

  /**
   * Create a new policy with its first version in DRAFT state.
   * Can be created from a template or as a custom policy.
   */
  async createPolicy(data: CreatePolicyDto): Promise<{ policy: Policy; version: PolicyVersion }> {
    // Create policy identity
    const policy = await this.policyRepository.createPolicy({
      companyId: data.companyId,
      policyType: data.policyType,
    });

    // Create first version (version 1) in DRAFT status
    const version = await this.policyRepository.createPolicyVersion({
      policyId: policy.id,
      versionNumber: 1,
      status: PolicyVersionStatus.DRAFT,
      content: data.content,
      config: data.config || null,
      sourceTemplateVersionId: data.sourceTemplateVersionId || null,
      periodicIntervalDays: data.periodicIntervalDays || null,
    });

    return { policy, version };
  }

  /**
   * Create a new version of an existing policy.
   * New version starts in DRAFT state.
   * Existing ACTIVE version remains unchanged until new version is approved.
   */
  async createPolicyVersion(
    policyId: number,
    data: CreatePolicyVersionDto,
  ): Promise<PolicyVersion> {
    const policy = await this.policyRepository.findPolicyById(policyId);
    if (!policy) {
      throw new NotFoundException(`Policy ${policyId} not found`);
    }

    if (policy.isArchived()) {
      throw new BadRequestException('Cannot create version for archived policy');
    }

    // Get next version number
    const maxVersion = await this.policyRepository.getMaxVersionNumber(policyId);
    const nextVersion = maxVersion + 1;

    // Create new version in DRAFT
    const version = await this.policyRepository.createPolicyVersion({
      policyId,
      versionNumber: nextVersion,
      status: PolicyVersionStatus.DRAFT,
      content: data.content,
      config: data.config || null,
      sourceTemplateVersionId: data.sourceTemplateVersionId || null,
      periodicIntervalDays: data.periodicIntervalDays || null,
    });

    return version;
  }

  /**
   * Approve a policy version and activate it.
   * 
   * Critical logic:
   * 1. Approval can happen before activation (future-dated active_from)
   * 2. Only one ACTIVE version per policy at any time
   * 3. Previous ACTIVE version is SUPERSEDED when new version activates
   * 
   * Edge case: If active_from is in the future, status becomes ACTIVE but
   * the version only becomes "effective" after active_from passes.
   */
  async approvePolicyVersion(
    policyVersionId: number,
    approverId: number,
    activeFrom?: Date,
  ): Promise<PolicyVersion> {
    const version = await this.policyRepository.findPolicyVersionById(policyVersionId);
    if (!version) {
      throw new NotFoundException(`PolicyVersion ${policyVersionId} not found`);
    }

    if (version.status !== PolicyVersionStatus.DRAFT) {
      throw new BadRequestException('Only DRAFT versions can be approved');
    }

    const activationTime = activeFrom || new Date();

    // Find and supersede current ACTIVE version (if any)
    const currentActive = await this.policyRepository.findCurrentActiveVersion(
      version.policyId,
    );

    if (currentActive) {
      await this.policyRepository.updatePolicyVersion(currentActive.id, {
        status: PolicyVersionStatus.SUPERSEDED,
        activeTo: activationTime,
      });
    }

    // Approve and activate new version
    await this.policyRepository.updatePolicyVersion(version.id, {
      status: PolicyVersionStatus.ACTIVE,
      approvedById: approverId,
      approvedAt: new Date(),
      activeFrom: activationTime,
    });

    const updated = await this.policyRepository.findPolicyVersionById(version.id);
    if (!updated) {
      throw new NotFoundException(`PolicyVersion ${version.id} not found after update`);
    }
    return updated;
  }

  /**
   * Get the active policy version at a specific time.
   * Respects active_from and active_to timestamps.
   */
  async getActivePolicyVersion(
    policyId: number,
    atTime: Date = new Date(),
  ): Promise<PolicyVersion | null> {
    return this.policyRepository.findActivePolicyVersion(policyId, atTime);
  }

  /**
   * Get all active policy versions for a company at a given time.
   * Excludes archived policies.
   */
  async getActivePolicyVersionsByCompany(
    companyId: number,
    atTime: Date = new Date(),
  ): Promise<PolicyVersion[]> {
    return this.policyRepository.findActivePolicyVersionsByCompany(companyId, atTime);
  }

  /**
   * Get all active policy versions applicable to a specific employee role.
   */
  async getApplicablePolicyVersions(
    companyId: number,
    employeeRole: string,
    atTime: Date = new Date(),
  ): Promise<PolicyVersion[]> {
    // Get applicable policy IDs for this role
    const policyIds = await this.policyRepository.findApplicablePolicyIds(
      companyId,
      employeeRole,
    );

    if (policyIds.length === 0) {
      return [];
    }

    // Get active versions for these policies
    const allActive = await this.policyRepository.findActivePolicyVersionsByCompany(
      companyId,
      atTime,
    );

    return allActive.filter((v) => policyIds.includes(v.policyId));
  }

  /**
   * Configure policy applicability for a role.
   */
  async configurePolicyApplicability(
    companyId: number,
    policyId: number,
    employeeRole: string,
  ): Promise<PolicyApplicability> {
    return this.policyRepository.upsertPolicyApplicability({
      companyId,
      policyId,
      employeeRole,
    });
  }

  /**
   * Archive a policy.
   * Archived policies stop generating new acknowledgement requests.
   * Historical data remains intact.
   */
  async archivePolicy(policyId: number): Promise<void> {
    const policy = await this.policyRepository.findPolicyById(policyId);
    if (!policy) {
      throw new NotFoundException(`Policy ${policyId} not found`);
    }

    await this.policyRepository.archivePolicy(policyId);
  }

  /**
   * List all policies for a company.
   */
  async listPoliciesByCompany(companyId: number): Promise<Policy[]> {
    return this.policyRepository.findPoliciesByCompany(companyId);
  }

  /**
   * List all versions of a policy.
   */
  async listPolicyVersions(policyId: number): Promise<PolicyVersion[]> {
    return this.policyRepository.findVersionsByPolicy(policyId);
  }
}
