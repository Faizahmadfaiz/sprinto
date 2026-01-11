import { Module } from '@nestjs/common';
import { SchedulerService } from './scheduler.service';
import { AcknowledgementModule } from '../acknowledgement/acknowledgement.module';
import { EscalationModule } from '../escalation/escalation.module';
import { PolicyModule } from '../policy/policy.module';

/**
 * SchedulerModule
 * 
 * Owns:
 * - Background job scheduling and execution
 * - Onboarding acknowledgement triggers
 * - Periodic acknowledgement triggers
 * - Overdue detection and escalation
 * 
 * Depends on:
 * - AcknowledgementModule (to create requests)
 * - EscalationModule (to create escalations)
 * - PolicyModule (to query active policies)
 * 
 * Note: Uses NestJS scheduling (e.g., @nestjs/schedule) or cron jobs.
 */
@Module({
  imports: [AcknowledgementModule, EscalationModule, PolicyModule],
  providers: [SchedulerService],
  exports: [SchedulerService],
})
export class SchedulerModule {}
