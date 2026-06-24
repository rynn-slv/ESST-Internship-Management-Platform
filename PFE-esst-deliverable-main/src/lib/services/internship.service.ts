import prisma from '@/lib/prisma';
import { internship_status, internship_type } from '@prisma/client';
import { addDays, subDays, differenceInDays } from 'date-fns';
import type { InternshipDeadlines } from '@/types/internship';
import { AuditService } from './audit.service';
import { NotificationService } from './notification.service';
import { TeacherLoadService } from './teacherLoad.service';

export class InternshipService {

  

  static calculateDeadlines(
    startDate: Date,
    endDate: Date,
    type: internship_type,
  ): InternshipDeadlines {
    const durationDays = differenceInDays(endDate, startDate);

    return {
      midtermDeadline:
        type === internship_type.PFE
          ? addDays(startDate, Math.floor(durationDays / 2))
          : null, // NORMAL → never required
      finalDeadline: subDays(endDate, 7),
    };
  }

  

  static async activateInternship(
    internshipId: string,
    startDate: Date,
    endDate: Date,
    technicalSupervisorName: string,
    technicalSupervisorEmail: string,
    actorId: string,

    finalDeadlineOverride?: Date | null,
  ) {
    const internship = await prisma.internship.findUnique({
      where: { id: internshipId },
      include: {
        internshipstudent: { select: { studentId: true } },
        user: { select: { id: true, name: true } },
      } as any,
    });

    if (!internship) throw new Error('Internship not found');

    const internshipType: internship_type = internship.internshipType ?? internship_type.PFE;
    const auto = this.calculateDeadlines(startDate, endDate, internshipType);
    const midtermDeadline = auto.midtermDeadline;
    const finalDeadline = finalDeadlineOverride ?? auto.finalDeadline;

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.internship.update({
        where: { id: internshipId },
        data: {
          status: internship_status.IN_PROGRESS,
          startDate,
          endDate,
          midtermDeadline,
          finalDeadline,
          technicalSupervisorName,
          technicalSupervisorEmail,
          activatedAt: new Date(),
          updatedAt: new Date(),
        },
      });

      await AuditService.log({
        userId: actorId,
        action: 'INTERNSHIP_ACTIVATED',
        targetType: 'Internship',
        targetId: internshipId,
        details: { startDate, endDate, internshipType },
      });

      return result;
    });

    const recipients = [
      ...(internship as any).internshipstudent.map((s: any) => s.studentId),
      internship.teacherId,
    ];

    for (const userId of recipients) {
      await NotificationService.trigger({
        userId,
        type: 'COMPANY_DATES_CONFIRMED',
        title: 'Internship Activated',
        message: `Your internship has officially started. Start: ${startDate.toLocaleDateString()}, End: ${endDate.toLocaleDateString()}.`,
        relatedId: internshipId,
        relatedType: 'Internship',
        link: '/student/internship',
      });
    }

    return updated;
  }

  

  static async sendDocument(internshipId: string, adminId: string) {
    const internship = await prisma.internship.findUnique({
      where: { id: internshipId },
    });

    if (!internship) throw new Error('Internship not found');
    if (internship.status !== internship_status.REQUESTED) {
      throw new Error('Only internships in REQUESTED status can be marked as document sent.');
    }

    const updated = await prisma.internship.update({
      where: { id: internshipId },
      data: {
        status: internship_status.DOCUMENT_SENT,
        updatedAt: new Date(),
      },
    });

    await AuditService.log({
      userId: adminId,
      action: 'INTERNSHIP_DOCUMENT_SENT',
      targetType: 'Internship',
      targetId: internshipId,
    });

    const recipients = [
      ...await prisma.internshipStudent.findMany({
        where: { internshipId },
        select: { studentId: true }
      }).then(students => students.map(s => s.studentId)),
      internship.teacherId,
    ].filter((id): id is string => !!id);

    for (const userId of recipients) {
      await NotificationService.trigger({
        userId,
        type: 'DOCUMENT_UPLOADED', // Reusing appropriate type or mapping to a generic one
        title: 'Convention Sent to Company',
        message: 'The internship convention has been sent to the host company for confirmation.',
        relatedId: internshipId,
        relatedType: 'Internship',
        link: '/student/internship',
      });
    }

    return updated;
  }

  

  static async submitFinalReport(internshipId: string, studentId: string) {
    const internship = await prisma.internship.findUnique({
      where: { id: internshipId },
      include: {
        internshipstudent: { select: { studentId: true } },
        user: { select: { id: true } },
        topic: {
          select: {
            proposedById: true,
            internshipType: true,
            type: true,
          },
        },
      } as any,
    });

    if (!internship) throw new Error('Internship not found');
    if (internship.status !== internship_status.IN_PROGRESS) {
      throw new Error('The internship must be IN_PROGRESS to submit the final report.');
    }

    const isStudent = (internship as any).internshipstudent.some((s: any) => s.studentId === studentId);
    if (!isStudent) throw new Error('You are not a student on this internship.');

    
    
    const needsTeacher = !!(internship as any).teacherId;
    const needsCompany = (internship as any).topic?.type === 'COMPANY_PROPOSED';
    const nextStatus =
      !needsTeacher && !needsCompany
        ? internship_status.PENDING_ADMIN_CONFIRMATION
        : internship_status.FINAL_REPORT_SUBMITTED;

    await prisma.$transaction(async (tx) => {
      await tx.internship.update({
        where: { id: internshipId },
        data: {
          status: nextStatus,
          
          teacherValidatedFinalReport: false,
          teacherValidatedAt: null,
          companyValidatedFinalReport: false,
          companyValidatedAt: null,
          updatedAt: new Date(),
        },
      });

      await AuditService.log({
        userId: studentId,
        action: 'FINAL_REPORT_SUBMITTED',
        targetType: 'Internship',
        targetId: internshipId,
      });
    });

    

    const notifyIds: string[] = [];
    if (needsTeacher && (internship as any).teacherId) {
      notifyIds.push((internship as any).teacherId);
    }
    if (needsCompany && (internship as any).topic?.proposedById) {
      notifyIds.push((internship as any).topic.proposedById);
    }

    for (const userId of notifyIds) {
      await NotificationService.trigger({
        userId,
        type: 'FINAL_REPORT_SUBMITTED',
        title: 'Final Report Submitted',
        message: 'A student has submitted their final internship report. Please review and validate it.',
        relatedId: internshipId,
        relatedType: 'Internship',
        link: '/teacher/internships',
      });
    }

    if (nextStatus === internship_status.PENDING_ADMIN_CONFIRMATION) {
      const admins = await prisma.user.findMany({
        where: { role: 'ADMIN', isActive: true } as any,
        select: { id: true },
      });
      for (const admin of admins) {
        await NotificationService.trigger({
          userId: admin.id,
          type: 'FINAL_REPORT_SUBMITTED',
          title: 'Final Report Awaiting Admin Confirmation',
          message:
            'A final report was submitted on an internship with no supervisor and no company stakeholder. It now requires your final confirmation.',
          relatedId: internshipId,
          relatedType: 'Internship',
          link: `/admin/internships/${internshipId}`,
        });
      }
    }
  }

  

  static async teacherValidateFinalReport(internshipId: string, teacherId: string) {
    const internship = await prisma.internship.findUnique({
      where: { id: internshipId },
      include: {
        internshipstudent: { select: { studentId: true } },
        topic: { select: { proposedById: true } },
      } as any,
    });

    if (!internship) throw new Error('Internship not found');
    if (internship.status !== internship_status.FINAL_REPORT_SUBMITTED) {
      throw new Error('No final report is pending validation.');
    }
    if (internship.teacherId !== teacherId) {
      throw new Error('You are not the supervisor of this internship.');
    }
    if (internship.teacherValidatedFinalReport) {
      throw new Error('You have already validated this final report.');
    }

    const bothValidated = internship.companyValidatedFinalReport;
    const newStatus: internship_status = bothValidated ? internship_status.PENDING_ADMIN_CONFIRMATION : internship_status.FINAL_REPORT_SUBMITTED;

    await prisma.$transaction(async (tx) => {
      await tx.internship.update({
        where: { id: internshipId },
        data: {
          teacherValidatedFinalReport: true,
          teacherValidatedAt: new Date(),
          status: newStatus,
          updatedAt: new Date(),
        },
      });

      await AuditService.log({
        userId: teacherId,
        action: 'FINAL_REPORT_TEACHER_VALIDATED',
        targetType: 'Internship',
        targetId: internshipId,
      });
    });

    for (const { studentId } of (internship as any).internshipstudent) {
      await NotificationService.trigger({
        userId: studentId,
        type: 'FINAL_REPORT_TEACHER_VALIDATED',
        title: 'Teacher Validated Your Final Report',
        message: 'Your supervisor has approved your final report. Awaiting company validation.',
        relatedId: internshipId,
        relatedType: 'Internship',
        link: '/student/internship',
      });
    }

    if (bothValidated) {
      await this._notifyAdminPendingConfirmation(internshipId);
    }
  }

  

  static async companyValidateFinalReport(internshipId: string, companyUserId: string) {
    const internship = await prisma.internship.findUnique({
      where: { id: internshipId },
      include: {
        internshipstudent: { select: { studentId: true } },
        topic: { select: { proposedById: true } },
      } as any,
    });

    if (!internship) throw new Error('Internship not found');
    if (internship.status !== internship_status.FINAL_REPORT_SUBMITTED) {
      throw new Error('No final report is pending validation.');
    }
    if ((internship as any).topic.proposedById !== companyUserId) {
      throw new Error('You are not the company associated with this internship.');
    }
    if (internship.companyValidatedFinalReport) {
      throw new Error('Your organisation has already validated this final report.');
    }

    const bothValidated = internship.teacherValidatedFinalReport;
    const newStatus: internship_status = bothValidated ? internship_status.PENDING_ADMIN_CONFIRMATION : internship_status.FINAL_REPORT_SUBMITTED;

    await prisma.$transaction(async (tx) => {
      await tx.internship.update({
        where: { id: internshipId },
        data: {
          companyValidatedFinalReport: true,
          companyValidatedAt: new Date(),
          status: newStatus,
          updatedAt: new Date(),
        },
      });

      await AuditService.log({
        userId: companyUserId,
        action: 'FINAL_REPORT_COMPANY_VALIDATED',
        targetType: 'Internship',
        targetId: internshipId,
      });
    });

    for (const { studentId } of (internship as any).internshipstudent) {
      await NotificationService.trigger({
        userId: studentId,
        type: 'FINAL_REPORT_COMPANY_VALIDATED',
        title: 'Company Validated Your Final Report',
        message: 'The company supervisor has approved your final report. Awaiting teacher validation.',
        relatedId: internshipId,
        relatedType: 'Internship',
        link: '/student/internship',
      });
    }

    if (bothValidated) {
      await this._notifyAdminPendingConfirmation(internshipId);
    }
  }

  

  static async completeInternship(internshipId: string, adminId: string) {
    const internship = await prisma.internship.findUnique({
      where: { id: internshipId },
      include: {
        internshipstudent: { select: { studentId: true } },
        user: { select: { id: true } },
        topic: { select: { proposedById: true, type: true } },
      } as any,
    });

    if (!internship) throw new Error('Internship not found');

    const needsTeacher = !!(internship as any).teacherId;
    const needsCompany = (internship as any).topic?.type === 'COMPANY_PROPOSED';
    const teacherOk = needsTeacher ? !!(internship as any).teacherValidatedFinalReport : true;
    const companyOk = needsCompany ? !!(internship as any).companyValidatedFinalReport : true;

    if (!teacherOk || !companyOk) {
      const missing = [
        !teacherOk ? 'the supervisor' : null,
        !companyOk ? 'the company' : null,
      ].filter(Boolean).join(' and ');
      throw new Error(
        `${missing} must validate the final report before admin can confirm completion.`,
      );
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.internship.update({
        where: { id: internshipId },
        data: {
          status: internship_status.COMPLETED,
          completedAt: now,

          
          archivedAt: now,
          chatArchivedAt: now,
          updatedAt: now,
        },
      });

      await AuditService.log({
        userId: adminId,
        action: 'INTERNSHIP_COMPLETED',
        targetType: 'Internship',
        targetId: internshipId,
      });
    });

    if ((internship as any).teacherId) {
      await TeacherLoadService.decrement((internship as any).teacherId);
    }

    const notifyIds: string[] = [
      ...(internship as any).internshipstudent.map((s: any) => s.studentId),
    ];
    if ((internship as any).teacherId) notifyIds.push((internship as any).teacherId);
    if (needsCompany && (internship as any).topic.proposedById) {
      notifyIds.push((internship as any).topic.proposedById);
    }

    for (const userId of notifyIds) {
      await NotificationService.trigger({
        userId,
        type: 'FINAL_REPORT_ADMIN_CONFIRMED',
        title: 'Internship Officially Completed',
        message:
          'The administration has confirmed your final report. The internship is now archived as completed.',
        relatedId: internshipId,
        relatedType: 'Internship',
        link: '/student/internship',
      });
    }
  }

  

  static async requestRevision(
    internshipId: string,
    actorId: string,
    comment: string,
  ) {
    const internship = await prisma.internship.findUnique({
      where: { id: internshipId },
      include: { internshipstudent: { select: { studentId: true } } } as any,
    });

    if (!internship) throw new Error('Internship not found');

    await prisma.$transaction(async (tx) => {
      await tx.internship.update({
        where: { id: internshipId },
        data: {
          status: internship_status.NEEDS_REVISION,
          
          teacherValidatedFinalReport: false,
          teacherValidatedAt: null,
          companyValidatedFinalReport: false,
          companyValidatedAt: null,
          updatedAt: new Date(),
        },
      });

      await AuditService.log({
        userId: actorId,
        action: 'REVISION_REQUESTED',
        targetType: 'Internship',
        targetId: internshipId,
        details: { comment },
      });
    });

    for (const { studentId } of (internship as any).internshipstudent) {
      await NotificationService.trigger({
        userId: studentId,
        type: 'REVISION_REQUESTED',
        title: 'Revision Required',
        message: `Your final report submission requires revision. Comment: ${comment}`,
        relatedId: internshipId,
        relatedType: 'Internship',
        link: '/student/documents',
      });
    }
  }

  private static async _notifyAdminPendingConfirmation(internshipId: string) {
    const admins = await prisma.user.findMany({
      where: { role: 'ADMIN', isActive: true },
      select: { id: true },
    });

    for (const admin of admins) {
      await NotificationService.trigger({
        userId: admin.id,
        type: 'FINAL_REPORT_ADMIN_CONFIRMED',
        title: 'Final Report Ready for Confirmation',
        message:
          'Both the teacher and company have validated the final report. Please review and confirm completion.',
        relatedId: internshipId,
        relatedType: 'Internship',
        link: '/admin/internships',
      });
    }
  }
}
