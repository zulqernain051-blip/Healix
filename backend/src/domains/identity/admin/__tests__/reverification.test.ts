import { AdminService } from '../admin.service';

jest.mock('../../../../common/config/database', () => ({
  prisma: {
    $transaction: jest.fn(async (cb: any) => cb({
      nurse: { update: jest.fn().mockResolvedValue({ id: 'n1', userId: 'u-n1', verificationStatus: 'VERIFIED', revocationReason: null, rejectionReason: null }) },
      doctor: { update: jest.fn().mockResolvedValue({ id: 'd1', userId: 'u-d1', verificationStatus: 'VERIFIED', revocationReason: null, rejectionReason: null }) },
      paramedic: { update: jest.fn().mockResolvedValue({ id: 'p1', userId: 'u-p1', verificationStatus: 'VERIFIED' }) },
      userDocument: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      user: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    })),
    nurse: { findMany: jest.fn() },
    doctor: { findMany: jest.fn() },
    paramedic: {
      findMany: jest.fn(),
      update: jest.fn().mockResolvedValue({ id: 'p1', userId: 'u-p1', verificationStatus: 'REVOKED' }),
    },
    ambulanceDispatch: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    adminAuditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }), findMany: jest.fn().mockResolvedValue([]) },
  },
}));

const { prisma } = require('../../../../common/config/database');

describe('Admin Credential Re-Verification & Restoration', () => {
  const adminUser = { id: 'admin-1' };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('restores a REVOKED nurse back to VERIFIED and clears reasons', async () => {
    prisma.nurse.findMany.mockResolvedValue([
      { id: 'n1', userId: 'u-n1', verificationStatus: 'REVOKED', revocationReason: 'Expired PNC' },
    ]);

    const res = await AdminService.approveNurse('n1', adminUser);
    expect(res).toMatchObject({ id: 'n1', verificationStatus: 'VERIFIED' });
    expect(prisma.adminAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'NURSE_APPROVED',
          entityId: 'n1',
          reason: expect.stringContaining('REVOKED'),
        }),
      })
    );
  });

  it('restores a REJECTED doctor back to VERIFIED and rejects duplicate VERIFIED approval', async () => {
    prisma.doctor.findMany.mockResolvedValueOnce([
      { id: 'd1', userId: 'u-d1', verificationStatus: 'REJECTED', rejectionReason: 'Blurry PMDC' },
    ]);

    const res = await AdminService.approveDoctor('d1', adminUser);
    expect(res).toMatchObject({ id: 'd1', verificationStatus: 'VERIFIED' });

    prisma.doctor.findMany.mockResolvedValueOnce([
      { id: 'd2', userId: 'u-d2', verificationStatus: 'VERIFIED' },
    ]);
    await expect(AdminService.approveDoctor('d2', adminUser)).rejects.toThrow('Doctor is already verified');
  });

  it('revokes and restores a paramedic credential back to VERIFIED', async () => {
    prisma.paramedic.findMany
      .mockResolvedValueOnce([{ id: 'p1', userId: 'u-p1', verificationStatus: 'VERIFIED' }])
      .mockResolvedValueOnce([{ id: 'p1', userId: 'u-p1', verificationStatus: 'REVOKED' }]);

    await AdminService.revokeParamedic('p1', 'Expired EMT certificate on file', adminUser);
    expect(prisma.adminAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'PARAMEDIC_REVOKED',
          entityType: 'PARAMEDIC',
          entityId: 'p1',
        }),
      })
    );

    const restored = await AdminService.approveParamedic('p1', adminUser);
    expect(restored).toMatchObject({ id: 'p1', verificationStatus: 'VERIFIED' });
    expect(prisma.adminAuditLog.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'PARAMEDIC_APPROVED',
          entityType: 'PARAMEDIC',
          entityId: 'p1',
          reason: expect.stringContaining('REVOKED'),
        }),
      })
    );
  });
});
