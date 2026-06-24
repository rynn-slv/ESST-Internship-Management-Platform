import React from "react";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { SettingsService } from "@/lib/services/settings.service";
import { AdminDashboardClient } from "./_components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") return null;

  const currentAcademicYear = await SettingsService.getCurrentAcademicYear();
  const isSuperAdmin = session.user.isSuperAdmin;
  const filiereId = session.user.filiereId;

  const filiereFilter = (!isSuperAdmin && filiereId) ? { filiereId } : {};

  let studentCount = 0, teacherCount = 0, companyCount = 0, activeInternships = 0;
  let pendingConfirmations = 0, recentTopics = 0, pendingCompanyProposals = 0;
  let topicsApproved = 0, topicsRejected = 0, internshipsCompleted = 0;
  let pendingSupervisionRequests = 0;
  let pendingRegistrations: any[] = [];
  let studentsAtRisk: any[] = [];

  try {
    [studentCount, teacherCount, companyCount, activeInternships, pendingConfirmations] =
      await Promise.all([
        prisma.user.count({
          where: {
            role: "STUDENT",
            isActive: true,
            ...(!isSuperAdmin && filiereId
              ? { studentprofile: { filiereId } } as any
              : {}),
          },
        }),
        prisma.user.count({ where: { role: "TEACHER", isActive: true } }),
        prisma.user.count({ where: { role: "COMPANY", isActive: true } }),
        prisma.internship.count({
          where: {
            status: "IN_PROGRESS",
            topic: { archivedAt: null },
            ...(currentAcademicYear && currentAcademicYear !== "N/A"
              ? { academicYear: currentAcademicYear }
              : {}),
          } as any,
        }),
        prisma.internship.count({
          where: {
            status: "PENDING_ADMIN_CONFIRMATION",
            topic: { archivedAt: null },
          } as any,
        }),
      ]);
  } catch (e: any) {
    console.error("Admin Dashboard Batch 1 Error:", e?.message);
  }

  try {
    [recentTopics, pendingCompanyProposals, topicsApproved, topicsRejected, pendingRegistrations] =
      await Promise.all([
        prisma.topic.count({
          where: { status: "PENDING_ADMIN", archivedAt: null, ...filiereFilter } as any,
        }),
        prisma.topic.count({
          where: { type: "COMPANY_PROPOSED", archivedAt: null, ...filiereFilter },
        }),
        prisma.topic.count({
          where: { status: "APPROVED", archivedAt: null, ...filiereFilter } as any,
        }),
        prisma.topic.count({
          where: { status: "REJECTED", archivedAt: null, ...filiereFilter } as any,
        }),
        prisma.registrationRequest.findMany({
          where: { status: "PENDING" },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: { id: true, name: true, email: true, role: true, createdAt: true, status: true },
        }),
      ]);
  } catch (e: any) {
    console.error("Admin Dashboard Batch 2 Error:", e?.message);
  }

  try {
    [internshipsCompleted, pendingSupervisionRequests, studentsAtRisk] =
      await Promise.all([
        prisma.internship.count({
          where: {
            status: "COMPLETED",
            topic: { archivedAt: null },
            ...(currentAcademicYear && currentAcademicYear !== "N/A"
              ? { academicYear: currentAcademicYear }
              : {}),
          } as any,
        }),

        prisma.teacherApplication.count({
          where: {
            status: "PENDING",
            topic: {
              archivedAt: null,
              ...(!isSuperAdmin && filiereId ? { filiereId } : {}),
            },
          },
        }),
        prisma.user.findMany({
          where: {
            role: "STUDENT",
            isActive: true,// Merge studentprofile conditions into ONE object to avoid key collision
            studentprofile: {
              ...(!isSuperAdmin && filiereId ? { filiereId } : {}),
            },
            internshipstudent: { none: {} },
          } as any,
          select: {
            id: true,
            name: true,
            email: true,
            studentprofile: { select: { level: true, filiere: { select: { name: true } }, academicYear: true } }
          } as any,
          take: 20,
          orderBy: { name: "asc" },
        }),
      ]);
  } catch (e: any) {
    console.error("Admin Dashboard Batch 3 Error:", e?.message);
  }

  return (
    <AdminDashboardClient
      studentCount={studentCount}
      teacherCount={teacherCount}
      companyCount={companyCount}
      activeInternships={activeInternships}
      pendingConfirmations={pendingConfirmations}
      pendingRegistrations={pendingRegistrations}
      recentTopics={recentTopics}
      currentAcademicYear={currentAcademicYear}
      pendingCompanyProposals={pendingCompanyProposals}
      initialStats={{
        topicsApproved,
        topicsRejected,
        internshipsCompleted,
        pendingSupervisionRequests,
        studentsAtRisk,
      }}
    />
  );
}
