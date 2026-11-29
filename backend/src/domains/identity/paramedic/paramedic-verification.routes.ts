import { Router } from 'express';
import { z } from 'zod';
import multer from 'multer';
import { randomUUID } from 'crypto';
import path from 'path';
import { promises as fs } from 'fs';
import { prisma } from '../../../common/config/database';
import { protect } from '../../../common/middleware/authMiddleware';
import { asyncHandler } from '../../../common/middleware/asyncHandler';
import { AppError } from '../../../common/errors/AppError';

const router = Router();
router.use(protect);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
}).single('file');

const directory = path.resolve(process.cwd(), 'private', 'paramedic-assets');
const PARAMEDIC_REQUIRED_DOCS = ['DEGREE', 'CNIC_FRONT', 'CNIC_BACK', 'BACKGROUND_CHECK'] as const;

const docTypeSchema = z.object({
  documentType: z.enum(['CNIC_FRONT', 'CNIC_BACK', 'DEGREE', 'BACKGROUND_CHECK']),
});

function extension(file?: Express.Multer.File): string {
  if (!file) throw new AppError('Choose a file to upload', 400);
  const b = file.buffer;
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return '.png';
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) return '.jpg';
  if (b.subarray(0, 5).toString() === '%PDF-') return '.pdf';
  throw new AppError('Select a PNG, JPEG or PDF document', 400);
}

function paramedicOnly(req: any, _res: any, next: any) {
  if (req.user?.role !== 'PARAMEDIC' || !req.user?.paramedic?.id) {
    return next(new AppError('Paramedic account required', 403));
  }
  next();
}

function buildParamedicChecks(documents: any[]) {
  const checks: Record<string, any> = {};
  for (const type of PARAMEDIC_REQUIRED_DOCS) {
    checks[type] = { status: 'NOT_SUBMITTED' };
  }
  for (const doc of documents) {
    if (PARAMEDIC_REQUIRED_DOCS.includes(doc.documentType as any) && checks[doc.documentType]?.status === 'NOT_SUBMITTED') {
      checks[doc.documentType] = {
        id: doc.id,
        status: doc.status,
        fileUrl: doc.fileUrl,
        rejectionReason: doc.rejectionReason,
        uploadedAt: doc.uploadedAt,
      };
    }
  }
  return checks;
}

/** Paramedic reads their own EMT certification verification status, audit reason, and documents */
router.get('/paramedics/me/verification', paramedicOnly, asyncHandler(async (req: any, res) => {
  const paramedic = await prisma.paramedic.findUnique({
    where: { id: req.user.paramedic.id },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          status: true,
          documents: { orderBy: { uploadedAt: 'desc' } },
        },
      },
    },
  });
  if (!paramedic) throw new AppError('Paramedic profile not found', 404);

  const latestAudit = await prisma.adminAuditLog.findFirst({
    where: { entityType: 'PARAMEDIC', entityId: paramedic.id },
    orderBy: { createdAt: 'desc' },
  });

  res.json({
    success: true,
    data: {
      id: paramedic.id,
      certificationNumber: paramedic.certificationNumber,
      cnic: paramedic.cnic,
      verificationStatus: paramedic.verificationStatus,
      accountStatus: paramedic.user.status,
      revocationReason: paramedic.verificationStatus === 'REVOKED' || latestAudit?.action === 'PARAMEDIC_RESUBMITTED'
        ? latestAudit?.reason ?? null
        : null,
      rejectionReason: paramedic.verificationStatus === 'REJECTED'
        ? latestAudit?.reason ?? null
        : null,
      documents: paramedic.user.documents,
      checks: buildParamedicChecks(paramedic.user.documents),
    },
  });
}));

/** Paramedic uploads EMT Certificate / CNIC / Background Check proof */
router.post('/paramedics/me/verification/file', paramedicOnly, upload, asyncHandler(async (req: any, res) => {
  const ext = extension(req.file);
  const parsed = docTypeSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError('Select a supported verification document type', 400);

  const paramedicId = req.user.paramedic.id;
  const userId = req.user.id;
  const name = randomUUID() + ext;
  const folder = path.join(directory, paramedicId);
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, name), req.file!.buffer);
  const fileUrl = `${req.protocol}://${req.get('host')}/api/v1/paramedics/${paramedicId}/documents/${name}`;

  const doc = await prisma.$transaction(async tx => {
    await tx.userDocument.deleteMany({
      where: { userId, documentType: parsed.data.documentType as any },
    });
    return tx.userDocument.create({
      data: {
        userId,
        documentType: parsed.data.documentType as any,
        fileUrl,
        status: 'PENDING',
        verified: false,
        rejectionReason: null,
      },
    });
  });

  res.status(201).json({ success: true, data: doc });
}));

/** Paramedic (owner) or Admin views an uploaded private paramedic verification document */
router.get('/paramedics/:id/documents/:filename', asyncHandler(async (req: any, res) => {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(req.params.id)) {
    throw new AppError('Invalid paramedic identifier', 400);
  }
  if (req.user?.role !== 'ADMIN' && req.user?.paramedic?.id !== req.params.id) {
    throw new AppError('This paramedic document belongs to another account', 403);
  }
  if (!/^[a-f0-9-]{36}\.(pdf|png|jpg)$/.test(req.params.filename)) {
    throw new AppError('Invalid document filename', 400);
  }
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(path.join(directory, req.params.id, req.params.filename));
}));

/** Paramedic updates EMT Certification Number / Appeal note and submits for Admin re-verification */
router.post('/paramedics/me/verification/resubmit', paramedicOnly, asyncHandler(async (req: any, res) => {
  const input = z.object({
    certificationNumber: z.string().trim().min(4, 'Enter a valid EMT certification number').max(60).optional(),
    note: z.string().trim().max(1000).optional(),
  }).safeParse(req.body ?? {});
  if (!input.success) throw new AppError(input.error.errors[0]?.message || 'Invalid verification input', 400);

  const paramedic = await prisma.paramedic.findUnique({ where: { id: req.user.paramedic.id } });
  if (!paramedic) throw new AppError('Paramedic profile not found', 404);
  if (paramedic.verificationStatus === 'VERIFIED') {
    throw new AppError('Your EMT credentials are already verified', 400);
  }

  const { certificationNumber, note } = input.data;
  if (certificationNumber && certificationNumber !== paramedic.certificationNumber) {
    const duplicate = await prisma.paramedic.findFirst({
      where: { certificationNumber, id: { not: paramedic.id } },
    });
    if (duplicate) throw new AppError('This EMT certification number is already linked to another paramedic account', 409);
  }

  const updated = await prisma.$transaction(async tx => {
    await tx.userDocument.updateMany({
      where: { userId: paramedic.userId, status: 'REJECTED' },
      data: { status: 'PENDING', rejectionReason: null },
    });
    const record = await tx.paramedic.update({
      where: { id: paramedic.id },
      data: {
        ...(certificationNumber ? { certificationNumber } : {}),
        verificationStatus: 'PENDING',
      },
    });
    await tx.adminAuditLog.create({
      data: {
        adminId: req.user.id,
        targetUserId: req.user.id,
        action: 'PARAMEDIC_RESUBMITTED',
        entityType: 'PARAMEDIC',
        entityId: paramedic.id,
        reason: note || 'EMT credentials resubmitted for administrator review',
      },
    });
    return record;
  });

  res.json({
    success: true,
    message: 'EMT credentials submitted for administrator re-verification',
    data: updated,
  });
}));

export default router;
