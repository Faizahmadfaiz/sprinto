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
import { PolicyVersion } from './policy-version.entity';
import { PolicyApplicability } from './policy-applicability.entity';
import { TemplateUpgradeNotification } from './template-upgrade-notification.entity';

/**
 * Policy aggregate root.
 * Represents a long-lived, logical policy required for compliance.
 * Acts as a stable identity - does not contain mutable or time-sensitive state.
 * Policies evolve by creating new PolicyVersions, never by mutating the Policy itself.
 */
@Entity('policies')
export class Policy {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'bigint', name: 'company_id' })
  companyId: number;

  @ManyToOne(() => Company, (company) => company.policies)
  @JoinColumn({ name: 'company_id' })
  company: Company;

  @Column({ type: 'varchar', name: 'policy_type' })
  policyType: string;

  @CreateDateColumn({ type: 'datetime', name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'datetime', name: 'archived_at', nullable: true })
  archivedAt: Date | null;

  // Relationships
  @OneToMany(() => PolicyVersion, (version) => version.policy)
  versions: PolicyVersion[];

  @OneToMany(
    () => PolicyApplicability,
    (applicability) => applicability.policy,
  )
  applicabilities: PolicyApplicability[];

  @OneToMany(
    () => TemplateUpgradeNotification,
    (notification) => notification.policy,
  )
  templateUpgradeNotifications: TemplateUpgradeNotification[];

  /**
   * Check if policy is archived.
   * Archived policies are excluded from applicability lookups.
   */
  isArchived(): boolean {
    return this.archivedAt !== null;
  }
}
