import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Escalation } from '../entities/escalation.entity';
import { EscalationService } from './escalation.service';
import { EscalationController } from './escalation.controller';
import { EscalationRepository } from './escalation.repository';
import { AcknowledgementModule } from '../acknowledgement/acknowledgement.module';

/**
 * EscalationModule
 * 
 * Owns:
 * - Escalation creation (SLA breach records)
 * - Escalation queries for audit
 * 
 * Depends on:
 * - AcknowledgementModule (to query overdue requests)
 * 
 * Note: Escalations are immutable - never updated or deleted.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Escalation]),
    AcknowledgementModule,
  ],
  controllers: [EscalationController],
  providers: [EscalationService, EscalationRepository],
  exports: [EscalationService], // Exported for SchedulerModule
})
export class EscalationModule {}
