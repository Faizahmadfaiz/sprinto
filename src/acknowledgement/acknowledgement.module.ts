import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AcknowledgementCycle } from '../entities/acknowledgement-cycle.entity';
import { AcknowledgementRequest } from '../entities/acknowledgement-request.entity';
import { Acknowledgement } from '../entities/acknowledgement.entity';
import { Employee } from '../entities/employee.entity';
import { AcknowledgementService } from './acknowledgement.service';
import { AcknowledgementController } from './acknowledgement.controller';
import { AcknowledgementRepository } from './acknowledgement.repository';
import { PolicyModule } from '../policy/policy.module';

/**
 * AcknowledgementModule
 * 
 * Owns:
 * - AcknowledgementRequest lifecycle (create, track)
 * - Acknowledgement recording (employee actions)
 * - AcknowledgementCycle management
 * 
 * Depends on:
 * - PolicyModule (to query active policy versions and applicability)
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      AcknowledgementCycle,
      AcknowledgementRequest,
      Acknowledgement,
      Employee,
    ]),
    PolicyModule,
  ],
  controllers: [AcknowledgementController],
  providers: [AcknowledgementService, AcknowledgementRepository],
  exports: [AcknowledgementService, AcknowledgementRepository], // Exported for SchedulerModule
})
export class AcknowledgementModule {}
