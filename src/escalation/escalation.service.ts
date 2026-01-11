import { Injectable, Logger } from '@nestjs/common';
import { EscalationRepository } from './escalation.repository';
import { Escalation } from '../entities/escalation.entity';

/**
 * EscalationService
 * 
 * Responsibilities:
 * - Create escalations idempotently (one per acknowledgement request)
 * - Query escalations for audit
 * 
 * Enforces invariants:
 * - Only one escalation per acknowledgement_request (idempotency)
 * - Escalations are never deleted or modified (immutable)
 */
@Injectable()
export class EscalationService {
  private readonly logger = new Logger(EscalationService.name);

  constructor(private readonly escalationRepository: EscalationRepository) {}

  /**
   * Create an escalation for an overdue acknowledgement request.
   * 
   * Idempotency: Only one escalation per request (enforced by unique constraint).
   * If escalation already exists, return existing one.
   * 
   * Edge case: If acknowledgement happens just before escalation is created,
   * both records are preserved (historical truth). The escalation reflects
   * that the SLA was breached at that point in time.
   */
  async createEscalation(
    acknowledgementRequestId: number,
    escalatedTo: string,
    reason?: string,
  ): Promise<Escalation | null> {
    // Check if escalation already exists (idempotency)
    const existing = await this.escalationRepository.findEscalationByRequestId(
      acknowledgementRequestId,
    );

    if (existing) {
      this.logger.debug(
        `Escalation already exists for request ${acknowledgementRequestId}`,
      );
      return existing;
    }

    // Create new escalation
    try {
      const escalation = await this.escalationRepository.createEscalation({
        acknowledgementRequestId,
        escalatedTo,
        escalatedAt: new Date(),
        reason: reason || 'SLA breach: acknowledgement overdue',
      });

      this.logger.log(`Escalation created for request ${acknowledgementRequestId}`);
      return escalation;
    } catch (error) {
      // Unique constraint violation (concurrent escalation creation)
      // Fetch and return existing escalation
      this.logger.debug(
        `Concurrent escalation creation detected for request ${acknowledgementRequestId}`,
      );
      return this.escalationRepository.findEscalationByRequestId(
        acknowledgementRequestId,
      );
    }
  }

  /**
   * Get all escalations for a company (for audit).
   */
  async getEscalationsByCompany(companyId: number): Promise<Escalation[]> {
    return this.escalationRepository.findEscalationsByCompany(companyId);
  }
}
