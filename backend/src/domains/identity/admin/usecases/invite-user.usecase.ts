import { prisma } from '../../../../common/config/database';
import { Role } from '@prisma/client';
import crypto from 'crypto';
import { z } from 'zod';
import { AppError } from '../../../../common/errors/AppError';

const invitationListFields = {
  id: true, email: true, phone: true, role: true, createdAt: true, expiresAt: true, usedAt: true,
} as const;

export class InviteUserUseCase {
  static list() {
    return prisma.invitation.findMany({
      select: invitationListFields,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  static async replace(id: string, adminId: string) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 86400000);
    await prisma.$transaction(async tx => {
      const invitation = await tx.invitation.findUnique({ where: { id } });
      if (!invitation) throw new AppError('Invitation not found.', 404);
      if (invitation.usedAt) throw new AppError('This invitation has already been accepted.', 409);
      const result = await tx.invitation.updateMany({
        where: { id, usedAt: null, tokenHash: invitation.tokenHash },
        data: { tokenHash: crypto.createHash('sha256').update(rawToken).digest('hex'), expiresAt },
      });
      if (!result.count) throw new AppError('This invitation changed. Refresh the list and try again.', 409);
      await tx.adminAuditLog.create({
        data: { adminId, action: 'REPLACE_INVITATION', entityType: 'INVITATION', entityId: id, reason: 'Reissued through User Directory' },
      });
    });
    return { token: rawToken };
  }

  static async execute(data: { email?: string; phone?: string; role: Role }, adminUserId: string) {
    data = z.object({ email: z.string().trim().email().transform(v => v.toLowerCase()).optional(), phone: z.string().trim().optional(), role: z.enum(['ADMIN', 'DOCTOR', 'PARAMEDIC', 'NURSE', 'PATIENT']) }).parse(data);
    if (!data.email && !data.phone) {
      throw { statusCode: 400, message: 'Must provide either email or phone for invitation.' };
    }
    if (!['DOCTOR','PARAMEDIC','ADMIN','NURSE','PATIENT'].includes(data.role)) {
      throw { statusCode: 400, message: 'Select a supported Healix role.' };
    }

    // Check if user already exists
    if (data.email) {
      const existing = await prisma.user.findUnique({ where: { email: data.email } });
      if (existing) throw { statusCode: 400, message: 'User with this email already exists.' };
    }
    if (data.phone) {
      const existing = await prisma.user.findUnique({ where: { phone: data.phone } });
      if (existing) throw { statusCode: 400, message: 'User with this phone already exists.' };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const invitation = await prisma.invitation.create({
      data: {
        email: data.email,
        phone: data.phone,
        role: data.role,
        tokenHash,
        expiresAt,
        createdBy: adminUserId,
      }
    });

    await prisma.adminAuditLog.create({
      data: {
        adminId: adminUserId,
        action: `INVITE_${data.role}`,
        entityType: 'INVITATION',
        entityId: invitation.id,
        reason: 'Invited via Admin Portal'
      }
    });

    return { success: true, token: rawToken, message: `Invitation created successfully for ${data.role}` };
  }
}
