import { prisma } from '../../../../common/config/database';
import { AppError } from '../../../../common/errors/AppError';
import * as bcrypt from 'bcrypt';
import { AuthService } from '../../auth/auth.service';
import { registerInvitedSchema } from '../../auth/auth.validation';
import { z } from 'zod';

const doctorAccountInput = registerInvitedSchema.pick({
  email: true, phone: true, fullName: true, password: true, cnic: true,
}).extend({ pmdcNumber: z.string().trim().min(4, 'Enter a valid PMDC registration number.') });

export class CreateDoctorUseCase {
  async execute(payload: unknown, admin: { id: string }) {
    const { email, phone, fullName, password, cnic, pmdcNumber } = doctorAccountInput.parse(payload);
    
    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) throw new AppError('Email is already registered', 409);

    const existingPhone = await prisma.user.findUnique({ where: { phone } });
    if (existingPhone) throw new AppError('Phone is already registered', 409);

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email, phone, fullName, passwordHash, role: 'DOCTOR', status: 'PENDING_VERIFICATION', emailVerificationRequired: true,
          doctor: {
            create: {
              cnic,
              pmdcNumber,
              verificationStatus: 'VERIFIED',
              verificationApprovedAt: new Date()
            }
          }
        }
      });

      await tx.adminAuditLog.create({
        data: {
          adminId: admin.id,
          targetUserId: user.id,
          action: 'CREATE_DOCTOR',
          entityType: 'USER',
          entityId: user.id,
          reason: 'Created via admin panel'
        }
      });

      return user;
    });
    return { ...user, verificationEmailSent: await AuthService.sendInitialVerification(user) };
  }
}
