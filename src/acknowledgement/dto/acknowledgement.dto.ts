export class CreateManualRequestsDto {
  companyId: number;
  employeeIds: number[];
  policyVersionIds: number[];
  dueAt: string; // ISO date string
  cycleLabel?: string;
}

export class SubmitAcknowledgementDto {
  // No body needed - employeeId comes from path
}

export class TriggerPeriodicAcknowledgementsDto {
  companyId: number;
  cycleLabel: string;
  periodStart: string; // ISO date string
  periodEnd: string; // ISO date string
}
