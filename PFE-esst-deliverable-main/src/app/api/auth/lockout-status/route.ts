import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();
    if (!email || typeof email !== "string") {
      return NextResponse.json({ locked: false });
    }
    const normalizedEmail = email.trim().toLowerCase();

    const [attempt, user] = await Promise.all([
      (prisma as any).loginAttempt.findUnique({
        where: { email_ip: { email: normalizedEmail, ip: "global" } },
      }),
      prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { isActive: true },
      }),
    ]);

    if (attempt?.lockoutUntil && new Date(attempt.lockoutUntil) > new Date()) {
      const minutesLeft = Math.max(
        1,
        Math.ceil(
          (new Date(attempt.lockoutUntil).getTime() - Date.now()) / 60000,
        ),
      );
      return NextResponse.json({ locked: true, minutesLeft });
    }

    
    if (user && user.isActive === false) {
      return NextResponse.json({ locked: false, deactivated: true });
    }

    return NextResponse.json({ locked: false });
  } catch {
    
    return NextResponse.json({ locked: false });
  }
}
