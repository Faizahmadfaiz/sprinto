export class CreatePolicyDto {
  policyType: string;
  content: string;
  config?: Record<string, any>;
  sourceTemplateVersionId?: number;
  periodicIntervalDays?: number;
}

export class CreatePolicyVersionDto {
  content: string;
  config?: Record<string, any>;
  sourceTemplateVersionId?: number;
  periodicIntervalDays?: number;
}

export class ApprovePolicyVersionDto {
  approverId: number;
  activeFrom?: string; // ISO date string
}

export class ConfigurePolicyApplicabilityDto {
  policyId: number;
  employeeRole: string;
}
