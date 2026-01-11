import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Escalation } from '../entities/escalation.entity';

/**
 * EscalationRepository
 * 
 * Data access layer for escalations.
 */
@Injectable()
export class EscalationRepository {
  constructor(
    @InjectRepository(Escalation)
    private readonly escalationRepo: Repository<Escalation>,
  ) {}

  async createEscalation(data: Partial<Escalation>): Promise<Escalation> {
    const escalation = this.escalationRepo.create(data);
    return this.escalationRepo.save(escalation);
  }

  async findEscalationByRequestId(
    acknowledgementRequestId: number,
  ): Promise<Escalation | null> {
    return this.escalationRepo.findOne({
      where: { acknowledgementRequestId },
    });
  }

  async findEscalationsByCompany(companyId: number): Promise<Escalation[]> {
    return this.escalationRepo
      .createQueryBuilder('esc')
      .innerJoinAndSelect('esc.acknowledgementRequest', 'req')
      .innerJoinAndSelect('req.employee', 'emp')
      .innerJoinAndSelect('req.policyVersion', 'pv')
      .where('req.company_id = :companyId', { companyId })
      .orderBy('esc.escalated_at', 'DESC')
      .getMany();
  }
}
