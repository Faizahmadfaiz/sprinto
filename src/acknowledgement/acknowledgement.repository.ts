import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan, In } from 'typeorm';
import { AcknowledgementCycle, AcknowledgementCycleTriggerType } from '../entities/acknowledgement-cycle.entity';
import { AcknowledgementRequest, AcknowledgementRequestStatus } from '../entities/acknowledgement-request.entity';
import { Acknowledgement } from '../entities/acknowledgement.entity';

/**
 * AcknowledgementRepository
 * 
 * Data access layer for acknowledgement-related entities.
 */
@Injectable()
export class AcknowledgementRepository {
  constructor(
    @InjectRepository(AcknowledgementCycle)
    private readonly cycleRepo: Repository<AcknowledgementCycle>,
    @InjectRepository(AcknowledgementRequest)
    private readonly requestRepo: Repository<AcknowledgementRequest>,
    @InjectRepository(Acknowledgement)
    private readonly acknowledgementRepo: Repository<Acknowledgement>,
  ) {}

  async findOrCreateCycle(
    companyId: number,
    label: string,
    triggerType: AcknowledgementCycleTriggerType,
    periodStart: Date,
    periodEnd: Date,
  ): Promise<AcknowledgementCycle> {
    const existing = await this.cycleRepo.findOne({
      where: { companyId, label, triggerType },
    });

    if (existing) {
      return existing;
    }

    const cycle = this.cycleRepo.create({
      companyId,
      label,
      triggerType,
      periodStart,
      periodEnd,
    });

    return this.cycleRepo.save(cycle);
  }

  async createAcknowledgementRequest(
    data: Partial<AcknowledgementRequest>,
  ): Promise<AcknowledgementRequest> {
    const request = this.requestRepo.create(data);
    return this.requestRepo.save(request);
  }

  /**
   * Bulk create acknowledgement requests.
   * Uses insert for performance, ignores duplicates (uniqueness constraint).
   */
  async bulkCreateAcknowledgementRequests(
    requests: Partial<AcknowledgementRequest>[],
  ): Promise<void> {
    if (requests.length === 0) {
      return;
    }

    try {
      await this.requestRepo
        .createQueryBuilder()
        .insert()
        .into(AcknowledgementRequest)
        .values(requests)
        .orIgnore() // Ignore duplicates due to uniqueness constraint
        .execute();
    } catch (error) {
      // Fallback: Insert one by one
      for (const req of requests) {
        try {
          await this.requestRepo.save(req);
        } catch (e) {
          // Ignore duplicate errors
        }
      }
    }
  }

  async findAcknowledgementRequestById(id: number): Promise<AcknowledgementRequest | null> {
    return this.requestRepo.findOne({ where: { id } });
  }

  async findAcknowledgementRequestsByEmployee(
    employeeId: number,
  ): Promise<AcknowledgementRequest[]> {
    return this.requestRepo.find({
      where: { employeeId },
      relations: ['policyVersion', 'cycle'],
      order: { requestedAt: 'DESC' },
    });
  }

  async updateAcknowledgementRequest(
    id: number,
    data: Partial<AcknowledgementRequest>,
  ): Promise<void> {
    await this.requestRepo.update(id, data);
  }

  async createAcknowledgement(
    data: Partial<Acknowledgement>,
  ): Promise<Acknowledgement> {
    const acknowledgement = this.acknowledgementRepo.create(data);
    return this.acknowledgementRepo.save(acknowledgement);
  }

  /**
   * Find overdue acknowledgement requests.
   * Overdue = PENDING status AND due_at < now.
   */
  async findOverdueRequests(): Promise<AcknowledgementRequest[]> {
    return this.requestRepo.find({
      where: {
        status: AcknowledgementRequestStatus.PENDING,
        dueAt: LessThan(new Date()),
      },
      relations: ['employee', 'policyVersion'],
    });
  }

  /**
   * Find acknowledgements for a policy version.
   */
  async findAcknowledgementsByPolicyVersion(
    policyVersionId: number,
  ): Promise<Acknowledgement[]> {
    return this.acknowledgementRepo.find({
      where: { policyVersionId },
      relations: ['employee', 'acknowledgementRequest'],
      order: { acknowledgedAt: 'DESC' },
    });
  }

  /**
   * Find acknowledgements by policy (all versions).
   */
  async findAcknowledgementsByPolicy(policyId: number): Promise<Acknowledgement[]> {
    return this.acknowledgementRepo
      .createQueryBuilder('ack')
      .innerJoin('ack.policyVersion', 'pv')
      .innerJoinAndSelect('ack.employee', 'emp')
      .innerJoinAndSelect('ack.acknowledgementRequest', 'req')
      .where('pv.policy_id = :policyId', { policyId })
      .orderBy('ack.acknowledged_at', 'DESC')
      .getMany();
  }
}
