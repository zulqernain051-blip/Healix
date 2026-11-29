import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../../common/config/database';
import { AppError } from '../../../common/errors/AppError';
import { asyncHandler } from '../../../common/middleware/asyncHandler';
import { distanceKm, firstKnownLocation } from '../emergency/distance';
import { EmergencyRepository } from '../emergency/emergency.repository';
import { NotificationService } from '../../communication/notification/notification.service';
import type { Prisma } from '@prisma/client';

const router = Router();
const recurrence = z.object({ frequency: z.enum(['DAILY', 'WEEKLY', 'BIWEEKLY']), additionalVisits: z.number().int().min(1).max(12), patientAgreed: z.literal(true) });
const affiliation = z.object({ hospitalId: z.string().min(1).nullable(), emergencyAvailable: z.boolean() });
const contactFields = { id: true, fullName: true, phone: true, role: true, status: true, deletedAt: true } as const;

router.put('/care-network/doctors/:doctorId', asyncHandler(async (req, res) => {
  if ((req as any).user.role !== 'ADMIN') throw new AppError('Administrator access is required.', 403);
  const parsed = affiliation.safeParse(req.body);
  if (!parsed.success || (parsed.data.emergencyAvailable && !parsed.data.hospitalId)) throw new AppError('Select a hospital before making a doctor available.', 400);
  if (parsed.data.hospitalId && !await prisma.hospital.findUnique({ where: { id: parsed.data.hospitalId } })) throw new AppError('Hospital not found.', 404);
  const doctor = await prisma.doctor.updateMany({ where: { id: req.params.doctorId, verificationStatus: 'VERIFIED', user: { status: 'ACTIVE', deletedAt: null } }, data: parsed.data });
  if (!doctor.count) throw new AppError('Verified, active doctor not found.', 404);
  res.json({ success: true, data: parsed.data });
}));

router.put('/care-network/availability', asyncHandler(async (req, res) => {
  const actor = (req as any).user;
  const input = z.object({ available: z.boolean() }).safeParse(req.body);
  if (!input.success) throw new AppError('Availability is required.', 400);
  if (actor.role !== 'DOCTOR' || actor.doctor?.verificationStatus !== 'VERIFIED') throw new AppError('A verified doctor is required.', 403);
  const changed = await prisma.doctor.updateMany({ where: { id: actor.doctor.id, ...(input.data.available ? { hospitalId: { not: null } } : {}) }, data: { emergencyAvailable: input.data.available } });
  if (!changed.count) throw new AppError('An administrator must associate your account with a hospital first.', 409);
  res.json({ success: true, data: input.data });
}));

async function activeVisit(visitId: string, actor: any) {
  if (actor.role !== 'NURSE' || actor.nurse?.verificationStatus !== 'VERIFIED') throw new AppError('A verified nurse is required.', 403);
  const visit = await prisma.visit.findFirst({ where: { id: visitId, nurseId: actor.nurse.id, status: 'IN_PROGRESS' }, include: {
    request: { include: { patient: { select: { userId: true, latitude: true, longitude: true } } } },
    verifications: { where: { method: 'GPS', result: true }, orderBy: { verifiedAt: 'desc' }, take: 1, select: { latitude: true, longitude: true } },
  } });
  if (!visit) throw new AppError('This action requires an in-progress visit assigned to you.', 403);
  return visit;
}

function pickupFor(visit: Awaited<ReturnType<typeof activeVisit>>) {
  const pickup = firstKnownLocation(visit.request, visit.verifications[0], visit.request.patient);
  if (!pickup) throw new AppError('This visit needs a pickup location before nearby care can be matched.', 409);
  return pickup;
}

router.get('/care-contacts', asyncHandler(async (req, res) => {
  const actor = (req as any).user;
  const where: Prisma.VisitWhereInput | undefined = actor.patient ? { request: { patientId: actor.patient.id } }
    : actor.nurse?.verificationStatus === 'VERIFIED' ? { nurseId: actor.nurse.id }
    : actor.doctor?.verificationStatus === 'VERIFIED' ? { OR: [{ doctorId: actor.doctor.id }, { consultingDoctorId: actor.doctor.id }, { caseAssignment: { doctorId: actor.doctor.id } }] } : undefined;
  if (!where) throw new AppError('Care contacts are available to patients and verified clinicians.', 403);
  const includeUser = { user: { select: contactFields } };
  const visits = await prisma.visit.findMany({ where: { ...where, status: { in: ['SCHEDULED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED'] } }, select: {
    request: { select: { patient: { select: includeUser } } }, nurse: { select: includeUser }, doctor: { select: includeUser }, consultingDoctor: { select: includeUser }, caseAssignment: { select: { doctor: { select: includeUser } } },
  } });
  const contracts = actor.patient || actor.nurse ? await prisma.contract.findMany({ where: { ...(actor.patient ? { patientId: actor.patient.id } : { nurseId: actor.nurse.id }), status: { in: ['ACTIVE', 'COMPLETED'] } }, select: { patient: { select: includeUser }, nurse: { select: includeUser } } }) : [];
  const people = [...visits.flatMap(visit => [visit.request.patient, visit.nurse, visit.doctor, visit.consultingDoctor, visit.caseAssignment?.doctor]), ...contracts.flatMap(contract => [contract.patient, contract.nurse])];
  const contacts = new Map<string, { id: string; fullName: string; phone: string; role: string }>();
  for (const entry of people) {
    if (entry?.user.id === actor.id || entry?.user.status !== 'ACTIVE' || entry.user.deletedAt || entry.user.role === actor.role) continue;
    const { id, fullName, phone, role } = entry.user;
    contacts.set(id, { id, fullName, phone, role });
  }
  res.json({ success: true, data: [...contacts.values()].sort((a, b) => a.fullName.localeCompare(b.fullName)) });
}));

router.post('/visits/:visitId/consult-doctor', asyncHandler(async (req, res) => {
  const actor = (req as any).user;
  const visit = await activeVisit(req.params.visitId, actor);
  const pickup = pickupFor(visit);
  const available = await prisma.doctor.findMany({ where: { emergencyAvailable: true, verificationStatus: 'VERIFIED', hospitalId: { not: null }, user: { status: 'ACTIVE', deletedAt: null, OR: [{ emailVerificationRequired: false }, { emailVerifiedAt: { not: null } }] } }, select: { id: true, user: { select: { id: true, fullName: true, phone: true } }, hospital: true } });
  const doctor = available.sort((a, b) => distanceKm(pickup, a.hospital!) - distanceKm(pickup, b.hospital!) || a.id.localeCompare(b.id))[0];
  if (!doctor || !doctor.hospital) throw new AppError('No verified hospital doctor is marked available right now.', 503);
  const [participantAId, participantBId] = [actor.id as string, doctor.user.id].sort();
  const result = await prisma.$transaction(async tx => {
    const changed = await tx.visit.updateMany({ where: { id: visit.id, nurseId: actor.nurse.id, status: 'IN_PROGRESS', OR: [{ consultingDoctorId: null }, { consultingDoctorId: { not: doctor.id } }] }, data: { consultingDoctorId: doctor.id } });
    const current = await tx.visit.findUniqueOrThrow({ where: { id: visit.id } });
    if (current.status !== 'IN_PROGRESS') throw new AppError('This visit has already closed.', 409);
    const thread = await tx.chatThread.upsert({ where: { participantAId_participantBId: { participantAId, participantBId } }, create: { participantAId, participantBId, type: 'NURSE_DOCTOR' }, update: { readOnly: false } });
    const [patientA, patientB] = [visit.request.patient.userId, doctor.user.id].sort();
    await tx.chatThread.upsert({ where: { participantAId_participantBId: { participantAId: patientA, participantBId: patientB } }, create: { participantAId: patientA, participantBId: patientB, type: 'PATIENT_DOCTOR' }, update: { readOnly: false } });
    return { threadId: thread.id, changed: !!changed.count };
  });
  if (result.changed) void NotificationService.dispatchNotification({ userId: doctor.user.id, category: 'EMERGENCY', title: 'Nurse consultation requested', body: 'An assigned visit nurse requested your input. Open Healix Messages to respond.', channel: 'PUSH' }).catch(() => {});
  res.json({ success: true, data: { threadId: result.threadId, doctor: doctor.user, hospital: doctor.hospital.name, distanceKm: distanceKm(pickup, doctor.hospital) } });
}));

router.post('/visits/:visitId/dispatch-ambulance', asyncHandler(async (req, res) => {
  const actor = (req as any).user;
  const visit = await activeVisit(req.params.visitId, actor);
  const pickup = pickupFor(visit);
  const hospitals = await prisma.hospital.findMany({ where: { capacityStatus: { in: ['AVAILABLE', 'LIMITED'] } } });
  const hospital = hospitals.sort((a, b) => distanceKm(pickup, a) - distanceKm(pickup, b) || a.id.localeCompare(b.id))[0];
  if (!hospital) throw new AppError('No destination is available in the Healix hospital network.', 503);
  const existing = await EmergencyRepository.findActiveDispatchForPatient(visit.request.patientId);
  const result = existing ?? (await EmergencyRepository.createEmergencyWorkflow({ patientId: visit.request.patientId, visitId: visit.id, doctorId: visit.consultingDoctorId || visit.doctorId, doctorUserId: actor.id, source: 'NURSE', pickup, hospitalId: hospital.id })).ambulanceDispatch;
  res.json({ success: true, data: { id: result.id, status: result.status } });
}));

router.put('/visits/:visitId/recurrence-plan', asyncHandler(async (req, res) => {
  const actor = (req as any).user;
  const visit = await activeVisit(req.params.visitId, actor);
  const plan = recurrence.safeParse(req.body);
  if (!plan.success) throw new AppError('Choose a frequency, 1–12 follow-up visits, and confirm the patient agreed.', 400);
  const doctorId = visit.consultingDoctorId || visit.doctorId;
  if (!doctorId) throw new AppError('Consult a doctor before recording a recurring plan.', 409);
  const { frequency, additionalVisits } = plan.data;
  const days = { DAILY: 1, WEEKLY: 7, BIWEEKLY: 14 }[frequency];
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM visits WHERE id = ${visit.id} FOR UPDATE`;
    const current = await tx.visit.findUniqueOrThrow({ where: { id: visit.id } });
    if (current.nurseId !== actor.nurse.id || current.status !== 'IN_PROGRESS') throw new AppError('This visit has already closed.', 409);
    const contract = await tx.contract.findFirst({ where: { careRequestId: visit.requestId, nurseId: actor.nurse.id, status: 'ACTIVE', nurseApproved: true, patientApproved: true } });
    if (!contract) throw new AppError('An active, approved contract is required for follow-up visits.', 409);
    const request = await tx.careRequest.findUniqueOrThrow({ where: { id: visit.requestId } });
    const startDate = current.agreedStartTime || current.startedAt || new Date();
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + days * additionalVisits);
    const pattern = await tx.recurringPattern.create({ data: { patientId: request.patientId, frequency, startDate, endDate, occurrencesRemaining: additionalVisits + 1 } });
    await tx.careRequest.update({ where: { id: request.id }, data: { scheduleType: 'RECURRING', recurringPatternId: pattern.id } });
    if (request.recurringPatternId) await tx.recurringPattern.deleteMany({ where: { id: request.recurringPatternId, careRequests: { none: {} } } });
    await tx.contractAuditLog.create({ data: { contractId: contract.id, action: 'RECURRENCE_PLANNED', actorId: actor.id, actorRole: 'NURSE', note: `${additionalVisits} follow-up visit(s), ${frequency.toLowerCase()}. Patient agreement recorded after discussion with doctor ${doctorId}.` } });
  });
  res.json({ success: true, data: plan.data });
}));

export default router;
