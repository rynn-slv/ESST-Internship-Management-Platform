import prisma from '../prisma';

export type TeamCommitment =
  | { locked: false }
  | { locked: true; reason: 'active_internship' | 'accepted_application' };

export async function getTeamCommitment(teamId: string): Promise<TeamCommitment> {
  const members = await prisma.teamMember.findMany({
    where: { teamId },
    select: { studentId: true },
  });
  const memberIds = members.map((m) => m.studentId);

  if (memberIds.length > 0) {
    const activeIntern = await prisma.internshipStudent.findFirst({
      where: {
        studentId: { in: memberIds },

        internship: { status: { notIn: ['CANCELLED', 'COMPLETED'] } },
      },
      select: { id: true },
    });
    if (activeIntern) return { locked: true, reason: 'active_internship' };
  }

  

  

  
  const accepted = await prisma.studentApplication.findFirst({
    where: {
      teamId,
      status: 'ACCEPTED',
      topic: {
        archivedAt: null,

        
        
        OR: [
          { internship: null },
          { internship: { status: { notIn: ['COMPLETED', 'CANCELLED'] } } },
        ],
      },
    },
    select: { id: true },
  });
  if (accepted) return { locked: true, reason: 'accepted_application' };

  return { locked: false };
}
