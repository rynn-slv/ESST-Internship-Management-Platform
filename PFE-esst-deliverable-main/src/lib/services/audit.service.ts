import prisma from "../prisma";
import { randomUUID } from "crypto";

export class AuditService {
  static async log({
    userId,
    action,
    targetType,
    targetId,
    details = null,
    ipAddress = null,
  }: {
    userId: string;
    action: string;
    targetType: string;
    targetId: string;
    details?: any;
    ipAddress?: string | null;
  }) {
    try {

      return await prisma.auditLog.create({
        data: {
          id: randomUUID(),
          userId,
          action,
          targetType,
          targetId,
          details: details ? JSON.stringify(details) : undefined,
          ipAddress,
        },
      })
    } catch (error) {
      console.error("Audit log failed:", error);
    }
  }

  static async cleanupOldLogs() {
    try {
      
      return 0;
    } catch (error) {
      console.error("Audit cleanup failed:", error);
      return 0;
    }
  }
}
