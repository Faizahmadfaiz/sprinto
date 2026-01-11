import { Controller, Post, Get, Param, Body, ParseIntPipe } from '@nestjs/common';
import { AcknowledgementService } from './acknowledgement.service';
import {
  CreateManualRequestsDto,
  TriggerPeriodicAcknowledgementsDto,
} from './dto/acknowledgement.dto';

/**
 * AcknowledgementController
 * 
 * Handles:
 * - POST /acknowledgement-requests - Create manual requests
 * - GET /employees/:id/acknowledgement-requests - List employee requests
 * - POST /employees/:employeeId/acknowledgement-requests/:requestId/acknowledge - Submit acknowledgement
 * - GET /policies/:id/acknowledgements - Get acknowledgements for policy (audit)
 */
@Controller('api')
export class AcknowledgementController {
  constructor(private readonly acknowledgementService: AcknowledgementService) {}

  /**
   * POST /api/acknowledgement-requests
   * Create manual acknowledgement requests for selected employees and policies.
   */
  @Post('acknowledgement-requests')
  async createManualRequests(@Body() dto: CreateManualRequestsDto) {
    const dueAt = new Date(dto.dueAt);
    const count = await this.acknowledgementService.createManualRequests(
      dto.companyId,
      dto.employeeIds,
      dto.policyVersionIds,
      dueAt,
      dto.cycleLabel,
    );

    return {
      message: 'Manual acknowledgement requests created',
      count,
    };
  }

  /**
   * GET /api/employees/:employeeId/acknowledgement-requests
   * List all acknowledgement requests for an employee.
   */
  @Get('employees/:employeeId/acknowledgement-requests')
  async getEmployeeRequests(@Param('employeeId', ParseIntPipe) employeeId: number) {
    const requests = await this.acknowledgementService.getEmployeeRequests(employeeId);
    return { requests };
  }

  /**
   * POST /api/employees/:employeeId/acknowledgement-requests/:requestId/acknowledge
   * Submit an acknowledgement for a specific request.
   * 
   * Path parameters enforce that employee can only acknowledge their own requests.
   */
  @Post('employees/:employeeId/acknowledgement-requests/:requestId/acknowledge')
  async submitAcknowledgement(
    @Param('employeeId', ParseIntPipe) employeeId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    const acknowledgement = await this.acknowledgementService.submitAcknowledgement(
      employeeId,
      requestId,
    );

    return {
      message: 'Acknowledgement submitted successfully',
      acknowledgement,
    };
  }

  /**
   * GET /api/policies/:policyId/acknowledgements
   * Get all acknowledgements for a policy across all versions (audit view).
   */
  @Get('policies/:policyId/acknowledgements')
  async getPolicyAcknowledgements(@Param('policyId', ParseIntPipe) policyId: number) {
    const acknowledgements = await this.acknowledgementService.getAcknowledgementsByPolicy(
      policyId,
    );
    return { acknowledgements };
  }

  /**
   * POST /api/internal/trigger-onboarding/:employeeId
   * Internal endpoint: Trigger onboarding acknowledgements for a new employee.
   * (Would typically be called by employee creation logic)
   */
  @Post('internal/trigger-onboarding/:employeeId')
  async triggerOnboardingAcknowledgements(
    @Param('employeeId', ParseIntPipe) employeeId: number,
  ) {
    const requests = await this.acknowledgementService.createOnboardingRequests(employeeId);
    return {
      message: 'Onboarding acknowledgements triggered',
      count: requests.length,
    };
  }

  /**
   * POST /api/internal/trigger-periodic
   * Internal endpoint: Trigger periodic acknowledgements for a company.
   * (Would typically be called by scheduler)
   */
  @Post('internal/trigger-periodic')
  async triggerPeriodicAcknowledgements(@Body() dto: TriggerPeriodicAcknowledgementsDto) {
    const periodStart = new Date(dto.periodStart);
    const periodEnd = new Date(dto.periodEnd);
    
    const count = await this.acknowledgementService.createPeriodicRequests(
      dto.companyId,
      dto.cycleLabel,
      periodStart,
      periodEnd,
    );

    return {
      message: 'Periodic acknowledgements triggered',
      count,
    };
  }
}
