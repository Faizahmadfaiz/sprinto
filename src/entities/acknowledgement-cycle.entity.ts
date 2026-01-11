import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { Company } from './company.entity';
import { AcknowledgementRequest } from './acknowledgement-request.entity';

/**
 * AcknowledgementCycle trigger types.
 */
export enum AcknowledgementCycleTriggerType {
  ONBOARDING = 'ONBOARDING',
  PERIODIC = 'PERIODIC',
  MANUAL = 'MANUAL',
  POLICY_UPDATE = 'POLICY_UPDATE',
}

/**
 * AcknowledgementCycle entity.
 * Groups acknowledgement requests for audit and deduplication purposes.
 * 
 * Purpose:
 * - Periodic runs: Groups all requests for a compliance period (e.g., "2025-annual")
 * - Onboarding: Groups requests for a specific employee's onboarding
 * - Manual: Groups manually triggered batch requests
 * - Policy Update: Groups re-acknowledgement requests after policy change
 * 
 * Key benefit: Enables idempotent retries and clear audit grouping.
 */
@Entity('acknowledgement_cycles')
export class AcknowledgementCycle {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'bigint', name: 'company_id' })
  companyId: number;

  @ManyToOne(() => Company, (company) => company.acknowledgementCycles)
  @JoinColumn({ name: 'company_id' })
  company: Company;

  @Column({ type: 'varchar' })
  label: string; // e.g., "2025-annual", "onboarding-123-2025-01-15"

  @Column({
    type: 'varchar',
    name: 'trigger_type',
    enum: AcknowledgementCycleTriggerType,
  })
  triggerType: AcknowledgementCycleTriggerType;

  @Column({ type: 'datetime', name: 'period_start' })
  periodStart: Date;

  @Column({ type: 'datetime', name: 'period_end' })
  periodEnd: Date;

  @CreateDateColumn({ type: 'datetime', name: 'created_at' })
  createdAt: Date;

  // Relationships
  @OneToMany(() => AcknowledgementRequest, (request) => request.cycle)
  acknowledgementRequests: AcknowledgementRequest[];
}
