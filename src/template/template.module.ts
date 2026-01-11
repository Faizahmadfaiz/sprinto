import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PolicyTemplate } from '../entities/policy-template.entity';
import { PolicyTemplateVersion } from '../entities/policy-template-version.entity';
import { TemplateUpgradeNotification } from '../entities/template-upgrade-notification.entity';
import { TemplateService } from './template.service';
import { TemplateController } from './template.controller';
import { TemplateRepository } from './template.repository';

/**
 * TemplateModule
 * 
 * Owns:
 * - PolicyTemplate and PolicyTemplateVersion management (Sprinto-managed)
 * - Template upgrade detection and notifications
 * 
 * Does NOT own:
 * - Policy creation from templates (PolicyModule)
 * - Policy version approval (PolicyModule)
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      PolicyTemplate,
      PolicyTemplateVersion,
      TemplateUpgradeNotification,
    ]),
  ],
  controllers: [TemplateController],
  providers: [TemplateService, TemplateRepository],
  exports: [TemplateService], // Exported for use by PolicyModule
})
export class TemplateModule {}
