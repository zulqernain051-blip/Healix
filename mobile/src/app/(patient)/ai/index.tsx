import { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, useThemeValue } from '../../../theme/ThemeProvider';
import type { ThemeColors } from '../../../theme';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../../theme';
import { navigate } from '../../../utils/navigation';
import { useAuthStore } from '../../../store/auth';
import { messagesApi } from '../../../api/messages.api';
import { clinicalApi } from '../../../api/clinical.api';
import { AIChatBubble } from '../../../components/patient/AIChatBubble';
import { ClinicalHeader } from '../../../components/common/ClinicalHeader';
import { KeyboardAvoidingChatWrapper } from '../../../components/chat/KeyboardAvoidingChatWrapper';
import { appAlert } from '../../../components/common/AppDialogs';

interface MessageItem {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: string;
  isEmergencyAlert?: boolean;
}

export default function AIAssistantScreen() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const { user, accessToken } = useAuthStore();
  const firstName = user?.fullName ? user.fullName.split(' ')[0] : 'Patient';
  const isNurse = user?.role === 'NURSE';

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [hasEmergencyTriggered, setHasEmergencyTriggered] = useState(false);
  const [messages, setMessages] = useState<MessageItem[]>([
    {
      id: '1',
      text: isNurse
        ? `Hello ${firstName}! Ask me clinical triage protocols, vitals thresholds, or care guidelines.`
        : `Hello ${firstName}! 👋 I am Healix AI Assistant. How can I help answer your health questions or symptom queries today?`,
      isUser: false,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const suggestedPrompts = isNurse
    ? [
        'Protocol for acute chest pain and low SpO2',
        'Adult hypertension home care escalation thresholds',
        'Post-operative wound infection red flags',
        'Hypoglycemia immediate nursing intervention',
      ]
    : [
        'How can I control high blood pressure?',
        'What symptoms should I monitor for flu?',
        'Tips for improving sleep quality',
        'When should I request a home nurse visit?',
      ];

  const isAcuteDeterioration = (query: string): boolean => {
    const lower = query.toLowerCase();
    const keywords = [
      'chest pain',
      'shortness of breath',
      "can't breathe",
      'unconscious',
      'loss of consciousness',
      'stroke',
      'severe bleeding',
      'heart attack',
      'fainted',
      'paralysis',
    ];
    return keywords.some((kw) => lower.includes(kw));
  };

  const scrollToBottom = () => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
  };

  const handleSend = async (queryText?: string) => {
    const promptToSend = (queryText ?? input).trim();
    if (!promptToSend || loading) return;

    const userMsg: MessageItem = {
      id: String(Date.now()),
      text: promptToSend,
      isUser: true,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    scrollToBottom();

    if (isAcuteDeterioration(promptToSend)) {
      setHasEmergencyTriggered(true);
    }

    setLoading(true);

    try {
      let aiMsgText = '';
      if (accessToken && user?.patientId) {
        const res: any = await messagesApi.sendAiMessage(user.patientId, promptToSend);
        aiMsgText =
          res?.messageText ||
          res?.data?.messageText ||
          res?.reply ||
          res?.message ||
          'Clinical guidance analyzed. Please consult a doctor or nurse if symptoms persist.';
      } else if (accessToken) {
        const kb: any = await clinicalApi.queryClinicalKnowledge(promptToSend);
        const items = kb?.results || kb?.entries || kb?.data || [];
        if (Array.isArray(items) && items.length > 0) {
          aiMsgText = items
            .slice(0, 2)
            .map((entry: any) => `• ${entry.topic || 'Guideline'}: ${entry.content}`)
            .join('\n\n');
        } else {
          aiMsgText =
            kb?.answer ||
            kb?.summary ||
            'Reviewed clinical knowledge index. Escalate immediately to the on-call physician if SpO2 < 92%, Systolic BP > 180 mmHg, or chest pain is present.';
        }
      } else {
        aiMsgText =
          'Healix AI recommends scheduling a clinical consultation or reviewing your latest vitals trends on your dashboard for personalized guidance.';
      }

      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          text: aiMsgText,
          isUser: false,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isEmergencyAlert: isAcuteDeterioration(promptToSend),
        },
      ]);
      scrollToBottom();
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          text: 'Unable to reach the clinical AI knowledge service right now. Please try again shortly or escalate to your care team.',
          isUser: false,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerEmergencySos = () => {
    if (isNurse) {
      navigate('/(nurse)/(tabs)/visits');
    } else {
      appAlert(
        'Emergency Triage Ready',
        'Open Emergency Transport & SOS Tracking to dispatch urgent assistance?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Emergency', onPress: () => navigate('/(patient)/emergency') },
        ]
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
      <ClinicalHeader
        showBack
        eyebrow="CLINICAL KNOWLEDGE RAG"
        title="Healix AI Assistant"
        subtitle="Symptom education &amp; acute escalation screening"
      />

      <KeyboardAvoidingChatWrapper onKeyboardOpen={scrollToBottom}>
        <View style={styles.container}>
          {hasEmergencyTriggered && (
            <View style={styles.emergencyBanner}>
              <Text style={styles.emergencyBannerTitle}>🚨 Acute Deterioration Flagged</Text>
              <Text style={styles.emergencyBannerSub}>
                Severe symptom keywords detected. Do not wait on chat—open Emergency Transport immediately.
              </Text>
              <Button
                mode="contained"
                buttonColor={COLORS.redFill}
                textColor={COLORS.onAccent}
                onPress={handleTriggerEmergencySos}
                style={{ marginTop: 8, borderRadius: RADIUS.md }}
                labelStyle={{ fontWeight: '800' }}
              >
                Open Emergency Dispatch
              </Button>
            </View>
          )}

          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={scrollToBottom}
          >
            {messages.map((msg) => (
              <View key={msg.id} style={{ marginBottom: 8 }}>
                {msg.isEmergencyAlert ? (
                  <View style={styles.alertBubble}>
                    <Text style={styles.alertBubbleText}>{msg.text}</Text>
                    <Text style={styles.alertTime}>{msg.timestamp}</Text>
                  </View>
                ) : (
                  <AIChatBubble message={msg.text} isUser={msg.isUser} timestamp={msg.timestamp} />
                )}
              </View>
            ))}

            {loading && (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={COLORS.emerald} />
                <Text style={styles.loadingText}>Healix AI is analyzing clinical knowledge...</Text>
              </View>
            )}

            {messages.length < 3 && (
              <View style={styles.suggestedContainer}>
                <Text style={styles.suggestedTitle}>Suggested Health Topics</Text>
                {suggestedPrompts.map((prompt, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.promptItem}
                    onPress={() => void handleSend(prompt)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="bulb-outline" size={16} color={COLORS.amber} />
                    <Text style={styles.promptText}>{prompt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </ScrollView>

          <View style={styles.inputContainer}>
            <TextInput
              style={styles.textInput}
              placeholder="Ask AI a health question or symptom..."
              placeholderTextColor={COLORS.textMuted}
              value={input}
              onChangeText={setInput}
              onFocus={scrollToBottom}
              multiline
            />
            <TouchableOpacity
              style={[styles.sendBtn, !input.trim() && styles.sendBtnDisabled]}
              onPress={() => void handleSend()}
              disabled={!input.trim() || loading}
            >
              <Ionicons name="send" size={18} color={COLORS.onAccent} />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingChatWrapper>
    </SafeAreaView>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: COLORS.surface },
    container: {
      flex: 1,
      maxWidth: Platform.OS === 'web' ? 840 : '100%',
      width: '100%',
      alignSelf: 'center',
      backgroundColor: COLORS.surface,
    },
    emergencyBanner: {
      backgroundColor: COLORS.redLight,
      borderWidth: 1,
      borderColor: COLORS.red,
      padding: 14,
      marginHorizontal: SPACING.lg,
      marginTop: SPACING.md,
      borderRadius: RADIUS.lg,
    },
    emergencyBannerTitle: { color: COLORS.red, fontSize: 14, fontWeight: '800' },
    emergencyBannerSub: { color: COLORS.textDark, fontSize: 12, marginTop: 4, lineHeight: 17 },
    scrollContent: { padding: SPACING.lg, paddingBottom: 20, flexGrow: 1 },
    loadingRow: { flexDirection: 'row', alignItems: 'center', marginVertical: SPACING.md },
    loadingText: { color: COLORS.textBody, fontSize: 12.5, marginLeft: SPACING.sm },
    alertBubble: {
      backgroundColor: COLORS.redLight,
      borderRadius: RADIUS.lg,
      padding: SPACING.md,
      borderWidth: 1,
      borderColor: COLORS.red,
    },
    alertBubbleText: { color: COLORS.textDark, fontSize: 13, lineHeight: 19, fontWeight: '600' },
    alertTime: { color: COLORS.textBody, fontSize: 10, marginTop: 4, textAlign: 'right' },
    suggestedContainer: { marginTop: SPACING.lg },
    suggestedTitle: {
      color: COLORS.textBody,
      fontSize: TYPOGRAPHY.sizes.xs,
      fontWeight: '700',
      marginBottom: SPACING.sm,
    },
    promptItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      backgroundColor: COLORS.surfaceCard,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      marginBottom: SPACING.xs + 2,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
    },
    promptText: { color: COLORS.textDark, fontSize: 13, flex: 1 },
    inputContainer: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm + 2,
      backgroundColor: COLORS.surfaceCard,
      borderTopWidth: 1,
      borderTopColor: COLORS.inputBorder,
      gap: SPACING.sm,
    },
    textInput: {
      flex: 1,
      backgroundColor: COLORS.surface,
      color: COLORS.textDark,
      borderRadius: RADIUS.round,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      paddingHorizontal: SPACING.md,
      paddingVertical: Platform.OS === 'ios' ? 11 : 9,
      fontSize: 14,
      minHeight: 44,
      maxHeight: 110,
    },
    sendBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: COLORS.navy,
      justifyContent: 'center',
      alignItems: 'center',
    },
    sendBtnDisabled: { backgroundColor: COLORS.surfaceMuted },
  });
