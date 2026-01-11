import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { PolicyTemplate } from './policy-template.entity';
import { PolicyVersion } from './policy-version.entity';
import { TemplateUpgradeNotification } from './template-upgrade-notification.entity';

/**
 * PolicyTemplateVersion entity.
 * Represents an immutable version of a policy template.
 * Templates evolve by creating new versions, never by mutating existing ones.
 */
@Entity('policy_template_versions')
export class PolicyTemplateVersion {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'bigint', name: 'policy_template_id' })
  policyTemplateId: number;

  @ManyToOne(() => PolicyTemplate, (template) => template.versions)
  @JoinColumn({ name: 'policy_template_id' })
  template: PolicyTemplate;

  @Column({ type: 'int', name: 'version_number' })
  versionNumber: number;

  @Column({ type: 'text' })
  content: string;

  @CreateDateColumn({ type: 'datetime', name: 'created_at' })
  createdAt: Date;

  // Relationships
  @OneToMany(() => PolicyVersion, (version) => version.sourceTemplateVersion)
  policyVersions: PolicyVersion[];

  @OneToMany(
    () => TemplateUpgradeNotification,
    (notification) => notification.currentTemplateVersion,
  )
  currentTemplateVersionNotifications: TemplateUpgradeNotification[];

  @OneToMany(
    () => TemplateUpgradeNotification,
    (notification) => notification.latestTemplateVersion,
  )
  latestTemplateVersionNotifications: TemplateUpgradeNotification[];
}
