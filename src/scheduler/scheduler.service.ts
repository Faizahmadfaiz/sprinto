import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AcknowledgementService } from '../acknowledgement/acknowledgement.service';
import { EscalationService } from '../escalation/escalation.service';
import { PolicyService } from '../policy/policy.service';

/**
 * SchedulerService
 * 
 * Responsibilities:
 * - Trigger onboarding acknowledgements when employee joins
 * - Trigger periodic acknowledgements (e.g., annually)
 * - Detect overdue acknowledgement requests
 * - Create escalations for SLA breaches
 * 
 * All time-based workflows are handled here to ensure:
 * - Consistency and reliability
 * - Centralized time-based logic
 * - Deterministic behavior
 */
@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    private readonly acknowledgementService: AcknowledgementService,
    private readonly escalationService: EscalationService,
    private readonly policyService: PolicyService,
  ) {}

  /**
   * Trigger onboarding acknowledgements for a new employee.
   * 
   * Called when a new employee is created.
   * Creates acknowledgement requests for all applicable active policy versions.
   * Due date = joined_at + 30 days.
   */
  async triggerOnboardingAcknowledgements(employeeId: number): Promise<void> {
    this.logger.log(`Triggering onboarding acknowledgements for employee ${employeeId}`);
    
    try {
      const requests = await this.acknowledgementService.createOnboardingRequests(employeeId);
      this.logger.log(`Created ${requests.length} onboarding requests for employee ${employeeId}`);
    } catch (error) {
      this.logger.error(`Failed to create onboarding requests for employee ${employeeId}`, error);
      throw error;
    }
  }

  /**
   * Trigger periodic acknowledgements for a company.
   * 
   * Called periodically (e.g., start of each year for annual cycle).
   * Creates acknowledgement requests for all eligible employees based on:
   * - Policy applicability rules
   * - Employee eligibility (active at period start)
   * - Policy periodic_interval_days configuration
   * 
   * Idempotent: Reuses same cycle_id for retries.
   */
  async triggerPeriodicAcknowledgements(
    companyId: number,
    cycleLabel: string,
    periodStart: Date,
    periodEnd: Date,
  ): Promise<void> {
    this.logger.log(`Triggering periodic acknowledgements for company ${companyId}: ${cycleLabel}`);
    
    try {
      const count = await this.acknowledgementService.createPeriodicRequests(
        companyId,
        cycleLabel,
        periodStart,
        periodEnd,
      );
      this.logger.log(`Created ${count} periodic requests for company ${companyId}`);
    } catch (error) {
      this.logger.error(`Failed to create periodic requests for company ${companyId}`, error);
      throw error;
    }
  }

  /**
   * Detect and escalate overdue acknowledgement requests.
   * 
   * Runs periodically (e.g., daily) to find requests where:
   * - status = PENDING
   * - due_at < now
   * 
   * Creates escalations idempotently (one per request).
   * 
   * Edge case: If acknowledgement happens just before escalation is created,
   * both records are preserved. The escalation reflects SLA breach at that time.
   */
  @Cron(CronExpression.EVERY_HOUR) // Run every hour
  async detectAndEscalateOverdueRequests(): Promise<void> {
    this.logger.debug('Running overdue detection job');
    
    try {
      const overdueRequests = await this.acknowledgementService.getOverdueRequests();
      
      if (overdueRequests.length === 0) {
        this.logger.debug('No overdue requests found');
        return;
      }

      this.logger.log(`Found ${overdueRequests.length} overdue requests`);

      // Create escalations idempotently
      let escalated = 0;
      for (const request of overdueRequests) {
        try {
          const escalation = await this.escalationService.createEscalation(
            request.id,
            'CTO', // Default escalation target (configurable)
            `SLA breach: acknowledgement overdue since ${request.dueAt.toISOString()}`,
          );
          
          if (escalation) {
            escalated++;
          }
        } catch (error) {
          this.logger.error(`Failed to escalate request ${request.id}`, error);
          // Continue with other requests
        }
      }

      this.logger.log(`Created ${escalated} escalations out of ${overdueRequests.length} overdue requests`);
    } catch (error) {
      this.logger.error('Failed to run overdue detection job', error);
      // Don't throw - allow next scheduled run to proceed
    }
  }

  /**
   * Example: Trigger annual periodic acknowledgements for all companies.
   * 
   * This would typically run on January 1st each year.
   * In a real system, this would iterate over all companies.
   */
  @Cron('0 0 1 1 *') // Run on Jan 1st at midnight
  async triggerAnnualAcknowledgements(): Promise<void> {
    this.logger.log('Triggering annual acknowledgements for all companies');
    
    // In a real system, iterate over all companies
    // For demo, this is a placeholder
    const currentYear = new Date().getFullYear();
    const periodStart = new Date(currentYear, 0, 1); // Jan 1
    const periodEnd = new Date(currentYear, 11, 31); // Dec 31
    
    // Example: await this.triggerPeriodicAcknowledgements(companyId, `${currentYear}-annual`, periodStart, periodEnd);
  }
}
