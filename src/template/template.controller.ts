import { Controller, Get, Post, Param, ParseIntPipe } from '@nestjs/common';
import { TemplateService } from './template.service';

/**
 * TemplateController
 * 
 * Handles:
 * - GET /companies/:id/template-upgrades - List pending upgrades
 * - POST /template-upgrades/:upgradeId/accept - Accept upgrade
 * - POST /template-upgrades/:upgradeId/skip - Skip upgrade
 */
@Controller('api')
export class TemplateController {
  constructor(private readonly templateService: TemplateService) {}

  /**
   * GET /api/companies/:companyId/template-upgrades
   * List pending template upgrade notifications for a company.
   */
  @Get('companies/:companyId/template-upgrades')
  async getPendingUpgrades(@Param('companyId', ParseIntPipe) companyId: number) {
    const upgrades = await this.templateService.getPendingUpgrades(companyId);
    return { upgrades };
  }

  /**
   * POST /api/template-upgrades/:upgradeId/accept
   * Accept a template upgrade prompt.
   * Creates a new PolicyVersion in DRAFT based on latest template.
   */
  @Post('template-upgrades/:upgradeId/accept')
  async acceptUpgrade(@Param('upgradeId', ParseIntPipe) upgradeId: number) {
    await this.templateService.acceptUpgrade(upgradeId);
    return {
      message: 'Template upgrade accepted. New policy version created in DRAFT.',
    };
  }

  /**
   * POST /api/template-upgrades/:upgradeId/skip
   * Skip/dismiss a template upgrade prompt.
   * Active policy continues unchanged.
   */
  @Post('template-upgrades/:upgradeId/skip')
  async skipUpgrade(@Param('upgradeId', ParseIntPipe) upgradeId: number) {
    await this.templateService.skipUpgrade(upgradeId);
    return {
      message: 'Template upgrade skipped.',
    };
  }
}
