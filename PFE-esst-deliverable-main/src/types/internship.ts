

export type InternshipType = 'PFE' | 'NORMAL';

export type StudentLevel = 'L1' | 'L2' | 'L3' | 'M1' | 'M2';

export const NORMAL_ONLY_LEVELS: StudentLevel[] = ['L1', 'L2', 'M1'];

export const PFE_ELIGIBLE_LEVELS: StudentLevel[] = ['L3', 'M2'];

export function isEligibleForType(
  level: StudentLevel | null | undefined,
  type: InternshipType,
): boolean {
  if (type === 'NORMAL') return true;
  if (!level) return false;
  return PFE_ELIGIBLE_LEVELS.includes(level);
}

export type InternshipStatus =
  | 'REQUESTED'
  | 'DOCUMENT_SENT'
  | 'IN_PROGRESS'
  | 'NEEDS_REVISION'
  | 'APPROVED'
  | 'FINAL_REPORT_SUBMITTED'
  | 'PENDING_ADMIN_CONFIRMATION'
  | 'COMPLETED'
  | 'CANCELLED';

export const INTERNSHIP_STATUS_LABELS: Record<InternshipStatus, string> = {
  REQUESTED: 'Requested',
  DOCUMENT_SENT: 'Document Sent',
  IN_PROGRESS: 'In Progress',
  NEEDS_REVISION: 'Needs Revision',
  APPROVED: 'Approved',
  FINAL_REPORT_SUBMITTED: 'Final Report Submitted',
  PENDING_ADMIN_CONFIRMATION: 'Pending Admin Confirmation',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export interface InternshipDeadlines {
  
  midtermDeadline: Date | null;
  
  finalDeadline: Date;
}
