import prisma from '@/lib/prisma';
import { differenceInDays } from 'date-fns';
import { NotificationService } from './notification.service';

const MIDTERM_REMIND_DAYS = 3;

const FINAL_REMIND_DAYS = 7;

export class DeadlineService {

  static async sendUpcomingReminders() {
    const now = new Date();

    const internships = await prisma.internship.findMany({
      where: { status: 'IN_PROGRESS' },
      include: {
        internshipstudent: { select: { studentId: true } },
        user: { select: { id: true } },
        topic: { select: { title: true } },
      },
    });

    const adminUsers = await prisma.user.findMany({
      where: { role: 'ADMIN', isActive: true },
      select: { id: true },
    });

    let midtermReminders = 0;
    let finalReminders = 0;

    for (const internship of internships) {
      const studentIds = internship.internshipstudent.map((s) => s.studentId);
      const title = internship.topic.title;

      if (internship.midtermDeadline && internship.internshipType === 'PFE') {
        const daysUntilMidterm = differenceInDays(internship.midtermDeadline, now);

        if (daysUntilMidterm === MIDTERM_REMIND_DAYS) {
          const recipients = [...studentIds, internship.teacherId].filter(
            (id): id is string => !!id,
          );
          for (const userId of recipients) {
            await NotificationService.trigger({
              userId,
              type: 'DEADLINE_REMINDER',
              title: 'Mid-term Report Due in 3 Days',
              message: `The mid-term report for "${title}" is due on ${internship.midtermDeadline.toLocaleDateString()}.`,
              relatedId: internship.id,
              relatedType: 'Internship',
              link: '/student/documents',
            });
          }
          midtermReminders++;
        }
      }

      
      if (internship.finalDeadline) {
        const daysUntilFinal = differenceInDays(internship.finalDeadline, now);

        if (daysUntilFinal === FINAL_REMIND_DAYS) {
          
          const recipients = [
            ...studentIds,
            internship.teacherId,
            ...adminUsers.map((a) => a.id),
          ].filter((id): id is string => !!id);

          for (const userId of recipients) {
            await NotificationService.trigger({
              userId,
              type: 'DEADLINE_REMINDER',
              title: 'Final Report Due in 7 Days',
              message: `The final report for "${title}" is due on ${internship.finalDeadline.toLocaleDateString()}.`,
              relatedId: internship.id,
              relatedType: 'Internship',
              link: '/student/documents',
            });
          }
          finalReminders++;
        }
      }
    }

    return { midtermReminders, finalReminders, processed: internships.length };
  }
}
