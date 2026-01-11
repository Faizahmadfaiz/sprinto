import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Company } from '../entities/company.entity';
import { Employee } from '../entities/employee.entity';

/**
 * CompanyService
 * 
 * Manages companies and employees.
 */
@Injectable()
export class CompanyService {
  constructor(
    @InjectRepository(Company)
    private readonly companyRepo: Repository<Company>,
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
  ) {}

  async createCompany(name: string): Promise<Company> {
    const company = this.companyRepo.create({ name });
    return this.companyRepo.save(company);
  }

  async findCompanyById(id: number): Promise<Company | null> {
    return this.companyRepo.findOne({ where: { id } });
  }

  async listCompanies(): Promise<Company[]> {
    return this.companyRepo.find({ order: { createdAt: 'DESC' } });
  }

  async createEmployee(
    companyId: number,
    name: string,
    role: string,
    joinedAt: Date,
  ): Promise<Employee> {
    const employee = this.employeeRepo.create({
      companyId,
      name,
      role,
      joinedAt,
      active: true,
    });
    return this.employeeRepo.save(employee);
  }

  async findEmployeeById(id: number): Promise<Employee | null> {
    return this.employeeRepo.findOne({ where: { id } });
  }

  async listEmployeesByCompany(companyId: number): Promise<Employee[]> {
    return this.employeeRepo.find({
      where: { companyId },
      order: { joinedAt: 'DESC' },
    });
  }

  async deactivateEmployee(id: number): Promise<void> {
    await this.employeeRepo.update(id, { active: false });
  }
}
