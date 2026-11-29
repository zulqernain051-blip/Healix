import { prisma } from '../../../common/config/database';
import { AppError } from '../../../common/errors/AppError';

const messageDetails = {
  sender: { select: { id: true, fullName: true, role: true } },
  replyTo: { select: {
    id: true, threadId: true, senderId: true, contentType: true, contentUrlOrText: true,
    sender: { select: { fullName: true } },
  } },
} as const;

export class ChatRepository {
  static findParticipantAttachment(threadId: string, messageId: string, userId: string) {
    return prisma.chatMessage.findFirst({
      where: {
        id: messageId,
        threadId,
        contentType: { in: ['IMAGE', 'AUDIO', 'VOICE', 'VIDEO', 'DOCUMENT', 'FILE'] },
        thread: { OR: [{ participantAId: userId }, { participantBId: userId }] },
      },
      select: { contentUrlOrText: true, fileMetadata: true },
    });
  }

  static async createAiChatMessage(patientId: string, sender: string, messageText: string, severityFlag: boolean) {
    return prisma.aiChatMessage.create({
      data: {
        patientId,
        sender,
        messageText,
        severityFlag,
      },
    });
  }

  static async findAiChatHistory(patientId: string) {
    return prisma.aiChatMessage.findMany({
      where: { patientId },
      orderBy: { createdAt: 'asc' },
    });
  }

    static async findThreadsForUser(userId: string) {
    return prisma.chatThread.findMany({
      where: {
        OR: [{ participantAId: userId }, { participantBId: userId }],
      },
      include: {
        participantA: { select: { id: true, fullName: true, role: true } },
        participantB: { select: { id: true, fullName: true, role: true } },
        messages: {
          orderBy: { sentAt: 'desc' },
          take: 1,
        },
        _count: {
          select: {
            messages: {
              where: {
                senderId: { not: userId },
                status: { not: 'READ' },
              },
            },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  static async findChatThread(id: string) {
    return prisma.chatThread.findUnique({
      where: { id },
      include: {
        participantA: { select: { id: true, fullName: true, role: true } },
        participantB: { select: { id: true, fullName: true, role: true } },
      },
    });
  }

  static async findThreadParticipantDetails(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        role: true,
        phone: true,
        email: true,
        status: true,
        createdAt: true,
        nurse: {
          select: {
            id: true,
            pncNumber: true,
            verificationStatus: true,
            experience: true,
            bio: true,
            photoUrl: true,
            available: true,
            specializations: {
              select: {
                id: true,
                specialization: true,
                certified: true,
              },
            },
          },
        },
        doctor: {
          select: {
            id: true,
            pmdcNumber: true,
            verificationStatus: true,
            emergencyAvailable: true,
            isProfessional: true,
            bio: true,
          },
        },
        patient: {
          select: {
            id: true,
            city: true,
            gender: true,
            photoUrl: true,
          },
        },
      },
    });
  }

  static async findChatThreadBetweenParticipants(p1Id: string, p2Id: string, type?: string) {
    const [pAId, pBId] = p1Id < p2Id ? [p1Id, p2Id] : [p2Id, p1Id];
    const where: any = {
      participantAId: pAId,
      participantBId: pBId,
    };
    if (type) where.type = type;
    return prisma.chatThread.findFirst({ where });
  }

  static async createChatThread(type: string, p1Id: string, p2Id: string, caseAssignmentId?: string) {
    const [participantAId, participantBId] = p1Id < p2Id ? [p1Id, p2Id] : [p2Id, p1Id];
    return prisma.chatThread.create({
      data: {
        type,
        participantAId,
        participantBId,
        caseAssignmentId,
      },
    });
  }

  static async createChatMessage(
    threadId: string, 
    senderId: string, 
    contentType: string, 
    contentUrlOrText: string,
    replyToId?: string,
    fileMetadata?: any
  ) {
    return prisma.$transaction(async tx => {
      if (replyToId && !await tx.chatMessage.findFirst({ where: { id: replyToId, threadId }, select: { id: true } })) {
        throw new AppError('The message you are replying to is unavailable in this conversation.', 400);
      }
      const message = await tx.chatMessage.create({
        data: { threadId, senderId, contentType, contentUrlOrText, replyToId, fileMetadata },
        include: messageDetails,
      });
      await tx.chatThread.update({ where: { id: threadId }, data: { updatedAt: message.sentAt } });
      return message;
    });
  }

  static async findChatMessages(threadId: string, page: number = 1, limit: number = 30, before?: string) {
    const skip = (page - 1) * limit;
    const anchor = before && await prisma.chatMessage.findFirst({ where: { id: before, threadId }, select: { id: true, sentAt: true } });
    if (before && !anchor) return { messages: [], page, limit, total: 0, hasMore: false, nextCursor: null };
    const [messages, total] = await Promise.all([
      prisma.chatMessage.findMany({
        where: { threadId, ...(anchor ? { OR: [
          { sentAt: { lt: anchor.sentAt } }, { sentAt: anchor.sentAt, id: { lt: anchor.id } },
        ] } : {}) },
        include: messageDetails,
        orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
        skip: anchor ? 0 : skip,
        take: limit + 1,
      }),
      prisma.chatMessage.count({ where: { threadId } }),
    ]);

    const hasMore = messages.length > limit;
    const items = messages.slice(0, limit).map(message => ({
      ...message,
      replyTo: message.replyTo?.threadId === threadId ? message.replyTo : null,
    }));
    return {
      messages: items,
      page,
      limit,
      total,
      hasMore,
      nextCursor: hasMore ? items[items.length - 1].id : null,
    };
  }

  static async markMessagesAsRead(threadId: string, userId: string) {
    return prisma.chatMessage.updateMany({
      where: {
        threadId,
        senderId: { not: userId },
        status: { not: 'READ' },
      },
      data: {
        status: 'READ',
        readAt: new Date(),
      },
    });
  }

  static async markMessageDelivered(messageId: string, userId: string, threadId: string) {
    const result = await prisma.chatMessage.updateMany({
      where: { id: messageId, threadId, senderId: { not: userId }, status: 'SENT',
        thread: { OR: [{ participantAId: userId }, { participantBId: userId }] } },
      data: { status: 'DELIVERED' }
    });
    return result.count > 0;
  }

  static async updateThreadFollowUp(threadId: string, doctorFollowUp: boolean) {
    return prisma.chatThread.update({
      where: { id: threadId },
      data: { doctorFollowUp },
    });
  }

  static async findActiveDisputeCase(patientId: string) {
    return prisma.disputeCase.findFirst({
      where: { patientId, status: 'ACTIVE' },
    });
  }

  static async createDisputeCase(patientId: string, status: string = 'ACTIVE') {
    return prisma.disputeCase.create({
      data: { patientId, status },
    });
  }

  static async createEmergencyEvent(patientId: string, visitId: string | null, source: string, severity: string) {
    return prisma.emergencyEvent.create({
      data: {
        patientId,
        visitId,
        source,
        severity,
      },
    });
  }

  static async findActiveOrRecentContract(patientId: string, nurseId: string) {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    return prisma.contract.findFirst({
      where: {
        patientId,
        nurseId,
        OR: [
          { status: 'ACTIVE' },
          {
            status: 'COMPLETED',
            updatedAt: { gte: sevenDaysAgo },
          },
        ],
      },
    });
  }

  static async findActiveOrRecentVisit(patientId: string, nurseId: string) {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    return prisma.visit.findFirst({
      where: {
        nurseId,
        request: { patientId },
        OR: [
          { status: { in: ['ACCEPTED', 'IN_PROGRESS'] } },
          {
            status: 'COMPLETED',
            completedAt: { gte: sevenDaysAgo },
          },
        ],
      },
    });
  }

  static async findActiveCaseOrPlan(patientUserId: string, doctorUserId: string) {
    // Check if there is an active case assignment for a visit involving the patient and doctor
    const assignment = await prisma.caseAssignment.findFirst({
      where: {
        status: { in: ['ASSIGNED', 'IN_REVIEW'] },
        doctor: { userId: doctorUserId },
        visit: { request: { patient: { userId: patientUserId } } },
      },
    });
    return assignment ?? prisma.visit.findFirst({ where: { status: { in: ['SCHEDULED', 'ACCEPTED', 'IN_PROGRESS'] }, request: { patient: { userId: patientUserId } }, OR: [{ doctor: { userId: doctorUserId } }, { consultingDoctor: { userId: doctorUserId } }] } });
  }

  static async findConsolidatedHistory(patientId: string) {
    // Find patient's user id
    const patient = await prisma.patient.findUnique({
      where: { id: patientId },
      select: { userId: true },
    });
    if (!patient) return { aiLogs: [], threadLogs: [] };

    const aiLogs = await prisma.aiChatMessage.findMany({
      where: { patientId },
      orderBy: { createdAt: 'desc' },
    });

    const threadLogs = await prisma.chatMessage.findMany({
      where: {
        thread: {
          OR: [
            { participantAId: patient.userId },
            { participantBId: patient.userId },
          ],
        },
      },
      include: {
        thread: true,
        sender: { select: { fullName: true, role: true } },
      },
      orderBy: { sentAt: 'desc' },
    });

    return { aiLogs, threadLogs };
  }

  static async findPatientUserId(patientId: string): Promise<string | null> {
    const p = await prisma.patient.findUnique({
      where: { id: patientId },
      select: { userId: true },
    });
    return p?.userId || null;
  }

  static async searchClinicalKnowledge(words: string[]) {
    const conditions = words.map(w => ({ content: { contains: w, mode: 'insensitive' as const } }));
    return prisma.clinicalKnowledgeEntry.findMany({
      where: { OR: conditions },
      take: 1
    });
  }

  static async findPatientUser(userIds: string[]) {
    return prisma.user.findFirst({
      where: { id: { in: userIds }, role: 'PATIENT' },
      include: { patient: true }
    });
  }

  static async findNurseUser(userIds: string[]) {
    return prisma.user.findFirst({
      where: { id: { in: userIds }, role: 'NURSE' },
      include: { nurse: true }
    });
  }

  static async findDoctorUser(userIds: string[]) {
    return prisma.user.findFirst({
      where: { id: { in: userIds }, role: 'DOCTOR' }
    });
  }

  static async createAdminAuditLog(data: any) {
    return prisma.adminAuditLog.create({ data });
  }

  static async findUserById(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      include: {
        patient: true,
        nurse: true,
        doctor: true,
        paramedic: true,
      },
    });
  }

  static async findActiveNurseDoctorCase(nurseId: string, doctorId: string) {
    return prisma.caseAssignment.findFirst({
      where: {
        status: { in: ['ASSIGNED', 'IN_REVIEW'] },
        doctor: { id: doctorId },
        visit: { nurseId },
      },
    });
  }

  static async findActiveNurseDoctorVisit(nurseId: string, doctorId: string) {
    return prisma.visit.findFirst({ where: { nurseId, status: { in: ['SCHEDULED', 'ACCEPTED', 'IN_PROGRESS'] }, OR: [{ doctorId }, { consultingDoctorId: doctorId }] }, select: { id: true } });
  }

}
