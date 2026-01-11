import { Controller, Post, Get, Param, Body, ParseIntPipe } from '@nestjs/common';
import { CompanyService } from './company.service';

export class CreateCompanyDto {
  name: string;
}

export class CreateEmployeeDto {
  name: string;
  role: string;
  joinedAt: string; // ISO date string
}

/**
 * CompanyController
 * 
 * Handles company and employee management.
 */
@Controller('api')
export class CompanyController {
  constructor(private readonly companyService: CompanyService) {}

  /**
   * POST /api/companies
   * Create a new company.
   */
  @Post('companies')
  async createCompany(@Body() dto: CreateCompanyDto) {
    const company = await this.companyService.createCompany(dto.name);
    return { company };
  }

  /**
   * GET /api/companies
   * List all companies.
   */
  @Get('companies')
  async listCompanies() {
    const companies = await this.companyService.listCompanies();
    return { companies };
  }

  /**
   * GET /api/companies/:companyId
   * Get a specific company.
   */
  @Get('companies/:companyId')
  async getCompany(@Param('companyId', ParseIntPipe) companyId: number) {
    const company = await this.companyService.findCompanyById(companyId);
    return { company };
  }

  /**
   * POST /api/companies/:companyId/employees
   * Create a new employee.
   */
  @Post('companies/:companyId/employees')
  async createEmployee(
    @Param('companyId', ParseIntPipe) companyId: number,
    @Body() dto: CreateEmployeeDto,
  ) {
    const joinedAt = new Date(dto.joinedAt);
    const employee = await this.companyService.createEmployee(
      companyId,
      dto.name,
      dto.role,
      joinedAt,
    );
    return { employee };
  }

  /**
   * GET /api/companies/:companyId/employees
   * List employees for a company.
   */
  @Get('companies/:companyId/employees')
  async listEmployees(@Param('companyId', ParseIntPipe) companyId: number) {
    const employees = await this.companyService.listEmployeesByCompany(companyId);
    return { employees };
  }

  /**
   * GET /api/employees/:employeeId
   * Get a specific employee.
   */
  @Get('employees/:employeeId')
  async getEmployee(@Param('employeeId', ParseIntPipe) employeeId: number) {
    const employee = await this.companyService.findEmployeeById(employeeId);
    return { employee };
  }

  /**
   * POST /api/employees/:employeeId/deactivate
   * Deactivate an employee (when they leave).
   */
  @Post('employees/:employeeId/deactivate')
  async deactivateEmployee(@Param('employeeId', ParseIntPipe) employeeId: number) {
    await this.companyService.deactivateEmployee(employeeId);
    return { message: 'Employee deactivated successfully' };
  }
}
