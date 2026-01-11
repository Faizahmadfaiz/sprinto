import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { EscalationService } from './escalation.service';

/**
 * EscalationController
 * 
 * Handles:
 * - GET /companies/:id/escalations - List escalations for audit
 */
@Controller('api')
export class EscalationController {
  constructor(private readonly escalationService: EscalationService) {}

  /**
   * GET /api/companies/:companyId/escalations
   * List all escalations for a company (for compliance monitoring and audits).
   */
  @Get('companies/:companyId/escalations')
  async getCompanyEscalations(@Param('companyId', ParseIntPipe) companyId: number) {
    const escalations = await this.escalationService.getEscalationsByCompany(companyId);
    return { escalations };
  }
}
