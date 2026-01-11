import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Company } from '../entities/company.entity';
import { Employee } from '../entities/employee.entity';
import { CompanyService } from './company.service';
import { CompanyController } from './company.controller';

/**
 * CompanyModule
 * 
 * Owns:
 * - Company management
 * - Employee management
 */
@Module({
  imports: [TypeOrmModule.forFeature([Company, Employee])],
  controllers: [CompanyController],
  providers: [CompanyService],
  exports: [CompanyService],
})
export class CompanyModule {}
