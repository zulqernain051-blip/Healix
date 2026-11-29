import { Router } from 'express';
import { protect, restrictTo } from '../../../common/middleware/authMiddleware';
import * as ctrl from './admin.controller';
import { AmbulanceController } from '../../care/emergency/ambulance/ambulance.controller';
import operationsRouter from './admin-operations.routes';

const router = Router();

// All admin routes require authentication and ADMIN role
router.use(protect, restrictTo('ADMIN'));
router.use(operationsRouter);

// â”€â”€â”€ Stats â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.get('/stats', ctrl.getDashboardStats);

// ðŸ‘¤ User Management â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.post('/users/doctor', ctrl.createDoctor);
router.post('/users/paramedic', ctrl.createParamedic);
router.post('/users/invite', ctrl.inviteUser);
router.get('/invitations', ctrl.listInvitations);
router.post('/invitations/:id/replace', ctrl.replaceInvitation);
router.get('/users', ctrl.getUsers);
router.get('/users/:id', ctrl.getUserById);
router.put('/users/:id/status', ctrl.updateUserStatus);
router.delete('/users/:id', ctrl.deleteUser);

// â”€â”€â”€ Nurse Credentials â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.get('/nurses', ctrl.getAllNurses);
router.get('/nurses/pending', ctrl.getPendingNurses);
router.put('/nurses/:id/approve', ctrl.approveNurse);
router.put('/nurses/:id/reject', ctrl.rejectNurse);
router.put('/nurses/:id/revoke', ctrl.revokeNurse);

// â”€â”€â”€ Doctor Credentials â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.get('/doctors', ctrl.getAllDoctors);
router.get('/doctors/pending', ctrl.getPendingDoctors);
router.put('/doctors/:id/approve', ctrl.approveDoctor);
router.put('/doctors/:id/reject', ctrl.rejectDoctor);
router.put('/doctors/:id/revoke', ctrl.revokeDoctor);

// ─── Paramedic Credentials ──────────────────────────────────────────────────
router.get('/paramedics', ctrl.getAllParamedics);
router.get('/paramedics/pending', ctrl.getPendingParamedics);
router.put('/paramedics/:id/approve', ctrl.approveParamedic);
router.put('/paramedics/:id/reject', ctrl.rejectParamedic);
router.put('/paramedics/:id/revoke', ctrl.revokeParamedic);

// â”€â”€â”€ Marketplace â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.get('/marketplace/offers', ctrl.getOffers);
router.put('/marketplace/offers/:id/remove', ctrl.removeOffer);

// â”€â”€â”€ Platform Config â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.get('/config', ctrl.getConfig);
router.get('/config/feature-flags', ctrl.getFeatureFlags);
router.put('/config/:key', ctrl.updateConfig);

// â”€â”€â”€ Audit Logs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.get('/audit-logs', ctrl.getAuditLogs);
router.post('/audit-logs/export', ctrl.exportAuditLogs);



// ==========================================
// Clinical Case Management
// ==========================================
router.put('/cases/override-assignment', ctrl.overrideCaseAssignment);


router.get('/cases', ctrl.getClinicalCases);

// â”€â”€â”€ Care Operations â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.get('/care-requests', ctrl.getCareRequests);
router.get('/contracts', ctrl.getContracts);
router.get('/visits', ctrl.getVisits);

// â”€â”€â”€ Clinical Operations â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.get('/cases/unassigned', ctrl.getUnassignedCases);
router.get('/cases/assigned', ctrl.getAssignedCases);
router.get('/cases/high-risk', ctrl.getHighRiskCases);

// â”€â”€â”€ Emergency Center â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.get('/emergencies', ctrl.getEmergencies);
router.post('/emergencies/:id/assign-doctor', ctrl.assignEmergencyDoctor);
router.post('/emergencies/:id/assign-paramedic', ctrl.assignEmergencyParamedic);
router.post('/emergencies/:id/assign-ambulance', ctrl.assignEmergencyAmbulance);
router.put('/emergencies/:id/resolve', ctrl.resolveEmergency);
router.put('/emergencies/:id/escalate', ctrl.escalateEmergency);

// â”€â”€â”€ Healthcare Network â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.get('/hospitals', ctrl.getHospitals);
router.post('/hospitals', ctrl.createHospital);
router.put('/hospitals/:id', ctrl.updateHospital);
router.delete('/hospitals/:id', ctrl.deleteHospital);

// Ambulance Fleet Registry
router.get('/ambulances', AmbulanceController.getAmbulances);
router.post('/ambulances', AmbulanceController.createAmbulance);
router.get('/ambulances/:id', AmbulanceController.getAmbulanceById);
router.put('/ambulances/:id', AmbulanceController.updateAmbulance);
router.delete('/ambulances/:id', AmbulanceController.deleteAmbulance);

// â”€â”€â”€ Reviews / Moderation â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.get('/reviews', ctrl.getNurseReviews);
router.put('/reviews/:id/moderate', ctrl.moderateNurseReview);
router.delete('/reviews/:id', ctrl.deleteNurseReview);

export default router;

