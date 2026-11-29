import React, { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Button, Text } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS, SPACING } from '../../theme';
import { useAuthStore } from '../../store/auth';
import {
  useChatHistory,
  useChatSocket,
  useMarkMessagesAsRead,
  useSendMediaMessage,
  useSendMessage,
  useThreadParticipant,
} from '../../hooks/useMessages';
import { apiClient } from '../../api/client';
import { ChatBubble, messagePreview } from './ChatBubble';
import type { ChatMessage } from '../../api/messages.api';
import { ChatInput } from './ChatInput';
import { ChatContactProfileModal } from './ChatContactProfileModal';
import { KeyboardAvoidingChatWrapper } from './KeyboardAvoidingChatWrapper';
import { appAlert } from '../common/AppDialogs';

interface UnifiedChatScreenProps {
  enableEmergencyDispatch?: boolean;
}

/**
 * WhatsApp-inspired Clinical Chat Screen shared across Patient, Nurse, and Doctor portals.
 * - Top Blue Clinical Navy header sits cleanly below the Android clock & battery status bar.
 * - Tapping the contact avatar, name, or subtitle opens their full Care Contact Profile sheet.
 * - Input bar glides smoothly above the keyboard when focused and back down when closed.
 */
export const UnifiedChatScreen: React.FC<UnifiedChatScreenProps> = ({
  enableEmergencyDispatch = false,
}) => {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams();
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const { user } = useAuthStore();
  const myId = user?.id;

  const threadId = (params.threadId as string) || '';
  const contactName = (params.name as string) || 'Care Contact';
  const contactRole = (params.role as string) || 'Verified Staff';

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage>();
  useEffect(() => { setReplyTo(undefined); }, [threadId]);

  const history = useChatHistory(threadId);
  const nearBottom = useRef(true);
  const { data: participantData, isLoading: loadingProfile } = useThreadParticipant(threadId);
  const { mutateAsync: sendMessage, isPending: isSending } = useSendMessage();
  const { mutateAsync: sendMediaMessage, isPending: uploading } = useSendMediaMessage();
  const { mutate: markAsRead } = useMarkMessagesAsRead(threadId);
  const { typingUsers, sendTypingEvent } = useChatSocket(threadId);

  const resolvedParticipant = (participantData as any)?.data || participantData;
  const displayName = resolvedParticipant?.participant?.fullName || contactName;
  const displayRole = resolvedParticipant?.participant?.role || contactRole;
  const photoUrl = resolvedParticipant?.participant?.nurse?.photoUrl;
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((n: string) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  const messages = useMemo(() => {
    const all = (history.data?.pages || []).flatMap(page => page.messages);
    return [...new Map(all.map(message => [message.id, message])).values()].sort(
      (a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt) || a.id.localeCompare(b.id)
    );
  }, [history.data]);
  const newestMessageId = messages[messages.length - 1]?.id;
  const hasUnread = messages.some(message => message.senderId !== myId && message.status !== 'READ');

  const scrollToBottom = () => {
    requestAnimationFrame(() => scrollViewRef.current?.scrollToEnd({ animated: true }));
  };

  useEffect(() => {
    if (nearBottom.current) scrollToBottom();
  }, [newestMessageId, typingUsers.length]);

  useEffect(() => {
    if (threadId && myId && hasUnread) markAsRead();
  }, [hasUnread, newestMessageId, myId, threadId, markAsRead]);

  const handleSend = async (text: string, mediaPreview: any) => {
    if (mediaPreview?.uri) {
        await sendMediaMessage({
          threadId,
          uri: mediaPreview.uri,
          mimeType: mediaPreview.mimeType || 'application/octet-stream',
          filename: mediaPreview.name || 'upload.bin',
          durationMs: mediaPreview.durationMs,
          caption: text || undefined,
          replyToId: replyTo?.id,
        });
    } else {
        await sendMessage({
          threadId,
          contentType: 'TEXT',
          contentUrlOrText: text,
          replyToId: replyTo?.id,
        });
    }
    setReplyTo(undefined);
    scrollToBottom();
  };

  const handleRequestEmergency = () => {
    appAlert(
      'Request Emergency Dispatch',
      'Send an urgent emergency ambulance dispatch alert to the care team?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send Alert',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiClient.post(`/chat/threads/${threadId}/messages`, {
                contentType: 'EMERGENCY_REQUEST',
                contentUrlOrText: 'NURSE REQUESTED EMERGENCY DISPATCH',
              });
              appAlert('Dispatched', 'Emergency request posted to this clinical thread.');
            } catch (e: any) {
              appAlert('Error', e.message || 'Failed to send request');
            }
          },
        },
      ]
    );
  };

  const topPad =
    Platform.OS === 'web'
      ? SPACING.sm + 4
      : Math.max(insets.top, StatusBar.currentHeight ?? 24) + SPACING.xs;

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
      <StatusBar barStyle="light-content" />

      {/* WhatsApp-Style Top Blue Header sitting below status bar */}
      <LinearGradient
        colors={[COLORS.navyDark, COLORS.navy]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: topPad }]}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityLabel="Back to messages"
          hitSlop={10}
        >
          <Ionicons name="arrow-back" size={21} color={COLORS.headerText} />
        </TouchableOpacity>

        {/* Clickable Avatar + Name + Role -> Contact Profile Modal */}
        <TouchableOpacity
          style={styles.contactTrigger}
          activeOpacity={0.78}
          onPress={() => setShowProfileModal(true)}
          accessibilityLabel={`View ${displayName} profile`}
        >
          <View style={styles.avatarWrap}>
            {photoUrl ? (
              <Avatar.Image size={40} source={{ uri: photoUrl }} style={styles.avatarBg} />
            ) : (
              <Avatar.Text
                size={40}
                label={initials || 'HC'}
                style={styles.avatarBg}
                color={COLORS.headerText}
              />
            )}
            <View style={styles.onlineDot} />
          </View>

          <View style={styles.headerInfo}>
            <Text style={styles.headerName} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.headerStatus} numberOfLines={1}>
              {typingUsers.length > 0
                ? 'typing...'
                : `${displayRole} · Tap for profile info`}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.headerActions}>
          {enableEmergencyDispatch && (
            <TouchableOpacity
              onPress={handleRequestEmergency}
              style={styles.emergencyBtn}
              accessibilityLabel="Request emergency dispatch"
            >
              <Ionicons name="warning-outline" size={18} color={COLORS.headerText} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => setShowProfileModal(true)}
            style={styles.infoBtn}
            accessibilityLabel="Contact profile info"
          >
            <Ionicons name="information-circle-outline" size={20} color={COLORS.headerText} />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Keyboard-aware Body & Input */}
      <KeyboardAvoidingChatWrapper onKeyboardOpen={scrollToBottom}>
        <View style={styles.encryptionNotice}>
          <Ionicons name="lock-closed" size={11} color={COLORS.emerald} />
          <Text style={styles.encryptionText}>
            Care conversation · Tap the contact name for their profile
          </Text>
        </View>

        <ScrollView
          ref={scrollViewRef}
          style={styles.messagesList}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          maintainVisibleContentPosition={{ minIndexForVisible: 1 }}
          scrollEventThrottle={32}
          onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
            nearBottom.current = contentSize.height - layoutMeasurement.height - contentOffset.y < 100;
          }}
        >
          <View>
            {history.hasNextPage && (
              <Button mode="text" loading={history.isFetchingNextPage} disabled={history.isFetching}
                onPress={() => void history.fetchNextPage()}>
                {history.isFetchNextPageError ? 'Retry loading older messages' : 'Load older messages'}
              </Button>
            )}
            {history.isLoading && <Text style={styles.emptyText}>Loading messages…</Text>}
            {(history.error && !history.isFetchNextPageError || !threadId) && (
              <View style={styles.emptyCard}>
                <Text accessibilityRole="alert" style={styles.emptyText}>{history.error?.message || 'Conversation unavailable.'}</Text>
                {!!threadId && <Button onPress={() => void history.refetch()}>Retry</Button>}
              </View>
            )}
          </View>
          {messages.length === 0 && !history.isLoading && !history.error && !!threadId && (
            <View style={styles.emptyCard}>
              <Ionicons name="chatbubble-outline" size={30} color={COLORS.primaryText} />
              <Text style={styles.emptyTitle}>Start Conversation</Text>
              <Text style={styles.emptyText}>
                Send a message, photo, document, or voice note to {displayName}.
              </Text>
            </View>
          )}

          {messages.map((msg, index) => {
            const date = new Date(msg.sentAt);
            const day = date.toLocaleDateString();
            const previousDay = index > 0 ? new Date(messages[index - 1].sentAt).toLocaleDateString() : '';
            return <React.Fragment key={msg.id}>
              {day !== previousDay && <View style={styles.dateDivider}>
                <Text style={styles.dateText}>{day === new Date().toLocaleDateString()
                  ? 'Today' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
              </View>}
              <ChatBubble message={msg} isMe={msg.senderId === myId} onReply={setReplyTo} />
            </React.Fragment>;
          })}
        </ScrollView>

        {typingUsers.length > 0 && (
          <View style={styles.typingIndicatorContainer}>
            <Text style={styles.typingText}>{displayName} is typing...</Text>
          </View>
        )}

        <ChatInput
          key={threadId}
          onSend={handleSend}
          reply={replyTo ? { name: replyTo.senderId === myId ? 'yourself' : displayName, text: messagePreview(replyTo) } : undefined}
          onCancelReply={() => setReplyTo(undefined)}
          disabled={isSending || uploading || !threadId || (!history.data && !!history.error)}
          onTyping={sendTypingEvent}
          onFocusInput={scrollToBottom}
        />
      </KeyboardAvoidingChatWrapper>

      {/* Clickable Contact Profile Modal */}
      <ChatContactProfileModal
        visible={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        fallbackName={displayName}
        fallbackRole={displayRole}
        profileData={resolvedParticipant}
        loading={loadingProfile}
      />
    </SafeAreaView>
  );
};

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: COLORS.surface },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: SPACING.sm + 2,
      paddingBottom: SPACING.sm + 4,
      backgroundColor: COLORS.navyDark,
      gap: 6,
    },
    backBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    contactTrigger: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minWidth: 0,
    },
    avatarWrap: { position: 'relative' },
    avatarBg: {
      backgroundColor: COLORS.headerAvatarBg,
      borderWidth: 1.5,
      borderColor: COLORS.accentBlue,
    },
    onlineDot: {
      position: 'absolute',
      right: 0,
      bottom: 0,
      width: 11,
      height: 11,
      borderRadius: 5.5,
      backgroundColor: COLORS.emerald,
      borderWidth: 2,
      borderColor: COLORS.navyDark,
    },
    headerInfo: { flex: 1, minWidth: 0 },
    headerName: {
      color: COLORS.headerText,
      fontSize: 16,
      fontWeight: '800',
    },
    headerStatus: {
      color: COLORS.inverseMuted,
      fontSize: 11.5,
      fontWeight: '600',
      marginTop: 1,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    emergencyBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: COLORS.redFill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    infoBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: COLORS.headerAvatarBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    encryptionNotice: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      backgroundColor: COLORS.surfaceMuted,
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderBottomWidth: 1,
      borderBottomColor: COLORS.inputBorder,
    },
    encryptionText: {
      color: COLORS.textMuted,
      fontSize: 10.5,
      fontWeight: '600',
    },
    messagesList: { flex: 1, backgroundColor: COLORS.surface },
    dateDivider: { alignSelf: 'center', marginVertical: SPACING.md, paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs,
      borderRadius: RADIUS.sm, backgroundColor: COLORS.surfaceMuted, borderWidth: 1, borderColor: COLORS.inputBorder },
    dateText: { color: COLORS.textBody, fontSize: 12, fontWeight: '700' },
    messagesContent: { padding: SPACING.md, paddingBottom: 20, flexGrow: 1 },
    emptyCard: {
      marginTop: 48,
      alignSelf: 'center',
      backgroundColor: COLORS.surfaceCard,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      padding: SPACING.lg,
      alignItems: 'center',
      maxWidth: 300,
    },
    emptyTitle: {
      color: COLORS.textDark,
      fontSize: 15,
      fontWeight: '800',
      marginTop: 8,
    },
    emptyText: {
      color: COLORS.textBody,
      textAlign: 'center',
      marginTop: 4,
      fontSize: 12.5,
      lineHeight: 18,
    },
    typingIndicatorContainer: {
      paddingHorizontal: SPACING.md,
      paddingVertical: 6,
      backgroundColor: COLORS.surface,
    },
    typingText: {
      color: COLORS.emerald,
      fontSize: 12,
      fontStyle: 'italic',
      fontWeight: '600',
    },
  });
