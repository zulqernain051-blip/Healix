import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../theme';
import { navigate } from '../../utils/navigation';
import {
  useConversations,
  useGetOrCreateThread,
  useSearchUserByPhone,
} from '../../hooks/useMessages';
import { ClinicalHeader } from '../common/ClinicalHeader';
import { appAlert } from '../common/AppDialogs';
import { KeyboardAvoidingChatWrapper } from './KeyboardAvoidingChatWrapper';

interface UnifiedMessagesScreenProps {
  chatRoute: '/(patient)/messages/chat' | '/(nurse)/messages/chat' | '/(doctor)/messages/chat';
  portalLabel: string;
}

function formatMessagePreview(latest?: any): string {
  if (!latest) return 'No messages yet';
  const type = String(latest.contentType || 'TEXT').toUpperCase();
  const raw = String(latest.contentUrlOrText || '');
  if (type === 'IMAGE') return '📷 Photo';
  if (type === 'AUDIO') return '🎤 Voice message';
  if (type === 'VIDEO') return '🎥 Video message';
  if (type === 'DOCUMENT' || type === 'FILE') return '📄 Document attachment';
  if (type === 'EMERGENCY_REQUEST') return '🚨 Emergency dispatch request';
  if (raw.startsWith('/uploads/')) return '📎 Attachment';
  return raw || 'New message';
}

/**
 * Unified WhatsApp-inspired Conversations Tab for Patient, Nurse, and Doctor portals.
 * Features Top Blue Clinical header below the system status bar, live search,
 * role badges, human-friendly media previews, and new phone lookup modal.
 */
export const UnifiedMessagesScreen: React.FC<UnifiedMessagesScreenProps> = ({
  chatRoute,
  portalLabel,
}) => {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const { data: conversations, isLoading, isRefetching, error, refetch } = useConversations();
  const [searchQuery, setSearchQuery] = useState('');

  // New Chat Modal States
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [phoneSearchQuery, setPhoneSearchQuery] = useState('');
  const [foundUsers, setFoundUsers] = useState<any[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const searchUserMutation = useSearchUserByPhone();
  const createThreadMutation = useGetOrCreateThread();

  const threads = Array.isArray(conversations)
    ? conversations
    : (conversations as any)?.data || [];

  const filteredConversations = threads.filter((c: any) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const nameMatch = c.otherParticipant?.name?.toLowerCase().includes(q);
    const roleMatch = c.otherParticipant?.role?.toLowerCase().includes(q);
    return nameMatch || roleMatch;
  });

  useEffect(() => {
    if (phoneSearchQuery.trim().length >= 10) {
      const delayDebounceFn = setTimeout(() => {
        handleSearchByPhone();
      }, 500);
      return () => clearTimeout(delayDebounceFn);
    } else {
      setFoundUsers([]);
      setHasSearched(false);
    }
  }, [phoneSearchQuery]);

  const handleSearchByPhone = () => {
    if (!phoneSearchQuery.trim()) return;
    setFoundUsers([]);
    setHasSearched(false);
    searchUserMutation.mutate(phoneSearchQuery, {
      onSuccess: (res) => {
        setHasSearched(true);
        const data = res?.data?.data || res?.data || res;
        if (Array.isArray(data)) setFoundUsers(data);
        else if (data) setFoundUsers([data]);
      },
      onError: () => {
        setHasSearched(true);
        setFoundUsers([]);
      },
    });
  };

  const handleStartChat = (targetUser: any) => {
    if (!targetUser) return;
    createThreadMutation.mutate(targetUser.id, {
      onSuccess: (res) => {
        const thread = res;
        setIsModalVisible(false);
        setPhoneSearchQuery('');
        setFoundUsers([]);
        setHasSearched(false);
        if (thread) {
          navigate(chatRoute, {
            threadId: thread.id,
            name: targetUser.fullName || targetUser.name,
            role: targetUser.role,
          });
        }
      },
      onError: (err: any) => {
        setIsModalVisible(false);
        const message = err?.message || 'Unable to start chat. Check connection.';
        const status = err?.statusCode || 500;
        if (status === 403 || status === 400) {
          appAlert('Communication Not Allowed', message);
        } else if (status === 401) {
          appAlert('Session Expired', 'Your session has expired. Please log out and sign in again.');
        } else {
          appAlert('Error', message);
        }
      },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
      <ClinicalHeader
        eyebrow={portalLabel}
        title="Messages"
        subtitle="Encrypted care team conversations"
        roundedBottom
      >
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={17} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search conversations or roles..."
            placeholderTextColor={COLORS.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {!!searchQuery && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={17} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </ClinicalHeader>

      <View style={styles.container}>
        <ScrollView
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={COLORS.primaryText}
              colors={[COLORS.navy]}
            />
          }
        >
          {error ? (
            <View style={styles.errorBox}>
              <Text accessibilityRole="alert" style={styles.errorText}>
                {(error as Error).message || 'Could not load conversations'}
              </Text>
              <TouchableOpacity onPress={() => void refetch()}>
                <Text style={styles.retryLink}>Tap to Retry</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {isLoading ? (
            <ActivityIndicator color={COLORS.navy} size="large" style={{ marginTop: 40 }} />
          ) : filteredConversations.length > 0 ? (
            filteredConversations.map((item: any) => {
              const name = item.otherParticipant?.name || 'Care Contact';
              const role = item.otherParticipant?.role || 'CARE TEAM';
              const initials = name
                .split(' ')
                .filter(Boolean)
                .map((n: string) => n[0])
                .join('')
                .substring(0, 2)
                .toUpperCase();

              return (
                <TouchableOpacity
                  key={item.threadId}
                  style={styles.conversationCard}
                  onPress={() =>
                    navigate(chatRoute, {
                      threadId: item.threadId,
                      name,
                      role,
                    })
                  }
                  activeOpacity={0.82}
                >
                  <Avatar.Text
                    size={48}
                    label={initials || 'HC'}
                    style={styles.avatarBg}
                    color={COLORS.headerText}
                  />
                  <View style={styles.chatInfo}>
                    <View style={styles.nameTimeRow}>
                      <Text style={styles.chatName} numberOfLines={1}>
                        {name}
                      </Text>
                      <Text style={styles.chatTime}>
                        {item.latestMessage?.sentAt
                          ? new Date(item.latestMessage.sentAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </Text>
                    </View>
                    <View style={styles.roleRow}>
                      <View style={styles.roleBadge}>
                        <Text style={styles.roleText}>{role}</Text>
                      </View>
                    </View>
                    <View style={styles.msgBadgeRow}>
                      <Text style={styles.lastMsg} numberOfLines={1}>
                        {formatMessagePreview(item.latestMessage)}
                      </Text>
                      {item.unreadCount > 0 && (
                        <View style={styles.unreadBadge}>
                          <Text style={styles.unreadBadgeText}>{item.unreadCount}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="chatbubbles-outline" size={34} color={COLORS.primaryText} />
              </View>
              <Text style={styles.emptyTitle}>No Conversations Yet</Text>
              <Text style={styles.emptySub}>
                Start a secure conversation with an assigned patient, nurse, or doctor using the + button.
              </Text>
            </View>
          )}
        </ScrollView>

        <TouchableOpacity
          style={styles.fab}
          onPress={() => setIsModalVisible(true)}
          activeOpacity={0.85}
          accessibilityLabel="New conversation"
        >
          <Ionicons name="chatbubble-ellipses-outline" size={24} color={COLORS.onAccent} />
        </TouchableOpacity>
      </View>

      {/* New Chat Modal */}
      <Modal
        visible={isModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => {
          setIsModalVisible(false);
          setFoundUsers([]);
          setPhoneSearchQuery('');
        }}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingChatWrapper style={{ justifyContent: 'flex-end' }}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>New Care Conversation</Text>
                <TouchableOpacity
                  onPress={() => {
                    setIsModalVisible(false);
                    setFoundUsers([]);
                    setHasSearched(false);
                    setPhoneSearchQuery('');
                  }}
                >
                  <Ionicons name="close" size={24} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={styles.modalLabel}>Find verified user by phone number</Text>
              <View style={styles.phoneSearchRow}>
                <TextInput
                  style={styles.phoneInput}
                  placeholder="e.g. 03001234567"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="phone-pad"
                  value={phoneSearchQuery}
                  onChangeText={(text) => {
                    setPhoneSearchQuery(text);
                    setHasSearched(false);
                  }}
                />
                <TouchableOpacity
                  style={styles.searchBtn}
                  onPress={handleSearchByPhone}
                  disabled={searchUserMutation.isPending || !phoneSearchQuery.trim()}
                >
                  {searchUserMutation.isPending ? (
                    <ActivityIndicator color={COLORS.onAccent} size="small" />
                  ) : (
                    <Text style={styles.searchBtnText}>Search</Text>
                  )}
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 260 }} keyboardShouldPersistTaps="handled">
                {foundUsers.map((found) => (
                  <View key={found.id} style={[styles.foundUserCard, { marginBottom: 10 }]}>
                    <Avatar.Text
                      size={44}
                      label={(found.fullName || found.name || 'U')
                        .split(' ')
                        .map((n: string) => n[0])
                        .join('')
                        .substring(0, 2)
                        .toUpperCase()}
                      style={styles.avatarBg}
                      color={COLORS.headerText}
                    />
                    <View style={styles.foundUserInfo}>
                      <Text style={styles.chatName}>{found.fullName || found.name}</Text>
                      <Text style={styles.roleText}>{found.role}</Text>
                      <Text style={{ color: COLORS.textMuted, fontSize: 11 }}>{found.phone}</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.startChatBtn}
                      onPress={() => handleStartChat(found)}
                      disabled={createThreadMutation.isPending}
                    >
                      {createThreadMutation.isPending ? (
                        <ActivityIndicator color={COLORS.onAccent} size="small" />
                      ) : (
                        <Text style={styles.startChatBtnText}>Message</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>

              {hasSearched && foundUsers.length === 0 && (
                <Text style={styles.errorText}>No users match this phone number.</Text>
              )}
            </View>
          </KeyboardAvoidingChatWrapper>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: COLORS.surface },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: COLORS.surfaceCard,
      borderRadius: RADIUS.round,
      paddingHorizontal: SPACING.md,
      paddingVertical: Platform.OS === 'ios' ? 9 : 5,
      gap: SPACING.sm,
    },
    searchInput: {
      flex: 1,
      color: COLORS.textDark,
      fontSize: 13.5,
      paddingVertical: 4,
    },
    container: { flex: 1 },
    listContainer: {
      padding: SPACING.lg,
      paddingBottom: 96,
      gap: SPACING.sm + 2,
    },
    errorBox: {
      backgroundColor: COLORS.redLight,
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: COLORS.red,
      alignItems: 'center',
      gap: 4,
    },
    retryLink: { color: COLORS.primaryText, fontWeight: '700', fontSize: 12.5 },
    conversationCard: {
      backgroundColor: COLORS.surfaceCard,
      borderRadius: RADIUS.lg,
      padding: SPACING.md,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
    },
    avatarBg: {
      backgroundColor: COLORS.navy,
      borderWidth: 1.5,
      borderColor: COLORS.accentBlue,
    },
    chatInfo: { marginLeft: SPACING.md, flex: 1 },
    nameTimeRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 8,
    },
    chatName: {
      color: COLORS.textDark,
      fontSize: 15,
      fontWeight: '700',
      flex: 1,
    },
    chatTime: { color: COLORS.textMuted, fontSize: 11, fontWeight: '600' },
    roleRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2, marginBottom: 4 },
    roleBadge: {
      backgroundColor: COLORS.blueLight,
      paddingHorizontal: 7,
      paddingVertical: 1,
      borderRadius: RADIUS.round,
    },
    roleText: { color: COLORS.primaryText, fontSize: 10, fontWeight: '800' },
    msgBadgeRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    lastMsg: {
      color: COLORS.textBody,
      fontSize: 12.5,
      flex: 1,
      marginRight: SPACING.xs,
    },
    unreadBadge: {
      backgroundColor: COLORS.emeraldFill,
      minWidth: 20,
      height: 20,
      paddingHorizontal: 6,
      borderRadius: 10,
      justifyContent: 'center',
      alignItems: 'center',
    },
    unreadBadgeText: { color: COLORS.onAccent, fontSize: 10.5, fontWeight: '800' },
    emptyState: { alignItems: 'center', paddingVertical: 56, paddingHorizontal: 20 },
    emptyIconCircle: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: COLORS.blueLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    emptyTitle: { color: COLORS.textDark, fontSize: 17, fontWeight: '800' },
    emptySub: {
      color: COLORS.textBody,
      fontSize: 13,
      textAlign: 'center',
      marginTop: 6,
      lineHeight: 19,
    },
    fab: {
      position: 'absolute',
      right: 20,
      bottom: 24,
      backgroundColor: COLORS.navy,
      width: 56,
      height: 56,
      borderRadius: 28,
      justifyContent: 'center',
      alignItems: 'center',
      elevation: 6,
      shadowColor: COLORS.shadow,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.25,
      shadowRadius: 6,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: COLORS.modalBackdrop,
      justifyContent: 'flex-end',
    },
    modalContent: {
      backgroundColor: COLORS.surfaceCard,
      borderTopLeftRadius: 0,
      borderTopRightRadius: 0,
      padding: SPACING.lg,
      paddingBottom: 24,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.md,
    },
    modalTitle: { color: COLORS.textDark, fontSize: 17, fontWeight: '800' },
    modalLabel: { color: COLORS.textBody, fontSize: 12.5, marginBottom: SPACING.sm },
    phoneSearchRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },
    phoneInput: {
      flex: 1,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      borderRadius: RADIUS.md,
      color: COLORS.textDark,
      paddingHorizontal: SPACING.md,
      paddingVertical: 11,
      fontSize: 14,
    },
    searchBtn: {
      backgroundColor: COLORS.navy,
      borderRadius: RADIUS.md,
      paddingHorizontal: SPACING.lg,
      justifyContent: 'center',
      alignItems: 'center',
    },
    searchBtnText: { color: COLORS.onAccent, fontWeight: '700', fontSize: 13.5 },
    foundUserCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: COLORS.surface,
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
    },
    foundUserInfo: { flex: 1, marginLeft: SPACING.md },
    startChatBtn: {
      backgroundColor: COLORS.emeraldFill,
      paddingHorizontal: SPACING.md,
      paddingVertical: 8,
      borderRadius: RADIUS.md,
    },
    startChatBtnText: { color: COLORS.onAccent, fontWeight: '700', fontSize: 12.5 },
    errorText: { color: COLORS.red, fontSize: 12.5, textAlign: 'center', fontWeight: '600' },
  });
