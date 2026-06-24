import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { AuditService } from "@/lib/services/audit.service";
import { NotificationService } from "@/lib/services/notification.service";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN" || session.user.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const teacherId =
      typeof body?.teacherId === "string" ? body.teacherId.trim() : "";
    if (!teacherId) {
      return NextResponse.json(
        { error: "teacherId is required" },
        { status: 400 },
      );
    }

    const topic = await prisma.topic.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        status: true,
        filiereId: true,
        assignedTeacherId: true,
        archivedAt: true,
      },
    });
    if (!topic) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }
    if (topic.archivedAt) {
      return NextResponse.json({ error: "Topic is deleted" }, { status: 400 });
    }
    if (topic.assignedTeacherId) {
      return NextResponse.json(
        { error: "This topic already has a confirmed supervisor." },
        { status: 400 },
      );
    }

    if (
      !session.user.isSuperAdmin &&
      session.user.filiereId &&
      topic.filiereId &&
      topic.filiereId !== session.user.filiereId
    ) {
      return NextResponse.json(
        { error: "Forbidden: topic belongs to another department" },
        { status: 403 },
      );
    }

    const teacher = await prisma.user.findUnique({
      where: { id: teacherId },
      select: {
        id: true,
        name: true,
        role: true,
        teacherprofile: {
          select: { maxStudents: true, currentLoad: true },
        },
      },
    });
    if (!teacher || teacher.role !== "TEACHER") {
      return NextResponse.json({ error: "Teacher not found" }, { status: 404 });
    }
    if (
      teacher.teacherprofile &&
      teacher.teacherprofile.currentLoad >= teacher.teacherprofile.maxStudents
    ) {
      return NextResponse.json(
        { error: `${teacher.name} has reached their maximum supervision load.` },
        { status: 409 },
      );
    }

    const myApp = await prisma.teacherApplication.findUnique({
      where: { teacherId_topicId: { teacherId, topicId: id } },
    });
    if (!myApp || myApp.status !== "PENDING") {
      return NextResponse.json(
        { error: "No pending application from this teacher." },
        { status: 404 },
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.topic.update({
        where: { id },
        data: {
          assignedTeacherId: teacherId,
          status: "OPEN_FOR_SELECTION",
        },
      });
      await tx.teacherApplication.update({
        where: { id: myApp.id },
        data: { status: "ACCEPTED" },
      });
      await tx.teacherApplication.updateMany({
        where: {
          topicId: id,
          status: "PENDING",
          NOT: { teacherId },
        },
        data: { status: "REJECTED" },
      });
    });

    await NotificationService.trigger({
      userId: teacherId,
      type: "TEACHER_ACCEPTED",
      title: "Supervision Confirmed",
      message: `You are now the confirmed supervisor for "${topic.title}".`,
      relatedId: topic.id,
      relatedType: "Topic",
      link: "/teacher/topics",
    }).catch(() => null);

    const losers = await prisma.teacherApplication.findMany({
      where: { topicId: id, status: "REJECTED", NOT: { teacherId } },
      select: { teacherId: true },
    });
    await Promise.all(
      losers.map((l) =>
        NotificationService.trigger({
          userId: l.teacherId,
          type: "TEACHER_REJECTED",
          title: "Supervision Request Closed",
          message: `Another supervisor was confirmed for "${topic.title}".`,
          relatedId: topic.id,
          relatedType: "Topic",
        }).catch(() => null),
      ),
    );

    await AuditService.log({
      userId: session.user.id,
      action: "TEACHER_SUPERVISION_CONFIRMED_BY_ADMIN",
      targetType: "Topic",
      targetId: topic.title,
      details: { teacherId },
    });

    return NextResponse.json({
      message: `${teacher.name} is now the confirmed supervisor.`,
    });
  } catch (error) {
    console.error("[confirm-supervisor POST]", error);
    return NextResponse.json(
      { error: "Failed to confirm supervisor" },
      { status: 500 },
    );
  }
}
