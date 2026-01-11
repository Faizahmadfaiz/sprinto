import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { PolicyTemplateVersion } from './policy-template-version.entity';

/**
 * PolicyTemplate aggregate root.
 * Represents a Sprinto-managed policy template (e.g., "Infosec Policy Template").
 * Templates are versioned and not directly editable by customers.
 */
@Entity('policy_templates')
export class PolicyTemplate {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', name: 'policy_type' })
  policyType: string;

  @CreateDateColumn({ type: 'datetime', name: 'created_at' })
  createdAt: Date;

  // Relationships
  @OneToMany(
    () => PolicyTemplateVersion,
    (templateVersion) => templateVersion.template,
  )
  versions: PolicyTemplateVersion[];
}
