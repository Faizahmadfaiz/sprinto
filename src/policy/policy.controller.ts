import { Controller, Post, Get, Param, Body, ParseIntPipe } from '@nestjs/common';
import { PolicyService, CreatePolicyDto as ServiceCreatePolicyDto, CreatePolicyVersionDto as ServiceCreatePolicyVersionDto } from './policy.service';
import { 
  CreatePolicyDto, 
  CreatePolicyVersionDto, 
  ApprovePolicyVersionDto,
  ConfigurePolicyApplicabilityDto,
} from './dto/create-policy.dto';

/**
 * PolicyController
 * 
 * Thin HTTP adapter over PolicyService.
 * Handles:
 * - POST /companies/:id/policies - Create policy
 * - POST /policies/:id/versions - Create policy version
 * - POST /policy-versions/:id/approve - Approve and activate
 * - GET /companies/:id/policies - List policies
 * - GET /policies/:id/versions - List versions
 */
@Controller('api')
export class PolicyController {
  constructor(private readonly policyService: PolicyService) {}

  /**
   * POST /api/companies/:companyId/policies
   * Create a new policy with first version in DRAFT state.
   */
  @Post('companies/:companyId/policies')
  async createPolicy(
    @Param('companyId', ParseIntPipe) companyId: number,
    @Body() dto: CreatePolicyDto,
  ) {
    const serviceDto: ServiceCreatePolicyDto = {
      companyId,
      policyType: dto.policyType,
      content: dto.content,
      config: dto.config,
      sourceTemplateVersionId: dto.sourceTemplateVersionId,
      periodicIntervalDays: dto.periodicIntervalDays,
    };

    const result = await this.policyService.createPolicy(serviceDto);
    return {
      policy: result.policy,
      version: result.version,
    };
  }

  /**
   * POST /api/policies/:policyId/versions
   * Create a new version of an existing policy.
   */
  @Post('policies/:policyId/versions')
  async createPolicyVersion(
    @Param('policyId', ParseIntPipe) policyId: number,
    @Body() dto: CreatePolicyVersionDto,
  ) {
    const serviceDto: ServiceCreatePolicyVersionDto = {
      content: dto.content,
      config: dto.config,
      sourceTemplateVersionId: dto.sourceTemplateVersionId,
      periodicIntervalDays: dto.periodicIntervalDays,
    };

    const version = await this.policyService.createPolicyVersion(policyId, serviceDto);
    return { version };
  }

  /**
   * POST /api/policy-versions/:versionId/approve
   * Approve a policy version and activate it.
   */
  @Post('policy-versions/:versionId/approve')
  async approvePolicyVersion(
    @Param('versionId', ParseIntPipe) versionId: number,
    @Body() dto: ApprovePolicyVersionDto,
  ) {
    const activeFrom = dto.activeFrom ? new Date(dto.activeFrom) : undefined;
    const version = await this.policyService.approvePolicyVersion(
      versionId,
      dto.approverId,
      activeFrom,
    );
    return { version };
  }

  /**
   * GET /api/companies/:companyId/policies
   * List all policies for a company.
   */
  @Get('companies/:companyId/policies')
  async listPolicies(@Param('companyId', ParseIntPipe) companyId: number) {
    const policies = await this.policyService.listPoliciesByCompany(companyId);
    return { policies };
  }

  /**
   * GET /api/policies/:policyId/versions
   * List all versions of a policy.
   */
  @Get('policies/:policyId/versions')
  async listPolicyVersions(@Param('policyId', ParseIntPipe) policyId: number) {
    const versions = await this.policyService.listPolicyVersions(policyId);
    return { versions };
  }

  /**
   * POST /api/policies/:policyId/archive
   * Archive a policy.
   */
  @Post('policies/:policyId/archive')
  async archivePolicy(@Param('policyId', ParseIntPipe) policyId: number) {
    await this.policyService.archivePolicy(policyId);
    return { message: 'Policy archived successfully' };
  }

  /**
   * POST /api/companies/:companyId/policy-applicability
   * Configure policy applicability for a role.
   */
  @Post('companies/:companyId/policy-applicability')
  async configurePolicyApplicability(
    @Param('companyId', ParseIntPipe) companyId: number,
    @Body() dto: ConfigurePolicyApplicabilityDto,
  ) {
    const applicability = await this.policyService.configurePolicyApplicability(
      companyId,
      dto.policyId,
      dto.employeeRole,
    );
    return { applicability };
  }

  /**
   * GET /api/policies/:policyId/acknowledgements
   * Get all acknowledgements for a policy (audit view).
   */
  @Get('policies/:policyId/acknowledgements')
  async getPolicyAcknowledgements(@Param('policyId', ParseIntPipe) policyId: number) {
    // This will be handled by AcknowledgementController
    // Including here for API completeness
    return { message: 'See AcknowledgementController' };
  }
}
