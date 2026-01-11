import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PolicyTemplate } from '../entities/policy-template.entity';
import { PolicyTemplateVersion } from '../entities/policy-template-version.entity';
import { TemplateUpgradeNotification, TemplateUpgradeNotificationStatus } from '../entities/template-upgrade-notification.entity';

/**
 * TemplateRepository
 * 
 * Data access layer for template-related entities.
 */
@Injectable()
export class TemplateRepository {
  constructor(
    @InjectRepository(PolicyTemplate)
    private readonly templateRepo: Repository<PolicyTemplate>,
    @InjectRepository(PolicyTemplateVersion)
    private readonly templateVersionRepo: Repository<PolicyTemplateVersion>,
    @InjectRepository(TemplateUpgradeNotification)
    private readonly upgradeNotificationRepo: Repository<TemplateUpgradeNotification>,
  ) {}

  async createTemplate(data: Partial<PolicyTemplate>): Promise<PolicyTemplate> {
    const template = this.templateRepo.create(data);
    return this.templateRepo.save(template);
  }

  async createTemplateVersion(
    data: Partial<PolicyTemplateVersion>,
  ): Promise<PolicyTemplateVersion> {
    const version = this.templateVersionRepo.create(data);
    return this.templateVersionRepo.save(version);
  }

  async getMaxTemplateVersionNumber(templateId: number): Promise<number> {
    const result = await this.templateVersionRepo
      .createQueryBuilder('ptv')
      .select('MAX(ptv.version_number)', 'max')
      .where('ptv.policy_template_id = :templateId', { templateId })
      .getRawOne();
    return result?.max || 0;
  }

  async findLatestTemplateVersion(
    templateId: number,
  ): Promise<PolicyTemplateVersion | null> {
    return this.templateVersionRepo.findOne({
      where: { policyTemplateId: templateId },
      order: { versionNumber: 'DESC' },
    });
  }

  /**
   * Find policies using outdated template versions.
   * Returns policies where active version's source_template_version_id
   * is less than the latest template version.
   */
  async findPoliciesWithOutdatedTemplates(
    companyId: number,
  ): Promise<
    Array<{
      id: number;
      currentTemplateVersionId: number;
      latestTemplateVersionId: number;
    }>
  > {
    const results = await this.templateVersionRepo.query(`
      SELECT
        p.id,
        pv.source_template_version_id as "currentTemplateVersionId",
        latest_ptv.id as "latestTemplateVersionId"
      FROM policies p
      INNER JOIN policy_versions pv ON pv.policy_id = p.id
      INNER JOIN policy_template_versions ptv ON ptv.id = pv.source_template_version_id
      INNER JOIN (
        SELECT policy_template_id, MAX(version_number) as max_version
        FROM policy_template_versions
        GROUP BY policy_template_id
      ) max_ptv ON max_ptv.policy_template_id = ptv.policy_template_id
      INNER JOIN policy_template_versions latest_ptv 
        ON latest_ptv.policy_template_id = ptv.policy_template_id 
        AND latest_ptv.version_number = max_ptv.max_version
      WHERE p.company_id = $1
        AND p.archived_at IS NULL
        AND pv.status = 'ACTIVE'
        AND ptv.version_number < latest_ptv.version_number
    `, [companyId]);

    return results;
  }

  async createUpgradeNotification(
    data: Partial<TemplateUpgradeNotification>,
  ): Promise<TemplateUpgradeNotification> {
    const notification = this.upgradeNotificationRepo.create(data);
    return this.upgradeNotificationRepo.save(notification);
  }

  async findPendingUpgradeNotification(
    policyId: number,
  ): Promise<TemplateUpgradeNotification | null> {
    return this.upgradeNotificationRepo.findOne({
      where: {
        policyId,
        status: TemplateUpgradeNotificationStatus.PENDING,
      },
    });
  }

  async findPendingUpgradesByCompany(
    companyId: number,
  ): Promise<TemplateUpgradeNotification[]> {
    return this.upgradeNotificationRepo
      .createQueryBuilder('tun')
      .innerJoinAndSelect('tun.policy', 'p')
      .innerJoinAndSelect('tun.currentTemplateVersion', 'ctv')
      .innerJoinAndSelect('tun.latestTemplateVersion', 'ltv')
      .where('p.company_id = :companyId', { companyId })
      .andWhere('tun.status = :status', {
        status: TemplateUpgradeNotificationStatus.PENDING,
      })
      .orderBy('tun.created_at', 'DESC')
      .getMany();
  }

  async updateUpgradeNotification(
    id: number,
    data: Partial<TemplateUpgradeNotification>,
  ): Promise<void> {
    await this.upgradeNotificationRepo.update(id, data);
  }
}
