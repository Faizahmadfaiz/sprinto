import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Unique,
} from 'typeorm';
import { AcknowledgementRequest } from './acknowledgement-request.entity';

/**
 * Escalation entity.
 * Represents an immutable record of an SLA breach (overdue acknowledgement).
 * 
 * Key design principles:
 * - Immutable: Once created, never modified or deleted
 * - Idempotent: Only one escalation per acknowledgement_request (unique constraint)
 * - Historical truth: Even if acknowledgement happens later, escalation remains
 * 
 * This allows auditors to distinguish between:
 * - Obligations that were created
 * - Acknowledgements that were completed
 * - Cases where escalation was required due to delays
 */
@Entity('escalations')
@Unique(['acknowledgementRequestId']) // One escalation per request (idempotency)
export class Escalation {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'bigint', name: 'acknowledgement_request_id', unique: true })
  acknowledgementRequestId: number;

  @ManyToOne(
    () => AcknowledgementRequest,
    (request) => request.escalations,
  )
  @JoinColumn({ name: 'acknowledgement_request_id' })
  acknowledgementRequest: AcknowledgementRequest;

  @Column({ type: 'varchar', name: 'escalated_to' })
  escalatedTo: string; // e.g., "CTO", "Compliance Officer"

  @Column({ type: 'datetime', name: 'escalated_at' })
  escalatedAt: Date;

  @Column({ type: 'varchar', nullable: true })
  reason: string | null; // e.g., "SLA breach: acknowledgement overdue"
}
