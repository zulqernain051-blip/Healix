import { Router } from 'express';
import { z } from 'zod';
import multer from 'multer';
import { randomUUID } from 'crypto';
import path from 'path';
import { promises as fs } from 'fs';
import { prisma } from '../../../common/config/database';
import { asyncHandler } from '../../../common/middleware/asyncHandler';
import { AppError } from '../../../common/errors/AppError';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
}).single('file');

const directory = path.resolve(process.cwd(), 'private', 'doctor-assets');
const DOCTOR_REQUIRED_DOCS = ['DOCTOR_PMDC', 'CNIC_FRONT', 'CNIC_BACK', 'DEGREE'] as const;

const docTypeSchema = z.object({
  documentType: z.enum(['CNIC_FRONT', 'CNIC_BACK', 'DOCTOR_PMDC', 'DEGREE', 'BACKGROUND_CHECK']),
});

function extension(file?: Express.Multer.File): string {
  if (!file) throw new AppError('Choose a file to upload', 400);
  const b = file.buffer;
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return '.png';
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) return '.jpg';
  if (b.subarray(0, 5).toString() === '%PDF-') return '.pdf';
  throw new AppError('Select a PNG, JPEG or PDF document', 400);
}

function doctorOnly(req: any, _res: any, next: any) {
  if (req.user?.role !== 'DOCTOR' || !req.user?.doctor?.id) {
    return next(new AppError('Doctor account required', 403));
  }
  next();
}

function buildDoctorChecks(documents: any[]) {
  const checks: Record<string, any> = {};
  for (const type of DOCTOR_REQUIRED_DOCS) {
    checks[type] = { status: 'NOT_SUBMITTED' };
  }
  for (const doc of documents) {
    if (DOCTOR_REQUIRED_DOCS.includes(doc.documentType as any) && checks[doc.documentType]?.status === 'NOT_SUBMITTED') {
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

/** Doctor reads their own PMDC verification status, reasons, and uploaded documents */
router.get('/doctors/me/verification', doctorOnly, asyncHandler(async (req: any, res) => {
  const doctor = await prisma.doctor.findUnique({
    where: { id: req.user.doctor.id },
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
  if (!doctor) throw new AppError('Doctor profile not found', 404);

  res.json({
    success: true,
    data: {
      id: doctor.id,
      pmdcNumber: doctor.pmdcNumber,
      cnic: doctor.cnic,
      bio: doctor.bio,
      verificationStatus: doctor.verificationStatus,
      verificationApprovedAt: doctor.verificationApprovedAt,
      rejectionReason: doctor.rejectionReason,
      revocationReason: doctor.revocationReason,
      accountStatus: doctor.user.status,
      documents: doctor.user.documents,
      checks: buildDoctorChecks(doctor.user.documents),
    },
  });
}));

/** Doctor uploads a PMDC / CNIC / Degree file for initial verification or re-verification */
router.post('/doctors/me/verification/file', doctorOnly, upload, asyncHandler(async (req: any, res) => {
  const ext = extension(req.file);
  const parsed = docTypeSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError('Select a supported verification document type', 400);

  const doctorId = req.user.doctor.id;
  const userId = req.user.id;
  const name = randomUUID() + ext;
  const folder = path.join(directory, doctorId);
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, name), req.file!.buffer);
  const fileUrl = `${req.protocol}://${req.get('host')}/api/v1/doctors/${doctorId}/documents/${name}`;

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

/** Doctor (owner) or Admin views an uploaded private doctor verification document */
router.get('/doctors/:id/documents/:filename', asyncHandler(async (req: any, res) => {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(req.params.id)) {
    throw new AppError('Invalid doctor identifier', 400);
  }
  if (req.user?.role !== 'ADMIN' && req.user?.doctor?.id !== req.params.id) {
    throw new AppError('This doctor document belongs to another account', 403);
  }
  if (!/^[a-f0-9-]{36}\.(pdf|png|jpg)$/.test(req.params.filename)) {
    throw new AppError('Invalid document filename', 400);
  }
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(path.join(directory, req.params.id, req.params.filename));
}));

/** Doctor updates PMDC / Bio / Appeal note and submits for Admin re-verification */
router.post('/doctors/me/verification/resubmit', doctorOnly, asyncHandler(async (req: any, res) => {
  const input = z.object({
    pmdcNumber: z.string().trim().min(4, 'Enter a valid PMDC registration number').max(60).optional(),
    bio: z.string().trim().max(1000).optional(),
    note: z.string().trim().max(1000).optional(),
  }).safeParse(req.body ?? {});
  if (!input.success) throw new AppError(input.error.errors[0]?.message || 'Invalid verification input', 400);

  const doctor = await prisma.doctor.findUnique({ where: { id: req.user.doctor.id } });
  if (!doctor) throw new AppError('Doctor profile not found', 404);
  if (doctor.verificationStatus === 'VERIFIED') {
    throw new AppError('Your PMDC credentials are already verified', 400);
  }

  const { pmdcNumber, bio, note } = input.data;
  if (pmdcNumber && pmdcNumber !== doctor.pmdcNumber) {
    const duplicate = await prisma.doctor.findFirst({ where: { pmdcNumber, id: { not: doctor.id } } });
    if (duplicate) throw new AppError('This PMDC registration number is already linked to another doctor account', 409);
  }

  const reasonNote = note
    ? doctor.revocationReason
      ? `${doctor.revocationReason} | Re-submission note: ${note}`
      : `Re-submission note: ${note}`
    : doctor.revocationReason;

  const updated = await prisma.$transaction(async tx => {
    await tx.userDocument.updateMany({
      where: { userId: doctor.userId, status: 'REJECTED' },
      data: { status: 'PENDING', rejectionReason: null },
    });
    return tx.doctor.update({
      where: { id: doctor.id },
      data: {
        ...(pmdcNumber ? { pmdcNumber } : {}),
        ...(bio !== undefined ? { bio: bio || null } : {}),
        verificationStatus: 'PENDING',
        rejectionReason: null,
        ...(reasonNote !== undefined ? { revocationReason: reasonNote } : {}),
      },
    });
  });

  res.json({
    success: true,
    message: 'PMDC credentials submitted for administrator re-verification',
    data: updated,
  });
}));

export default router;
