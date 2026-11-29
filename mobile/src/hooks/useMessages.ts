import { useEffect, useState } from 'react';
import { useQuery, useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { messagesApi, ChatMessage } from '../api/messages.api';
import { getSocket, initSocket } from '../services/socket';
import { useAuthStore } from '../store/auth';

type History = InfiniteData<Awaited<ReturnType<typeof messagesApi.getMessagesUrl>>>;
const historyKey = (threadId: string) => ['messages', 'history', threadId];

export function useConversations() {
  return useQuery({
    queryKey: ['messages', 'conversations'],
    queryFn: () => messagesApi.getConversations(),
  });
}

export function useChatHistory(threadId: string) {
  return useInfiniteQuery({
    queryKey: historyKey(threadId),
    queryFn: ({ pageParam }) => messagesApi.getMessagesUrl(threadId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: lastPage => lastPage.nextCursor || undefined,
    enabled: !!threadId,
  });
}

export function useThreadParticipant(threadId: string) {
  return useQuery({
    queryKey: ['messages', 'participant', threadId],
    queryFn: () => messagesApi.getThreadParticipant(threadId),
    enabled: !!threadId,
  });
}

export function useChatSocket(threadId: string) {
  const queryClient = useQueryClient();
  const { accessToken } = useAuthStore();
  const [typingUsers, setTypingUsers] = useState<string[]>([]);

  useEffect(() => {
    if (!accessToken || !threadId) return;
    const socket = initSocket(accessToken);

    socket.emit('join_thread', { threadId });

    const handleNewMessage = (msg: ChatMessage) => {
      if (msg.threadId !== threadId) return;
      queryClient.setQueryData<History>(historyKey(threadId), old => {
        if (!old?.pages[0] || old.pages.some(page => page.messages.some(message => message.id === msg.id))) return old;
        const [first, ...rest] = old.pages;
        return { ...old, pages: [{ ...first, messages: [msg, ...first.messages], total: first.total + 1 }, ...rest] };
      });
      void queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
      const { user } = useAuthStore.getState();
      if (user && msg.senderId !== user.id) socket.emit('message_delivered', { threadId, messageId: msg.id });
    };
    const handleDelivered = (data: { threadId: string; messageId: string }) => {
      if (data.threadId !== threadId) return;
      queryClient.setQueryData<History>(historyKey(threadId), old => old ? {
        ...old,
        pages: old.pages.map(page => ({
          ...page,
          messages: page.messages.map(message => message.id === data.messageId && message.status !== 'READ' ? { ...message, status: 'DELIVERED' } : message),
        })),
      } : old);
    };
    const handleRead = (data: { threadId: string }) => {
      if (data.threadId !== threadId) return;
      void queryClient.invalidateQueries({ queryKey: ['messages', 'history', threadId] });
      void queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
    };
    const handleTypingStart = (data: { threadId: string; userId: string }) => {
      if (data.threadId === threadId) setTypingUsers(prev => prev.includes(data.userId) ? prev : [...prev, data.userId]);
    };
    const handleTypingStop = (data: { threadId: string; userId: string }) => {
      if (data.threadId === threadId) setTypingUsers(prev => prev.filter(id => id !== data.userId));
    };
    const handleReconnect = () => {
      setTypingUsers([]);
      socket.emit('join_thread', { threadId });
      void queryClient.invalidateQueries({ queryKey: ['messages', 'history', threadId] });
    };

    socket.on('new_message', handleNewMessage);
    socket.on('message_delivered', handleDelivered);
    socket.on('message_read', handleRead);
    socket.on('user_typing', handleTypingStart);
    socket.on('user_stopped_typing', handleTypingStop);
    socket.on('connect', handleReconnect);

    return () => {
      socket.emit('leave_thread', { threadId });
      socket.off('new_message', handleNewMessage);
      socket.off('message_delivered', handleDelivered);
      socket.off('message_read', handleRead);
      socket.off('user_typing', handleTypingStart);
      socket.off('user_stopped_typing', handleTypingStop);
      socket.off('connect', handleReconnect);

    };
  }, [threadId, accessToken, queryClient]);

  const sendTypingEvent = (isTyping: boolean) => {
    const socket = getSocket();
    if (socket && socket.connected) {
      socket.emit(isTyping ? 'typing_start' : 'typing_stop', { threadId });
    }
  };

  return { typingUsers, sendTypingEvent };
}

export function useGetOrCreateThread() {
  return useMutation({
    mutationFn: (participantId: string) => messagesApi.getOrCreateThread(participantId),
  });
}

export function useSearchUserByPhone() {
  return useMutation({
    mutationFn: (phone: string) => messagesApi.searchUserByPhone(phone),
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Parameters<typeof messagesApi.sendMessage>[0]) =>
      messagesApi.sendMessage(data),
    onSuccess: (newMessage, variables) => {
      queryClient.invalidateQueries({ queryKey: historyKey(variables.threadId) });
      queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
    },
  });
}

export function useSendMediaMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { threadId: string; uri: string; mimeType: string; filename: string; replyToId?: string; durationMs?: number; caption?: string }) =>
      messagesApi.sendMediaMessage(data.threadId, data.uri, data.mimeType, data.filename, data.replyToId, data.durationMs, data.caption),
    onSuccess: (newMessage, variables) => {
      queryClient.invalidateQueries({ queryKey: historyKey(variables.threadId) });
      queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
    },
  });
}

export function useMarkMessagesAsRead(threadId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => messagesApi.markAsRead(threadId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
      queryClient.invalidateQueries({ queryKey: ['messages', 'history', threadId] });
    },
  });
}
