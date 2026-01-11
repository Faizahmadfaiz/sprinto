import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  OneToMany,
  OneToOne,
  Index,
  Unique,
} from 'typeorm';
import { Company } from './company.entity';
import { Employee } from './employee.entity';
import { PolicyVersion } from './policy-version.entity';
import { AcknowledgementCycle } from './acknowledgement-cycle.entity';
import { Acknowledgement } from './acknowledgement.entity';
import { Escalation } from './escalation.entity';

/**
 * AcknowledgementRequest trigger types.
 */
export enum AcknowledgementRequestTriggerType {
  ONBOARDING = 'ONBOARDING',
  PERIODIC = 'PERIODIC',
  MANUAL = 'MANUAL',
  POLICY_UPDATE = 'POLICY_UPDATE',
}

/**
 * AcknowledgementRequest status.
 */
export enum AcknowledgementRequestStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
}

/**
 * AcknowledgementRequest entity.
 * Represents an OBLIGATION for an employee to acknowledge a specific PolicyVersion.
 * 
 * Key separation: AcknowledgementRequest (obligation) vs Acknowledgement (action).
 * This separation enables:
 * - Tracking deadlines and SLA compliance independently of user actions
 * - Detecting overdue acknowledgements
 * - Triggering escalations without losing historical context
 * - Preserving audit history even for missed or overdue acknowledgements
 * 
 * Uniqueness constraint: (employee_id, policy_version_id, trigger_type, cycle_id)
 * Prevents duplicate requests on retries and ensures one obligation per cycle.
 */
@Entity('acknowledgement_requests')
@Unique(['employeeId', 'policyVersionId', 'triggerType', 'cycleId']) // Deduplication guard
@Index(['companyId', 'status', 'dueAt']) // For escalation job queries
export class AcknowledgementRequest {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'bigint', name: 'company_id' })
  companyId: number;

  @ManyToOne(() => Company)
  @JoinColumn({ name: 'company_id' })
  company: Company;

  @Column({ type: 'bigint', name: 'employee_id' })
  employeeId: number;

  @ManyToOne(() => Employee, (employee) => employee.acknowledgementRequests)
  @JoinColumn({ name: 'employee_id' })
  employee: Employee;

  @Column({ type: 'bigint', name: 'policy_version_id' })
  policyVersionId: number;

  @ManyToOne(() => PolicyVersion, (version) => version.acknowledgementRequests)
  @JoinColumn({ name: 'policy_version_id' })
  policyVersion: PolicyVersion;

  @Column({ type: 'bigint', name: 'cycle_id', nullable: true })
  cycleId: number | null;

  @ManyToOne(() => AcknowledgementCycle, (cycle) => cycle.acknowledgementRequests, {
    nullable: true,
  })
  @JoinColumn({ name: 'cycle_id' })
  cycle: AcknowledgementCycle | null;

  @Column({
    type: 'varchar',
    name: 'trigger_type',
    enum: AcknowledgementRequestTriggerType,
  })
  triggerType: AcknowledgementRequestTriggerType;

  @Column({ type: 'datetime', name: 'requested_at' })
  requestedAt: Date;

  @Column({ type: 'datetime', name: 'due_at' })
  dueAt: Date;

  @Column({ type: 'datetime', name: 'completed_at', nullable: true })
  completedAt: Date | null; // Set when acknowledgement is recorded (for SLA tracking)

  @Column({
    type: 'varchar',
    enum: AcknowledgementRequestStatus,
    default: AcknowledgementRequestStatus.PENDING,
  })
  status: AcknowledgementRequestStatus;

  // Relationships
  @OneToOne(() => Acknowledgement, (ack) => ack.acknowledgementRequest)
  acknowledgement: Acknowledgement | null;

  @OneToMany(() => Escalation, (escalation) => escalation.acknowledgementRequest)
  escalations: Escalation[];

  /**
   * Check if request is overdue.
   * Overdue = PENDING status AND dueAt < now.
   */
  isOverdue(now: Date = new Date()): boolean {
    return (
      this.status === AcknowledgementRequestStatus.PENDING &&
      this.dueAt < now
    );
  }
}
