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
import { PolicyVersion } from './policy-version.entity';

/**
 * Employee entity.
 * Represents an employee within a company who must acknowledge policies.
 * Each employee belongs to exactly one company and has one role.
 */
@Entity('employees')
export class Employee {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'bigint', name: 'company_id' })
  companyId: number;

  @ManyToOne(() => Company, (company) => company.employees)
  @JoinColumn({ name: 'company_id' })
  company: Company;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'varchar' })
  role: string;

  @Column({ type: 'datetime', name: 'joined_at' })
  joinedAt: Date;

  @Column({ type: 'boolean', default: true })
  active: boolean;

  // Relationships
  @OneToMany(() => AcknowledgementRequest, (request) => request.employee)
  acknowledgementRequests: AcknowledgementRequest[];

  // Approver relationship (employees can approve policies)
  @OneToMany(() => PolicyVersion, (version) => version.approvedByEmployee)
  approvedPolicyVersions: PolicyVersion[];
}
