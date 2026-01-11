import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany } from 'typeorm';
import { Employee } from './employee.entity';
import { Policy } from './policy.entity';
import { AcknowledgementCycle } from './acknowledgement-cycle.entity';
import { PolicyApplicability } from './policy-applicability.entity';

/**
 * Company aggregate root.
 * Represents a customer organization that owns policies and employees.
 */
@Entity('companies')
export class Company {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar' })
  name: string;

  @CreateDateColumn({ type: 'datetime', name: 'created_at' })
  createdAt: Date;

  // Relationships
  @OneToMany(() => Employee, (employee) => employee.company)
  employees: Employee[];

  @OneToMany(() => Policy, (policy) => policy.company)
  policies: Policy[];

  @OneToMany(() => AcknowledgementCycle, (cycle) => cycle.company)
  acknowledgementCycles: AcknowledgementCycle[];

  @OneToMany(() => PolicyApplicability, (applicability) => applicability.company)
  policyApplicabilities: PolicyApplicability[];
}
