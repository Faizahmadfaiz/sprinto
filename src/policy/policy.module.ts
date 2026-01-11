import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Policy } from '../entities/policy.entity';
import { PolicyVersion } from '../entities/policy-version.entity';
import { PolicyApplicability } from '../entities/policy-applicability.entity';
import { PolicyService } from './policy.service';
import { PolicyController } from './policy.controller';
import { PolicyRepository } from './policy.repository';

/**
 * PolicyModule
 * 
 * Owns:
 * - Policy lifecycle (create, update, archive)
 * - PolicyVersion lifecycle (create, approve, activate)
 * - Policy applicability configuration
 * 
 * Does NOT own:
 * - Acknowledgement workflows (AcknowledgementModule)
 * - Template management (TemplateModule)
 * - Escalations (EscalationModule)
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Policy, PolicyVersion, PolicyApplicability]),
  ],
  controllers: [PolicyController],
  providers: [PolicyService, PolicyRepository],
  exports: [PolicyService, PolicyRepository], // Exported for use by AcknowledgementModule
})
export class PolicyModule {}
