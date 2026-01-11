import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { Policy } from './policy.entity';
import { PolicyTemplateVersion } from './policy-template-version.entity';
import { Employee } from './employee.entity';
import { AcknowledgementRequest } from './acknowledgement-request.entity';
import { Acknowledgement } from './acknowledgement.entity';

/**
 * PolicyVersion status enum.
 * DRAFT: Created but not yet approved
 * ACTIVE: Approved and currently enforceable (only one per Policy can be ACTIVE)
 * SUPERSEDED: Replaced by a newer ACTIVE version, retained for audit
 */
export enum PolicyVersionStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  SUPERSEDED = 'SUPERSEDED',
}

/**
 * PolicyVersion entity.
 * Represents an immutable snapshot of a policy at a specific point in time.
 * Any change to policy content or configuration creates a NEW PolicyVersion.
 * Only ACTIVE versions can be acknowledged by employees.
 */
@Entity('policy_versions')
@Index(['policyId', 'status'], { where: `status = 'ACTIVE'` }) // Index for finding active version
export class PolicyVersion {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'bigint', name: 'policy_id' })
  policyId: number;

  @ManyToOne(() => Policy, (policy) => policy.versions)
  @JoinColumn({ name: 'policy_id' })
  policy: Policy;

  @Column({ type: 'int', name: 'version_number' })
  versionNumber: number;

  @Column({
    type: 'varchar',
    enum: PolicyVersionStatus,
    default: PolicyVersionStatus.DRAFT,
  })
  status: PolicyVersionStatus;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'simple-json', nullable: true })
  config: Record<string, any> | null; // Customer-specific configuration (e.g., SLA values)

  @Column({
    type: 'bigint',
    name: 'source_template_version_id',
    nullable: true,
  })
  sourceTemplateVersionId: number | null;

  @ManyToOne(
    () => PolicyTemplateVersion,
    (templateVersion) => templateVersion.policyVersions,
    { nullable: true },
  )
  @JoinColumn({ name: 'source_template_version_id' })
  sourceTemplateVersion: PolicyTemplateVersion | null;

  @Column({ type: 'bigint', name: 'approved_by', nullable: true })
  approvedById: number | null;

  @ManyToOne(() => Employee, (employee) => employee.approvedPolicyVersions, {
    nullable: true,
  })
  @JoinColumn({ name: 'approved_by' })
  approvedByEmployee: Employee | null;

  @Column({ type: 'datetime', name: 'approved_at', nullable: true })
  approvedAt: Date | null;

  /**
   * Explicit activation time (can be future-dated).
   * When a version is approved, active_from can be set to now or a future time.
   * Requests generated before active_from target the previous ACTIVE version.
   * Requests generated after active_from target this version.
   */
  @Column({ type: 'datetime', name: 'active_from', nullable: true })
  activeFrom: Date | null;

  /**
   * End of activation period (null for current version).
   * Set when a newer version becomes ACTIVE.
   */
  @Column({ type: 'datetime', name: 'active_to', nullable: true })
  activeTo: Date | null;

  /**
   * Periodic acknowledgement interval in days (nullable).
   * If set, this policy version requires periodic re-acknowledgement.
   * Each version can define its own interval (e.g., 365 days for annual).
   */
  @Column({ type: 'int', name: 'periodic_interval_days', nullable: true })
  periodicIntervalDays: number | null;

  @CreateDateColumn({ type: 'datetime', name: 'created_at' })
  createdAt: Date;

  // Relationships
  @OneToMany(
    () => AcknowledgementRequest,
    (request) => request.policyVersion,
  )
  acknowledgementRequests: AcknowledgementRequest[];

  @OneToMany(() => Acknowledgement, (ack) => ack.policyVersion)
  acknowledgements: Acknowledgement[];

  /**
   * Check if this version is currently active at a given time.
   * A version is active if:
   * - status is ACTIVE
   * - activeFrom <= time (or null, meaning immediate)
   * - activeTo is null or > time
   */
  isActiveAt(time: Date = new Date()): boolean {
    if (this.status !== PolicyVersionStatus.ACTIVE) {
      return false;
    }
    if (this.activeFrom && this.activeFrom > time) {
      return false;
    }
    if (this.activeTo && this.activeTo <= time) {
      return false;
    }
    return true;
  }
}
