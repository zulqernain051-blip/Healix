import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { Role } from '@prisma/client';
import app from '../../src/app';
import { prisma } from '../../src/common/config/database';
import { qaToken } from './qa-session';
import { VisitRepository } from '../../src/domains/care/visit/visit.repository';
import { DispatchAssignmentWorker } from '../../src/domains/care/emergency/workers/dispatch-assignment.worker';

require('../dev/jest-isolation.cjs');

async function createUser(role: Role) {
  const id = randomUUID();
  return prisma.user.create({ data: {
    id, role, status: 'ACTIVE', fullName: `Coordination QA ${role}`, email: `${id}@healix-test.invalid`, phone: `qa-${id}`, passwordHash: randomUUID(),
    ...(role === 'PATIENT' ? { patient: { create: { cnic: id, latitude: 31.5, longitude: 74.3 } } } : {}),
    ...(role === 'NURSE' ? { nurse: { create: { cnic: id, pncNumber: id, verificationStatus: 'VERIFIED' } } } : {}),
    ...(role === 'DOCTOR' ? { doctor: { create: { cnic: id, pmdcNumber: id, verificationStatus: 'VERIFIED' } } } : {}),
    ...(role === 'PARAMEDIC' ? { paramedic: { create: { cnic: id, certificationNumber: id, verificationStatus: 'VERIFIED' } } } : {}),
    ...(role === 'ADMIN' ? { admin: { create: {} } } : {}),
  }, include: { patient: true, nurse: true, doctor: true, paramedic: true } });
}

async function main() {
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/v1`;
  async function call(actor: { id: string; role: Role }, method: string, route: string, data?: unknown, status = 200) {
    const response = await fetch(base + route, { method, headers: { authorization: `Bearer ${await qaToken(actor)}`, 'content-type': 'application/json' }, ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
    const json = await response.json();
    assert.equal(response.status, status, `${method} ${route}: ${json.message}`);
    return json.data;
  }

  try {
    const [patient, nurse, outsider, nearestDoctor, farDoctor, admin, paramedic] = await Promise.all((['PATIENT', 'NURSE', 'NURSE', 'DOCTOR', 'DOCTOR', 'ADMIN', 'PARAMEDIC'] as const).map(createUser));
    const [nearHospital, farHospital] = await Promise.all([31.51, 32.1].map((latitude, index) => prisma.hospital.create({ data: { latitude, longitude: 74.3, name: `Hospital ${index}`, capacityStatus: 'AVAILABLE', affordabilityTier: 'LOW' } })));
    await call(nurse, 'PUT', `/care-network/doctors/${nearestDoctor.doctor!.id}`, { hospitalId: nearHospital.id, emergencyAvailable: true }, 403);
    await call(admin, 'PUT', `/care-network/doctors/${nearestDoctor.doctor!.id}`, { hospitalId: nearHospital.id, emergencyAvailable: true });
    await call(admin, 'PUT', `/care-network/doctors/${farDoctor.doctor!.id}`, { hospitalId: farHospital.id, emergencyAvailable: true });
    await call(nearestDoctor, 'PUT', '/care-network/availability', { available: false });

    const createVisit = async () => {
      const request = await prisma.careRequest.create({ data: { patientId: patient.patient!.id, type: 'NURSE_VISIT', status: 'ASSIGNED' } });
      const contract = await prisma.contract.create({ data: { patientId: patient.patient!.id, nurseId: nurse.nurse!.id, careRequestId: request.id, price: 1000, scopeText: 'Isolated care visit', status: 'ACTIVE', nurseApproved: true, patientApproved: true, expiresAt: new Date(Date.now() + 60_000) } });
      const visit = await prisma.visit.create({ data: { requestId: request.id, sourceContractId: contract.id, nurseId: nurse.nurse!.id, status: 'IN_PROGRESS', startedAt: new Date() } });
      return { visit, contract };
    };
    const { visit, contract } = await createVisit();
    await prisma.patient.update({ where: { id: patient.patient!.id }, data: { latitude: null, longitude: null } });
    await prisma.visitVerification.create({ data: { visitId: visit.id, method: 'GPS', result: true, latitude: 31.5, longitude: 74.3 } });
    const path = `/visits/${visit.id}`;
    const plan = { frequency: 'WEEKLY', additionalVisits: 1, patientAgreed: true };
    assert.deepEqual((await call(patient, 'GET', '/care-contacts')).map((person: any) => person.id), [nurse.id]);
    await call(outsider, 'POST', `${path}/consult-doctor`, {}, 403);
    await call(nurse, 'PUT', `${path}/recurrence-plan`, plan, 409);
    assert.equal((await call(nurse, 'POST', `${path}/consult-doctor`, {})).doctor.id, farDoctor.id);
    await call(nearestDoctor, 'PUT', '/care-network/availability', { available: true });
    const consult = await call(nurse, 'POST', `${path}/consult-doctor`, {});
    assert.equal(consult.doctor.id, nearestDoctor.id);
    assert.equal(consult.hospital, nearHospital.name);
    assert.equal((await call(nurse, 'POST', `${path}/consult-doctor`, {})).threadId, consult.threadId);
    await call(nearestDoctor, 'POST', `/chat/threads/${consult.threadId}/messages`, { contentType: 'TEXT', contentUrlOrText: 'Isolated consultation reply' }, 201);
    assert.equal((await call(nurse, 'GET', `/chat/threads/${consult.threadId}/messages`)).messages[0].contentUrlOrText, 'Isolated consultation reply');
    assert.deepEqual(new Set((await call(nearestDoctor, 'GET', '/care-contacts')).map((person: any) => person.id)), new Set([nurse.id, patient.id]));
    assert((await call(patient, 'GET', '/care-contacts')).some((person: any) => person.id === nearestDoctor.id && person.phone === nearestDoctor.phone));
    assert.deepEqual(await call(outsider, 'GET', '/care-contacts'), []);

    const queued = await call(nurse, 'POST', `${path}/dispatch-ambulance`, {});
    assert.equal(queued.status, 'PENDING');
    assert.equal((await call(nurse, 'POST', `${path}/dispatch-ambulance`, {})).id, queued.id);
    const [farVehicle, nearVehicle] = await Promise.all([32, 31.51].map((latitude, i) => prisma.ambulance.create({ data: { latitude, longitude: 74.3, vehicleNumber: `QA-${i}`, plateNumber: `QA-${i}` } })));
    await DispatchAssignmentWorker.assignWaiting();
    const assigned = await prisma.ambulanceDispatch.findUniqueOrThrow({ where: { id: queued.id } });
    assert.equal(assigned.status, 'DISPATCHED');
    assert.equal(assigned.ambulanceId, nearVehicle.id);
    assert.equal(assigned.hospitalId, nearHospital.id);
    assert.equal(assigned.paramedicId, paramedic.paramedic!.id);
    assert.equal((await prisma.ambulance.findUniqueOrThrow({ where: { id: farVehicle.id } })).status, 'AVAILABLE');
    assert(await prisma.eventOutbox.findFirst({ where: { aggregateId: assigned.id, eventType: 'AMBULANCE_DISPATCHED' } }));
    await call(admin, 'PUT', `/dispatch/${assigned.id}/status`, { status: 'CANCELLED' });
    const immediate = await call(nurse, 'POST', `${path}/dispatch-ambulance`, {});
    assert.equal(immediate.status, 'DISPATCHED');
    assert.equal((await prisma.ambulanceDispatch.findUniqueOrThrow({ where: { id: immediate.id } })).ambulanceId, nearVehicle.id);

    await call(nurse, 'PUT', `${path}/recurrence-plan`, { ...plan, patientAgreed: false }, 400);
    await call(nurse, 'PUT', `${path}/recurrence-plan`, plan);
    await VisitRepository.completeVisit(visit.id);
    assert.equal((await prisma.contract.findUniqueOrThrow({ where: { id: contract.id } })).status, 'ACTIVE');
    const next = await prisma.visit.findFirstOrThrow({ where: { requestId: visit.requestId, status: 'SCHEDULED' } });
    assert.equal(next.sourceContractId, contract.id);
    await prisma.visit.update({ where: { id: next.id }, data: { status: 'IN_PROGRESS' } });
    await VisitRepository.completeVisit(next.id);
    assert.equal((await prisma.contract.findUniqueOrThrow({ where: { id: contract.id } })).status, 'COMPLETED');
    const single = await createVisit();
    await VisitRepository.completeVisit(single.visit.id);
    assert.equal((await prisma.contract.findUniqueOrThrow({ where: { id: single.contract.id } })).status, 'COMPLETED');
    console.log('PASS: isolated contract closure, recurring care, care contacts, doctor matching, and nearest ambulance assignment.');
  } finally {
    server.close();
    await prisma.$disconnect();
  }
}

void main().catch(error => { console.error(error); process.exitCode = 1; });
