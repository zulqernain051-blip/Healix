import { Router } from 'express';
import { protect } from '../../../common/middleware/authMiddleware';
import { ChatController } from './chat.controller';
import { asyncHandler } from '../../../common/middleware/asyncHandler';
import { AppError } from '../../../common/errors/AppError';
import { ChatService } from './chat.service';
import { CHAT_UPLOADS_DIR } from './chat.upload';

const router = Router();

router.use(protect);

// AI Symptom Chat Assistant
router.post('/chat/ai/:patientId/messages', ChatController.sendAiMessage);
router.get('/chat/ai/:patientId/messages', ChatController.getAiChatHistory);

// Secure Peer Threads
router.get('/chat/threads', ChatController.getUserConversations);
router.post('/chat/threads', ChatController.getOrCreateThread);
router.post('/chat/threads/:threadId/messages', ChatController.sendPeerMessage);

import { chatUploadMiddleware } from './chat.upload';
router.post(
  '/chat/threads/:threadId/messages/media', 
  chatUploadMiddleware.single('file'), 
  ChatController.sendMediaMessage
);

router.get('/chat/threads/:threadId/messages', ChatController.getThreadMessages);
router.get('/chat/threads/:threadId/messages/:messageId/attachment', asyncHandler(async (req, res, next) => {
  const attachment = await ChatService.getParticipantAttachment(req.params.threadId, req.params.messageId, (req as any).user.id);
  res.setHeader('Cache-Control', 'private, no-store');
  res.type(attachment.contentType);
  res.sendFile(attachment.filename, { root: CHAT_UPLOADS_DIR, cacheControl: false }, error => {
    if (error && !res.headersSent) next(new AppError('Attachment unavailable', 404));
    else if (error) next(error);
  });
}));
router.get('/chat/threads/:threadId/participant', ChatController.getThreadParticipantProfile);
router.put('/chat/threads/:threadId/messages/read', ChatController.markMessagesAsRead);
router.put('/chat/threads/:threadId/follow-up', ChatController.toggleThreadFollowUp);

// Consolidated Patient Chat History
router.get('/patients/:id/communication-history', ChatController.getConsolidatedHistory);

export default router;
