import { apiClient } from './client';
import { appendMultipartFile } from '../utils/multipartForm';

export interface ChatMessage {
  id: string;
  threadId: string;
  senderId: string;
  contentType: string;
  contentUrlOrText: string;
  status: string;
  sentAt: string;
  fileMetadata?: { originalName?: string; mimeType?: string; size?: number; durationMs?: number; caption?: string } | null;
  readAt?: string;
  sender: {
    id: string;
    fullName: string;
    role: string;
  };
  replyTo?: {
    id: string; senderId: string; contentType: string; contentUrlOrText: string;
    sender: { fullName: string };
  } | null;
}

export interface ThreadConversation {
  threadId: string;
  type: string;
  readOnly: boolean;
  updatedAt: string;
  unreadCount: number;
  otherParticipant: {
    id: string;
    name: string;
    role: string;
  };
  latestMessage?: ChatMessage;
}

export interface PaginatedMessages {
  messages: ChatMessage[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
  nextCursor?: string | null;
}

export interface ThreadParticipantProfile {
  threadId: string;
  threadType: string;
  participant: {
    id: string;
    fullName: string;
    role: string;
    phone?: string;
    email?: string;
    status?: string;
    createdAt?: string;
    nurse?: {
      id: string;
      pncNumber?: string;
      verificationStatus?: string;
      experience?: number | string;
      bio?: string;
      photoUrl?: string;
      available?: boolean;
      specializations?: Array<{ id: string; specialization: string; certified?: boolean }>;
    } | null;
    doctor?: {
      id: string;
      pmdcNumber?: string;
      verificationStatus?: string;
      emergencyAvailable?: boolean;
      isProfessional?: boolean;
      bio?: string;
    } | null;
    patient?: {
      id: string;
      city?: string;
      gender?: string;
      photoUrl?: string;
    } | null;
  };
}

export const messagesApi = {
  getAiChatHistory: (patientId: string) => apiClient.get<any>(`/chat/ai/${patientId}/messages`),
  sendAiMessage: (patientId: string, messageText: string) => apiClient.post<any>(`/chat/ai/${patientId}/messages`, { messageText }),
  getConversations: () => 
    apiClient.get<ThreadConversation[]>(`/chat/threads`),

  searchUserByPhone: (phone: string) => 
    apiClient.get<any>(`/patients/users/search-phone?phone=${encodeURIComponent(phone)}`),

  getOrCreateThread: (participantId: string) => 
    apiClient.post<any>(`/chat/threads`, { participantId }),
  
  getMessagesUrl: (threadId: string, before?: string) =>
    apiClient.get<PaginatedMessages>(`/chat/threads/${threadId}/messages${before ? '?before=' + encodeURIComponent(before) : ''}`),

  getThreadParticipant: (threadId: string) =>
    apiClient.get<ThreadParticipantProfile>(`/chat/threads/${threadId}/participant`),

  sendMessage: async (data: { threadId: string; contentType: 'TEXT' | 'IMAGE' | 'FILE' | 'VIDEO' | 'DOCUMENT'; contentUrlOrText: string; replyToId?: string }): Promise<ChatMessage> => {
    const response = await apiClient.post(`/chat/threads/${data.threadId}/messages`, data);
    return response;
  },

  sendMediaMessage: async (threadId: string, uri: string, mimeType: string, filename: string, replyToId?: string, durationMs?: number, caption?: string): Promise<ChatMessage> => {
    const formData = new FormData();
    await appendMultipartFile(formData, 'file', { uri, name: filename, mimeType }, filename);

    if (replyToId) {
      formData.append('replyToId', replyToId);
    }

    if (durationMs !== undefined) {
      formData.append('durationMs', durationMs.toString());
    }
    if (caption) formData.append('caption', caption);

    const response = await apiClient.post(`/chat/threads/${threadId}/messages/media`, formData);
    return response;
  },

  markAsRead: async (threadId: string): Promise<void> => {
    await apiClient.put<{ updatedCount: number }>(`/chat/threads/${threadId}/messages/read`, {});
  },
};
