import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!session.user.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden: SuperAdmin only" }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get("limit") || "50")));
    const search = searchParams.get("search") || "";
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const skip = (page - 1) * limit;

    const where: any = {};

    if (search) {

      
      const actionTerm = search.trim().replace(/\s+/g, "_");
      where.OR = [
        { action: { contains: search } },
        { action: { contains: actionTerm } },
        { targetId: { contains: search } },
        { targetType: { contains: search } },
        { user: { name: { contains: search } } },
        { user: { email: { contains: search } } },
      ];
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        where.createdAt.gte = new Date(startDate);
      }
      if (endDate) {

        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: {
          user: { select: { name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: skip,
      }),
      prisma.auditLog.count({ where })
    ]);

    
    const internshipIds = logs.filter(l => l.targetType === "Internship").map(l => l.targetId);
    const topicIds = logs.filter(l => l.targetType === "Topic").map(l => l.targetId);
    const userIds = logs.filter(l => l.targetType === "User").map(l => l.targetId);
    const documentIds = logs.filter(l => l.targetType === "Document").map(l => l.targetId);

    const [internships, topics, users, documents] = await Promise.all([
      internshipIds.length
        ? prisma.internship.findMany({
            where: { id: { in: internshipIds } },
            select: { id: true, topic: { select: { title: true } } },
          })
        : Promise.resolve([] as any[]),
      topicIds.length
        ? prisma.topic.findMany({
            where: { id: { in: topicIds } },
            select: { id: true, title: true },
          })
        : Promise.resolve([] as any[]),
      userIds.length
        ? prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, name: true },
          })
        : Promise.resolve([] as any[]),
      documentIds.length
        ? prisma.document.findMany({
            where: { id: { in: documentIds } },
            select: { id: true, fileName: true },
          })
        : Promise.resolve([] as any[]),
    ]);

    const internshipMap = new Map(internships.map((i: any) => [i.id, i.topic?.title]));
    const topicMap = new Map(topics.map((t: any) => [t.id, t.title]));
    const userMap = new Map(users.map((u: any) => [u.id, u.name]));
    const documentMap = new Map(documents.map((d: any) => [d.id, d.fileName]));

    const enriched = logs.map((log) => ({
      ...log,
      targetLabel:
        log.targetType === "Internship"
          ? internshipMap.get(log.targetId) ?? null
          : log.targetType === "Topic"
            ? topicMap.get(log.targetId) ?? null
            : log.targetType === "User"
              ? userMap.get(log.targetId) ?? null
              : log.targetType === "Document"
                ? documentMap.get(log.targetId) ?? null
                : null,
    }));

    return NextResponse.json({
      data: enriched,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error("Audit log fetch error:", error);
    return NextResponse.json({ error: "Fetch failed" }, { status: 500 });
  }
}
