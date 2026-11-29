import { prisma } from '../../../common/config/database';
import { Prisma } from '@prisma/client';

export class PatientRepository {
  static countActiveContracts(patientId: string) { return prisma.contract.count({ where: { patientId, status: 'ACTIVE' } }); }
  static async hasNurseHistoryAccess(patientId: string, nurseUserId: string) {
    return Boolean(await prisma.visit.findFirst({
      where: {
        request: { patientId },
        nurse: { userId: nurseUserId, verificationStatus: 'VERIFIED' },
        status: { in: ['SCHEDULED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED'] },
      },
      select: { id: true },
    }));
  }
  public static async hasCareRelationship(patientId: string, userId: string, role: string) {
    let relation: Prisma.PatientWhereInput;
    if (role === 'NURSE') {
      relation = { careRequests: { some: { visits: { some: { nurse: { userId } } } } } };
    } else if (role === 'DOCTOR') {
      const doctor = await prisma.doctor.findUnique({ where: { userId }, select: { id: true } });
      relation = { OR: [{ carePlans: { some: { doctor: { userId } } } }, { doctor_home_visits: { some: { doctors: { userId }, status: { in: ['SCHEDULED', 'EN_ROUTE', 'ARRIVED', 'COMPLETED'] } } } }, { emergencyEvents: { some: { assignedDoctorId: doctor?.id || '__none__', status: 'ACTIVE' } } }, { careRequests: { some: { visits: { some: { OR: [
        { doctor: { userId } },
        { caseAssignment: { doctor: { userId } } },
        { caseAssignment: { secondOpinions: { some: { consultedDoctor: { userId } } } } }
      ] } } } } }] };
    } else if (role === 'PARAMEDIC') {
      relation = { ambulanceDispatches: { some: { paramedic: { userId }, status: { in: ['PENDING', 'DISPATCHED', 'EN_ROUTE', 'ARRIVED'] } } } };
    } else {
      return false;
    }
    return (await prisma.patient.count({ where: { id: patientId, ...relation } })) > 0;
  }

  public static async findPatientByUserId(userId: string) {
    return prisma.patient.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            phone: true,
            fullName: true,
            role: true,
            status: true,
            createdAt: true
          }
        },
        emergencyContacts: true,
        caregiverLinks: true
      }
    });
  }

  public static async findUserByExactPhone(phones: string[]) {
    return prisma.user.findMany({
      where: {
        phone: {
          in: phones,
        },
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        role: true,
        status: true,
      },
      take: 1,
    });
  }

  public static async findPatientById(id: string) {
    return prisma.patient.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            phone: true,
            fullName: true,
            role: true,
            status: true,
            createdAt: true
          }
        },
        emergencyContacts: true,
        caregiverLinks: true
      }
    });
  }

  public static async updatePatientProfile(
    patientId: string,
    userId: string,
    patientData: {
      dob?: Date;
      gender?: string;
      address?: string;
      latitude?: number;
      longitude?: number;
      photoUrl?: string;
    },
    userData?: {
      fullName?: string;
    }
  ) {
    return prisma.$transaction(async (tx) => {
      // 1. Update User table details if supplied
      if (userData && Object.keys(userData).length > 0) {
        await tx.user.update({
          where: { id: userId },
          data: userData
        });
      }

      // 2. Update Patient table details
      const patient = await tx.patient.update({
        where: { id: patientId },
        data: patientData,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              phone: true,
              fullName: true,
              role: true,
              status: true,
              createdAt: true
            }
          },
          emergencyContacts: true
        }
      });

      return patient;
    });
  }

  public static async addEmergencyContact(
    patientId: string,
    data: { name: string; phone: string; relationship: string }
  ) {
    return prisma.emergencyContact.create({
      data: {
        patientId,
        ...data
      }
    });
  }

  public static async findEmergencyContactById(id: string) {
    return prisma.emergencyContact.findUnique({
      where: { id }
    });
  }

  public static async deleteEmergencyContact(id: string) {
    return prisma.emergencyContact.delete({
      where: { id }
    });
  }

  public static async getEmergencyContactsCount(patientId: string): Promise<number> {
    return prisma.emergencyContact.count({
      where: { patientId }
    });
  }

  public static async findDashboardSummary(patientId: string) {
    // TODO Phase 6: Replace with CQRS Read Model
    const activeRequestsCount = await prisma.careRequest.count({
      where: {
        patientId,
        status: { in: ['PENDING', 'ASSIGNED', 'IN_PROGRESS'] }
      }
    });

    const upcomingVisits = await prisma.visit.findMany({
      where: {
        request: { patientId },
        status: { in: ['SCHEDULED', 'IN_PROGRESS'] }
      },
      include: {
        request: true,
        nurse: {
          select: { user: { select: { fullName: true } } }
        },
        doctor: {
          select: { user: { select: { fullName: true } } }
        }
      },
      orderBy: { startedAt: 'asc' },
      take: 3
    });

    const severeAllergiesCount = await prisma.allergy.count({
      where: {
        patientId,
        severity: 'SEVERE'
      }
    });

    const latestRisk = await prisma.riskAssessment.findFirst({
      where: { patientId },
      orderBy: { assessedAt: 'desc' }
    });

    const pendingPayments = await prisma.payment.findMany({
      where: {
        request: { patientId },
        status: 'PENDING'
      }
    });

    const pendingPaymentsSum = pendingPayments.reduce((sum, p) => sum + p.amount, 0);

    return {
      activeRequestsCount,
      upcomingVisits,
      severeAllergiesCount,
      latestRisk,
      pendingPaymentsCount: pendingPayments.length,
      pendingPaymentsSum
    };
  }

  public static async findCaregiverLinks(patientId: string) {
    return prisma.caregiverLink.findMany({
      where: { patientId },
      include: {
        caregiver: {
          select: {
            fullName: true,
            email: true,
            phone: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }
}
