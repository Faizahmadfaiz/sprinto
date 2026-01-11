/**
 * Central export point for all TypeORM entities.
 * Only export entity classes, not enums (for TypeORM entities array).
 */

import { Company } from './company.entity';
import { Employee } from './employee.entity';
import { PolicyTemplate } from './policy-template.entity';
import { PolicyTemplateVersion } from './policy-template-version.entity';
import { Policy } from './policy.entity';
import { PolicyVersion } from './policy-version.entity';
import { PolicyApplicability } from './policy-applicability.entity';
import { AcknowledgementCycle } from './acknowledgement-cycle.entity';
import { AcknowledgementRequest } from './acknowledgement-request.entity';
import { Acknowledgement } from './acknowledgement.entity';
import { Escalation } from './escalation.entity';
import { TemplateUpgradeNotification } from './template-upgrade-notification.entity';

// Export entities array for TypeORM (classes only, no enums)
export const entities = [
  Company,
  Employee,
  PolicyTemplate,
  PolicyTemplateVersion,
  Policy,
  PolicyVersion,
  PolicyApplicability,
  AcknowledgementCycle,
  AcknowledgementRequest,
  Acknowledgement,
  Escalation,
  TemplateUpgradeNotification,
];

// Also export individually for convenient imports
export { Company } from './company.entity';
export { Employee } from './employee.entity';
export { PolicyTemplate } from './policy-template.entity';
export { PolicyTemplateVersion } from './policy-template-version.entity';
export { Policy } from './policy.entity';
export {
  PolicyVersion,
  PolicyVersionStatus,
} from './policy-version.entity';
export { PolicyApplicability } from './policy-applicability.entity';
export {
  AcknowledgementCycle,
  AcknowledgementCycleTriggerType,
} from './acknowledgement-cycle.entity';
export {
  AcknowledgementRequest,
  AcknowledgementRequestTriggerType,
  AcknowledgementRequestStatus,
} from './acknowledgement-request.entity';
export { Acknowledgement } from './acknowledgement.entity';
export { Escalation } from './escalation.entity';
export {
  TemplateUpgradeNotification,
  TemplateUpgradeNotificationStatus,
} from './template-upgrade-notification.entity';
