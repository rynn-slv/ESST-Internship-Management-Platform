import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { authConfig } from './auth.config';
import type { StudentLevel } from '@/types/internship';

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  events: {
    async signOut(message: any) {
      try {
        const userId = message?.token?.id || message?.session?.user?.id;
        if (!userId) return;
        const { AuditService } = await import('./services/audit.service');
        await AuditService.log({
          userId,
          action: 'USER_LOGOUT',
          targetType: 'User',
          targetId: userId,
        });
      } catch {
        // never block a logout on an audit failure
      }
    },
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const normalizedEmail = (credentials.email as string).trim().toLowerCase();
        console.log(`[auth] authorize() called for ${normalizedEmail}`);

        const { default: prisma } = await import('./prisma');

        

        

        let lockoutBlocked = false;
        try {
          const lock = await (prisma as any).loginAttempt.findUnique({
            where: { email_ip: { email: normalizedEmail, ip: "global" } },
          });
          console.log(
            `[auth] lockout record for ${normalizedEmail}:`,
            lock
              ? {
                  attempts: lock.attempts,
                  lockoutUntil: lock.lockoutUntil?.toISOString() ?? null,
                  isActive: lock.lockoutUntil
                    ? new Date(lock.lockoutUntil).getTime() > Date.now()
                    : false,
                }
              : "no record",
          );
          if (lock?.lockoutUntil && new Date(lock.lockoutUntil).getTime() > Date.now()) {
            const minutesLeft = Math.ceil(
              (new Date(lock.lockoutUntil).getTime() - Date.now()) / 60000,
            );
            console.warn(
              `[auth] BLOCKED login for ${normalizedEmail} — ${minutesLeft} min remaining ` +
              `(lockoutUntil=${lock.lockoutUntil.toISOString()})`,
            );
            lockoutBlocked = true;
            return null;
          }
        } catch (err) {
          
          console.error(
            "[auth] CRITICAL — lockout check failed. Denying auth. " +
            "Run `npx prisma db push` to create the loginattempt table.",
            err,
          );
          return null;
        }

        const user = (await prisma.user.findUnique({
          where: { email: normalizedEmail },
          include: { adminprofile: true, teacherprofile: true } as any,
        })) as any;

        if (!user) {
          await handleFailedAttempt(normalizedEmail, prisma).catch((e) =>
            console.error("[auth] handleFailedAttempt failed:", e),
          );
          return null;
        }

        if (!user.isActive) {
          return null;
        }

        const passwordMatch = await bcrypt.compare(
          (credentials.password as string).trim(),
          user.password.trim(),
        );

        if (!passwordMatch) {
          await handleFailedAttempt(normalizedEmail, prisma).catch((e) =>
            console.error("[auth] handleFailedAttempt failed:", e),
          );
          return null;
        }

        
        
        try {
          const finalLock = await (prisma as any).loginAttempt.findUnique({
            where: { email_ip: { email: normalizedEmail, ip: "global" } },
          });
          if (
            finalLock?.lockoutUntil &&
            new Date(finalLock.lockoutUntil).getTime() > Date.now()
          ) {
            console.warn(
              `[auth] BLOCKED at FINAL gate for ${normalizedEmail} — ` +
              `lockoutUntil=${finalLock.lockoutUntil.toISOString()}`,
            );
            return null;
          }
        } catch (err) {
          console.error("[auth] final lockout check failed — denying auth.", err);
          return null;
        }

        console.log(`[auth] LOGIN SUCCESS for ${normalizedEmail}`);

        
        void (prisma as any).loginAttempt
          .deleteMany({ where: { email: normalizedEmail } })
          .catch(() => {});

        void import('./services/audit.service')
          .then(({ AuditService }) =>
            AuditService.log({
              userId: user.id,
              action: 'USER_LOGIN',
              targetType: 'User',
              targetId: user.id,
              details: { email: normalizedEmail, role: user.role },
            }),
          )
          .catch(() => {});

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.avatarUrl ?? null,
          role: user.role,
          isActive: user.isActive,
          mustChangePassword: user.mustChangePassword,
          level: (user.level as StudentLevel | null) ?? null,
          
          isSuperAdmin: user.adminprofile?.isSuperAdmin ?? false,
          filiereId:
            user.adminprofile?.filiereId ??
            user.teacherprofile?.filiereId ??
            null,
        } as any;
      },
    }),
  ],
});

async function handleFailedAttempt(email: string, prisma: any) {
  const attempt = await (prisma as any).loginAttempt.findUnique({
    where: { email_ip: { email, ip: "global" } },
  });

  if (!attempt) {
    await (prisma as any).loginAttempt.create({
      data: { email, ip: "global", attempts: 1 },
    });
    console.log(`[auth] failed attempt 1/3 for ${email} — no lockout yet`);
  } else {
    const newAttempts = attempt.attempts + 1;
    let lockoutUntil: Date | null = null;

    
    if (newAttempts >= 4) {
      const minutesToLock = (newAttempts - 3) * 5;
      lockoutUntil = new Date(Date.now() + minutesToLock * 60000);
      console.warn(
        `[auth] LOCKOUT for ${email} — attempt #${newAttempts}, ` +
        `locked for ${minutesToLock} min (until ${lockoutUntil.toISOString()})`,
      );
    } else {
      console.log(`[auth] failed attempt ${newAttempts}/3 for ${email} — no lockout yet`);
    }

    await (prisma as any).loginAttempt.update({
      where: { id: attempt.id },
      data: { attempts: newAttempts, lockoutUntil },
    });
  }
}
