import { Injectable, Logger } from '@nestjs/common';
import { TemplateRepository } from './template.repository';
import { TemplateUpgradeNotification, TemplateUpgradeNotificationStatus } from '../entities/template-upgrade-notification.entity';
import { PolicyTemplate } from '../entities/policy-template.entity';
import { PolicyTemplateVersion } from '../entities/policy-template-version.entity';

/**
 * TemplateService
 * 
 * Responsibilities:
 * - Manage policy templates (Sprinto-internal)
 * - Detect template upgrades
 * - Surface upgrade notifications to customers
 * 
 * Note: Templates are managed by Sprinto, not customers.
 */
@Injectable()
export class TemplateService {
  private readonly logger = new Logger(TemplateService.name);

  constructor(private readonly templateRepository: TemplateRepository) {}

  /**
   * Create a new policy template (Sprinto-internal).
   */
  async createTemplate(policyType: string): Promise<PolicyTemplate> {
    return this.templateRepository.createTemplate({ policyType });
  }

  /**
   * Create a new template version (Sprinto-internal).
   */
  async createTemplateVersion(
    templateId: number,
    content: string,
  ): Promise<PolicyTemplateVersion> {
    const maxVersion = await this.templateRepository.getMaxTemplateVersionNumber(templateId);
    return this.templateRepository.createTemplateVersion({
      policyTemplateId: templateId,
      versionNumber: maxVersion + 1,
      content,
    });
  }

  /**
   * Detect and create upgrade notifications for policies using outdated templates.
   * 
   * Background job (runs periodically) to check if any company policies
   * are based on older template versions.
   */
  async detectTemplateUpgrades(companyId: number): Promise<number> {
    this.logger.log(`Detecting template upgrades for company ${companyId}`);
    
    try {
      const outdatedPolicies = await this.templateRepository.findPoliciesWithOutdatedTemplates(
        companyId,
      );

      let created = 0;
      for (const policy of outdatedPolicies) {
        // Create or update notification
        const existing = await this.templateRepository.findPendingUpgradeNotification(
          policy.id,
        );

        if (!existing) {
          await this.templateRepository.createUpgradeNotification({
            policyId: policy.id,
            currentTemplateVersionId: policy.currentTemplateVersionId,
            latestTemplateVersionId: policy.latestTemplateVersionId,
            status: TemplateUpgradeNotificationStatus.PENDING,
          });
          created++;
        }
      }

      this.logger.log(`Created ${created} upgrade notifications for company ${companyId}`);
      return created;
    } catch (error) {
      this.logger.error(`Failed to detect template upgrades for company ${companyId}`, error);
      throw error;
    }
  }

  /**
   * Get pending upgrade notifications for a company.
   */
  async getPendingUpgrades(companyId: number): Promise<TemplateUpgradeNotification[]> {
    return this.templateRepository.findPendingUpgradesByCompany(companyId);
  }

  /**
   * Accept a template upgrade.
   * This would create a new PolicyVersion in DRAFT based on latest template.
   * (Actual policy version creation is handled by PolicyService)
   */
  async acceptUpgrade(upgradeId: number): Promise<void> {
    await this.templateRepository.updateUpgradeNotification(upgradeId, {
      status: TemplateUpgradeNotificationStatus.ACCEPTED,
      actedAt: new Date(),
    });
  }

  /**
   * Skip/dismiss a template upgrade.
   */
  async skipUpgrade(upgradeId: number): Promise<void> {
    await this.templateRepository.updateUpgradeNotification(upgradeId, {
      status: TemplateUpgradeNotificationStatus.SKIPPED,
      actedAt: new Date(),
    });
  }

  /**
   * Get latest template version for a template.
   */
  async getLatestTemplateVersion(templateId: number): Promise<PolicyTemplateVersion | null> {
    return this.templateRepository.findLatestTemplateVersion(templateId);
  }
}
