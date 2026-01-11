import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { Policy } from './policy.entity';
import { PolicyTemplateVersion } from './policy-template-version.entity';

/**
 * TemplateUpgradeNotification status.
 */
export enum TemplateUpgradeNotificationStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  SKIPPED = 'SKIPPED',
}

/**
 * TemplateUpgradeNotification entity.
 * Tracks when a customer's active policy is based on an outdated template version.
 * Enables Sprinto to prompt customers to upgrade to the latest policy wording.
 * 
 * Lifecycle:
 * - PENDING: Upgrade available, customer not yet acted
 * - ACCEPTED: Customer accepted upgrade (new PolicyVersion created in DRAFT)
 * - SKIPPED: Customer dismissed upgrade (active policy continues unchanged)
 */
@Entity('template_upgrade_notifications')
export class TemplateUpgradeNotification {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'bigint', name: 'policy_id' })
  policyId: number;

  @ManyToOne(() => Policy, (policy) => policy.templateUpgradeNotifications)
  @JoinColumn({ name: 'policy_id' })
  policy: Policy;

  @Column({ type: 'bigint', name: 'current_template_version_id' })
  currentTemplateVersionId: number;

  @ManyToOne(
    () => PolicyTemplateVersion,
    (version) => version.currentTemplateVersionNotifications,
  )
  @JoinColumn({ name: 'current_template_version_id' })
  currentTemplateVersion: PolicyTemplateVersion;

  @Column({ type: 'bigint', name: 'latest_template_version_id' })
  latestTemplateVersionId: number;

  @ManyToOne(
    () => PolicyTemplateVersion,
    (version) => version.latestTemplateVersionNotifications,
  )
  @JoinColumn({ name: 'latest_template_version_id' })
  latestTemplateVersion: PolicyTemplateVersion;

  @Column({
    type: 'varchar',
    enum: TemplateUpgradeNotificationStatus,
    default: TemplateUpgradeNotificationStatus.PENDING,
  })
  status: TemplateUpgradeNotificationStatus;

  @CreateDateColumn({ type: 'datetime', name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'datetime', name: 'acted_at', nullable: true })
  actedAt: Date | null; // When customer accepted or skipped
}
