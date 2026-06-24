import prisma from "../prisma";

const DEFAULT_PFE_LIMIT = 2;

export async function getPfeTeamLimit(): Promise<number> {
  try {
    const row = await prisma.systemSettings.findUnique({
      where: { key: "MAX_TEAM_SIZE" },
    });
    const n = row?.value ? parseInt(row.value, 10) : NaN;
    return Number.isFinite(n) && n > 0 ? n : DEFAULT_PFE_LIMIT;
  } catch {
    return DEFAULT_PFE_LIMIT;
  }
}

interface TopicLike {
  type?: string | null; 
  internshipType?: string | null; 
  maxStudents?: number | null;
}

export function effectiveTeamCap(
  topic: TopicLike,
  pfeLimit: number,
): number | null {
  const isPFE = topic.internshipType === "PFE";
  const isCompany = topic.type === "COMPANY_PROPOSED";
  const companyMax =
    topic.maxStudents && topic.maxStudents > 0 ? topic.maxStudents : null;

  if (isPFE) {

    if (isCompany && companyMax) return Math.min(companyMax, pfeLimit);
    return pfeLimit;
  }

  if (isCompany) {
    
    return companyMax ?? 1;
  }

  return null;
}

export async function resolveTeamCap(topic: TopicLike): Promise<number | null> {
  return effectiveTeamCap(topic, await getPfeTeamLimit());
}
