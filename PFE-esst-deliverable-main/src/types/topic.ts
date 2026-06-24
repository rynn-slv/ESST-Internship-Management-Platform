import type { InternshipType } from './internship';

export type TopicOrigin = 'COMPANY_PROPOSED' | 'STUDENT_PROPOSED';

export interface StudentProposedTopicInput {
  title: string;
  description: string;
  requiredSkills?: string;
  internshipType: InternshipType;
  
  companyName: string;
  companySector?: string;
  companyAddress?: string;
  companyCity?: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone?: string;
  
  supportingDocUrl?: string;
}

export interface CompanyTopicTypeAddition {
  internshipType: InternshipType;
}

export type TypeBadgeVariant = 'pfe' | 'normal';

export function getTypeBadgeVariant(type: InternshipType | null | undefined): TypeBadgeVariant {
  return type === 'PFE' ? 'pfe' : 'normal';
}
