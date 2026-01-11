import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Unique,
} from 'typeorm';
import { Company } from './company.entity';
import { Policy } from './policy.entity';

/**
 * PolicyApplicability entity.
 * Maps concrete policies to employee roles.
 * Defines which policies must be acknowledged by which roles.
 * 
 * Key design decision: Tied to concrete policy_id (not policy_type) to support:
 * - Custom policies (not from templates)
 * - Multiple policies of same type per company
 * - Policy replacement scenarios
 * 
 * Archived policies are excluded from applicability lookups at query time.
 */
@Entity('policy_applicability')
@Unique(['policyId', 'employeeRole']) // One mapping per (policy, role) pair
export class PolicyApplicability {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'bigint', name: 'company_id' })
  companyId: number;

  @ManyToOne(() => Company, (company) => company.policyApplicabilities)
  @JoinColumn({ name: 'company_id' })
  company: Company;

  @Column({ type: 'bigint', name: 'policy_id' })
  policyId: number;

  @ManyToOne(() => Policy, (policy) => policy.applicabilities)
  @JoinColumn({ name: 'policy_id' })
  policy: Policy;

  @Column({ type: 'varchar', name: 'employee_role' })
  employeeRole: string;

  @CreateDateColumn({ type: 'datetime', name: 'created_at' })
  createdAt: Date;
}
