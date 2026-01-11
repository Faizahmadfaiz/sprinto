import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  OneToOne,
} from 'typeorm';
import { AcknowledgementRequest } from './acknowledgement-request.entity';
import { Employee } from './employee.entity';
import { PolicyVersion } from './policy-version.entity';

/**
 * Acknowledgement entity.
 * Represents the ACTION taken by an employee to acknowledge a PolicyVersion.
 * 
 * This is an immutable, timestamped event that serves as durable audit evidence.
 * 
 * Critical invariants (enforced at application layer):
 * - acknowledgement.employee_id must match request.employee_id
 * - acknowledgement.policy_version_id must match request.policy_version_id
 * 
 * These invariants ensure audit correctness: an employee can only acknowledge
 * the exact policy version they were requested to acknowledge.
 */
@Entity('acknowledgements')
export class Acknowledgement {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'bigint', name: 'acknowledgement_request_id', unique: true })
  acknowledgementRequestId: number;

  @OneToOne(
    () => AcknowledgementRequest,
    (request) => request.acknowledgement,
  )
  @JoinColumn({ name: 'acknowledgement_request_id' })
  acknowledgementRequest: AcknowledgementRequest;

  @Column({ type: 'bigint', name: 'employee_id' })
  employeeId: number;

  @ManyToOne(() => Employee)
  @JoinColumn({ name: 'employee_id' })
  employee: Employee;

  @Column({ type: 'bigint', name: 'policy_version_id' })
  policyVersionId: number;

  @ManyToOne(() => PolicyVersion, (version) => version.acknowledgements)
  @JoinColumn({ name: 'policy_version_id' })
  policyVersion: PolicyVersion;

  @Column({ type: 'datetime', name: 'acknowledged_at' })
  acknowledgedAt: Date;

  /**
   * Validate that this acknowledgement matches its request.
   * Called before persisting to ensure invariant.
   */
  validateInvariants(request: AcknowledgementRequest): void {
    if (this.employeeId !== request.employeeId) {
      throw new Error(
        `Acknowledgement employee_id (${this.employeeId}) must match request employee_id (${request.employeeId})`,
      );
    }
    if (this.policyVersionId !== request.policyVersionId) {
      throw new Error(
        `Acknowledgement policy_version_id (${this.policyVersionId}) must match request policy_version_id (${request.policyVersionId})`,
      );
    }
  }
}
