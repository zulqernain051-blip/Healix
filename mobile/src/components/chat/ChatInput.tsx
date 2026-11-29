import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import React, { useEffect, useState } from 'react';
import { useVoiceRecorder, voiceFileInfo } from '../../hooks/useVoiceRecorder';
import { View, TextInput, TouchableOpacity, StyleSheet, Modal, Text, Platform, Image } from 'react-native';
import { Button } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { RADIUS, SPACING } from '../../theme';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useVoicePlayback } from '../../hooks/useVoicePlayback';
import { appAlert } from '../common/AppDialogs';

type AttachmentDraft = {
  type: 'audio' | 'document' | 'image' | 'video';
  uri: string;
  mimeType: string;
  name: string;
  durationMs?: number;
};

interface ChatInputProps {
  onSend: (text: string, mediaPreview?: AttachmentDraft) => void | Promise<void>;
  disabled?: boolean;
  onTyping?: (isTyping: boolean) => void;
  onFocusInput?: () => void;
  reply?: { name: string; text: string };
  onCancelReply?: () => void;
}

export function ChatInput(props: ChatInputProps) {
  const [clientReady, setClientReady] = useState(Platform.OS !== 'web');
  useEffect(() => { setClientReady(true); }, []);
  return clientReady ? <ChatComposer {...props} /> : null;
}

const ChatComposer: React.FC<ChatInputProps> = ({
  onSend,
  disabled,
  onTyping,
  onFocusInput,
  reply,
  onCancelReply,
}) => {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const [inputText, setInputText] = useState('');
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [mediaPreview, setMediaPreview] = useState<AttachmentDraft>();
  const [sendError, setSendError] = useState('');
  const voiceDraft = mediaPreview?.type === 'audio' ? mediaPreview : undefined;
  const playback = useVoicePlayback(voiceDraft?.uri, voiceDraft?.durationMs);

  const { isRecording, recordingDuration, busy, startRecording, stopRecording } = useVoiceRecorder(
    (uri, durationMs) => {
      setSendError('');
      setMediaPreview({ type: 'audio', uri, durationMs, ...voiceFileInfo() });
    }
  );

  const handleTextChange = (text: string) => {
    setInputText(text);
    onTyping?.(text.length > 0);
  };

  const [sending, setSending] = useState(false);
  const handleSend = async () => {
    const content = inputText.trim();
    if (disabled || busy || sending || (!content && !mediaPreview)) return;

    onTyping?.(false);
    setSending(true);
    setSendError('');
    try {
      if (playback.isPlaying) await playback.togglePlayback();
      await onSend(content, mediaPreview);
      setInputText('');
      setMediaPreview(undefined);
      setShowAttachMenu(false);
    } catch (error) {
      setSendError(error instanceof Error ? error.message : 'Message could not be sent. Try again.');
    } finally {
      setSending(false);
    }
  };

  const formatDuration = (ms: number) => {
    const secs = Math.floor(ms / 1000);
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const pickImage = async (source: 'camera' | 'gallery' | 'video') => {
    setShowAttachMenu(false);
    try {
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: [source === 'video' ? 'videos' : 'images'] });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setSendError('');
        setMediaPreview({
          uri: asset.uri,
          type: asset.type === 'video' ? 'video' : 'image',
          mimeType: asset.mimeType || (asset.type === 'video' ? 'video/mp4' : 'image/jpeg'),
          name: asset.fileName || `media-${Date.now()}.${asset.type === 'video' ? 'mp4' : 'jpg'}`,
        });
      }
    } catch (e) {
      appAlert('Media unavailable', e instanceof Error ? e.message : 'Could not open the picker.');
    }
  };

  const pickDocument = async () => {
    setShowAttachMenu(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'text/plain',
        ],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setSendError('');
        setMediaPreview({
          uri: asset.uri,
          type: 'document',
          mimeType: asset.mimeType || 'application/pdf',
          name: asset.name || `doc-${Date.now()}.pdf`,
        });
      }
    } catch (e) {
      appAlert('Document unavailable', e instanceof Error ? e.message : 'Could not open the document picker.');
    }
  };

  const hasContent = Boolean(inputText.trim() || mediaPreview);

  return (
    <View style={styles.inputContainer}>
      {reply && (
        <View style={styles.mediaPreviewBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.replyTitle}>Replying to {reply.name}</Text>
            <Text style={styles.mediaPreviewText} numberOfLines={1}>{reply.text}</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Cancel reply" disabled={sending}
            onPress={onCancelReply} style={styles.mediaPreviewClose}>
            <Ionicons name="close" size={20} color={COLORS.primaryText} />
          </TouchableOpacity>
        </View>
      )}
      {!!sendError && <Text accessibilityRole="alert" style={{ color: COLORS.red }}>{sendError}</Text>}
      {voiceDraft && (
        <View style={styles.mediaPreviewBar}>
          <Text style={styles.mediaPreviewText}>Voice note · {formatDuration(voiceDraft.durationMs || 0)}</Text>
          <Button compact disabled={busy || sending} onPress={() => void playback.togglePlayback()}>
            {playback.isPlaying ? 'Pause' : 'Play'}
          </Button>
          <Button compact disabled={busy || sending} onPress={() => {
            if (playback.isPlaying) void playback.togglePlayback();
            setMediaPreview(undefined);
            setSendError('');
          }}>Discard</Button>
          <Button compact mode="contained" loading={sending} disabled={disabled || busy || sending} onPress={() => void handleSend()}>
            {sendError ? 'Retry' : 'Send'}
          </Button>
        </View>
      )}
      {mediaPreview && !voiceDraft && (
        <View style={styles.mediaPreviewBar}>
          {mediaPreview.type === 'image' && <Image source={{ uri: mediaPreview.uri }} style={styles.thumbnail} />}
          <Ionicons
            name={
              mediaPreview.type === 'image'
                ? 'image-outline'
                : mediaPreview.type === 'video'
                ? 'videocam-outline'
                : 'document-outline'
            }
            size={18}
            color={COLORS.primaryText}
          />
          <Text style={styles.mediaPreviewText} numberOfLines={1}>
            {mediaPreview.name}
          </Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Remove attachment" disabled={sending}
            onPress={() => { setMediaPreview(undefined); setSendError(''); }} style={styles.mediaPreviewClose}>
            <Ionicons name="close-circle" size={18} color={COLORS.red} />
          </TouchableOpacity>
        </View>
      )}

      {isRecording ? (
        <View style={styles.inputRow}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Discard recording" disabled={busy} style={styles.attachBtn} onPress={() => void stopRecording(true)}>
            <Ionicons name="trash-outline" size={20} color={COLORS.red} />
          </TouchableOpacity>
          <View style={styles.recordingIndicator}>
            <View style={styles.recordingDot} />
            <Text style={styles.recordingText}>Recording {formatDuration(recordingDuration)}</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Stop recording and preview" disabled={busy} style={styles.sendBtn} onPress={() => void stopRecording(false)}>
            <Ionicons name="stop" size={18} color={COLORS.onAccent} />
          </TouchableOpacity>
        </View>
      ) : !voiceDraft && (
        <View style={styles.inputRow}>
          <View style={styles.composerPill}>
            <TouchableOpacity
              style={styles.pillIconBtn}
              onPress={() => setShowAttachMenu(true)}
              disabled={disabled || busy || sending}
              accessibilityLabel="Add attachment"
            >
              <Ionicons name="attach" size={24} color={COLORS.primaryText} />
            </TouchableOpacity>

            <TextInput
              style={styles.textInput}
              placeholder="Message..."
              placeholderTextColor={COLORS.textMuted}
              value={inputText}
              onChangeText={handleTextChange}
              onFocus={onFocusInput}
              multiline
              maxLength={800}
              editable={!disabled}
            />

            <TouchableOpacity
              style={styles.pillIconBtn}
              onPress={() => void pickImage('camera')}
              disabled={disabled || busy || sending}
              accessibilityLabel="Camera"
            >
              <Ionicons name="camera-outline" size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.sendBtn,
              { backgroundColor: hasContent ? COLORS.navy : COLORS.emeraldFill },
            ]}
            onPress={hasContent ? handleSend : startRecording}
            disabled={disabled || busy || sending}
            accessibilityLabel={hasContent ? 'Send message' : 'Record voice message'}
          >
            <Ionicons
              name={hasContent ? 'send' : 'mic'}
              size={19}
              color={COLORS.onAccent}
            />
          </TouchableOpacity>
        </View>
      )}

      <Modal visible={showAttachMenu} transparent animationType="fade" onRequestClose={() => setShowAttachMenu(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowAttachMenu(false)}
        >
          <View style={styles.attachMenu}>
            <Text style={styles.attachMenuTitle}>Secure Clinical Attachment</Text>
            <View style={styles.attachGrid}>
              <TouchableOpacity style={styles.attachOption} onPress={() => void pickImage('camera')}>
                <View style={[styles.attachOptionIconBg, { backgroundColor: COLORS.blueLight }]}>
                  <Ionicons name="camera-outline" size={24} color={COLORS.primaryText} />
                </View>
                <Text style={styles.attachOptionText}>Camera</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.attachOption} onPress={() => void pickImage('gallery')}>
                <View style={[styles.attachOptionIconBg, { backgroundColor: COLORS.emeraldLight }]}>
                  <Ionicons name="images-outline" size={24} color={COLORS.emerald} />
                </View>
                <Text style={styles.attachOptionText}>Gallery</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.attachOption} onPress={() => void pickImage('video')}>
                <View style={[styles.attachOptionIconBg, { backgroundColor: COLORS.amberLight }]}>
                  <Ionicons name="videocam-outline" size={24} color={COLORS.amber} />
                </View>
                <Text style={styles.attachOptionText}>Video</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.attachOption} onPress={() => pickDocument()}>
                <View style={[styles.attachOptionIconBg, { backgroundColor: COLORS.purpleLight }]}>
                  <Ionicons name="document-text-outline" size={24} color={COLORS.purple} />
                </View>
                <Text style={styles.attachOptionText}>Document</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    inputContainer: {
      backgroundColor: COLORS.surface,
      borderTopWidth: 1,
      borderTopColor: COLORS.inputBorder,
      paddingHorizontal: SPACING.sm + 2,
      paddingTop: SPACING.sm,
      paddingBottom: SPACING.sm,
    },
    mediaPreviewBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: COLORS.blueLight,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: RADIUS.md,
      marginBottom: SPACING.xs,
      gap: 8,
    },
    mediaPreviewText: { color: COLORS.textDark, flex: 1, fontSize: 13, fontWeight: '600' },
    replyTitle: { color: COLORS.primaryText, fontSize: 12, fontWeight: '700' },
    mediaPreviewClose: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
    thumbnail: { width: 48, height: 48, borderRadius: RADIUS.sm },
    inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
    composerPill: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'flex-end',
      backgroundColor: COLORS.surfaceCard,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      paddingHorizontal: 6,
      minHeight: 46,
    },
    pillIconBtn: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    attachBtn: {
      width: 48,
      height: 48,
      borderRadius: 22,
      backgroundColor: COLORS.surfaceCard,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
    },
    textInput: {
      flex: 1,
      color: COLORS.textDark,
      minHeight: 44,
      maxHeight: 112,
      paddingHorizontal: 6,
      paddingTop: Platform.OS === 'ios' ? 12 : 10,
      paddingBottom: Platform.OS === 'ios' ? 12 : 10,
      fontSize: 15,
    },
    sendBtn: {
      width: 48,
      height: 48,
      borderRadius: 23,
      backgroundColor: COLORS.navy,
      alignItems: 'center',
      justifyContent: 'center',
    },
    recordingIndicator: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: COLORS.surfaceCard,
      borderRadius: 24,
      height: 46,
      borderWidth: 1,
      borderColor: COLORS.red,
    },
    recordingDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: COLORS.red,
      marginRight: 10,
    },
    recordingText: { color: COLORS.textDark, fontSize: 14.5, fontWeight: '700' },
    modalOverlay: {
      flex: 1,
      backgroundColor: COLORS.modalBackdrop,
      justifyContent: 'flex-end',
    },
    attachMenu: {
      backgroundColor: COLORS.surfaceCard,
      borderTopLeftRadius: 0,
      borderTopRightRadius: 0,
      padding: SPACING.lg,
      paddingBottom: 36,
    },
    attachMenuTitle: {
      color: COLORS.textDark,
      fontSize: 16,
      fontWeight: '800',
      marginBottom: SPACING.lg,
      textAlign: 'center',
    },
    attachGrid: { flexDirection: 'row', justifyContent: 'space-around' },
    attachOption: { alignItems: 'center' },
    attachOptionIconBg: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    attachOptionText: { color: COLORS.textBody, fontSize: 12.5, fontWeight: '600' },
  });
