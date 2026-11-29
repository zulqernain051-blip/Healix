import { memo, useEffect, useMemo, useState } from 'react';
import { Image, Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { API_URL, apiClient } from '../../api/client';
import type { ChatMessage } from '../../api/messages.api';
import { useVoicePlayback } from '../../hooks/useVoicePlayback';
import { useAuthStore } from '../../store/auth';
import { RADIUS, SPACING, type ThemeColors } from '../../theme';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import { downloadPrivateFile } from '../../utils/fileTransfer';

function formatTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function fileSize(bytes?: number) {
  if (bytes === undefined) return '';
  return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.ceil(bytes / 1024) + ' KB';
}

export function messagePreview(message: Pick<ChatMessage, 'contentType' | 'contentUrlOrText'>) {
  const labels: Record<string, string> = { IMAGE: 'Photo', VIDEO: 'Video', AUDIO: 'Voice message', VOICE: 'Voice message', DOCUMENT: 'Document', FILE: 'Attachment', EMERGENCY_REQUEST: 'Emergency alert' };
  return message.contentType === 'TEXT' ? message.contentUrlOrText : labels[message.contentType] || 'Message';
}

export const ChatBubble = memo(function ChatBubble({ message, isMe, onReply }: {
  message: ChatMessage; isMe: boolean; onReply: (message: ChatMessage) => void;
}) {
  const { colors } = useAppTheme();
  const s = useThemeValue(createStyles);
  const token = useAuthStore(state => state.accessToken);
  const type = message.contentType.toUpperCase();
  const isText = type === 'TEXT' || type === 'EMERGENCY_REQUEST';
  const isAudio = type === 'VOICE' || type === 'AUDIO';
  const canPreview = isAudio || type === 'IMAGE';
  const attachment = !isText && !!message.fileMetadata;
  const endpoint = '/chat/threads/' + encodeURIComponent(message.threadId) + '/messages/' + encodeURIComponent(message.id) + '/attachment';
  const [browserUri, setBrowserUri] = useState('');
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [showPhoto, setShowPhoto] = useState(false);
  const fileName = message.fileMetadata?.originalName || (type === 'VIDEO' ? 'Video' : 'Attachment');
  const details = [message.fileMetadata?.durationMs ? formatTime(message.fileMetadata.durationMs) : '', fileSize(message.fileMetadata?.size)].filter(Boolean).join(' · ');

  useEffect(() => {
    if (Platform.OS !== 'web' || !canPreview || !attachment) return;
    const controller = new AbortController();
    let objectUrl = '';
    setBrowserUri('');
    setError('');
    void apiClient.fetch(endpoint, { signal: controller.signal })
      .then(response => response.blob())
      .then(blob => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setBrowserUri(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Preview unavailable.');
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachment, canPreview, endpoint, previewAttempt]);

  const source = useMemo(() => {
    if (!attachment) return undefined;
    if (Platform.OS === 'web') return browserUri ? { uri: browserUri } : undefined;
    return token ? { uri: API_URL + endpoint + '?view=' + previewAttempt, headers: { Authorization: 'Bearer ' + token } } : undefined;
  }, [attachment, browserUri, endpoint, previewAttempt, token]);
  const open = async () => {
    setOpening(true);
    setError('');
    try {
      const safeName = fileName.replace(/[^a-z0-9_.-]/gi, '_').replace(/^\.+/, '').slice(0, 180);
      await downloadPrivateFile(endpoint, safeName || 'healix-attachment');
    } catch {
      setError('Could not open this attachment. Try again.');
    } finally {
      setOpening(false);
    }
  };

  return (
    <View style={[s.row, isMe ? s.outgoing : s.incoming]}>
      <View style={[s.bubbleRow, isMe && s.reverseRow]}>
      <View style={[s.bubble, isMe ? s.bubbleMe : s.bubbleThem]}>
        {message.replyTo && <View style={s.quote}>
          <Text style={s.quoteName}>{message.replyTo.sender.fullName}</Text>
          <Text style={s.detail} numberOfLines={2}>{messagePreview(message.replyTo)}</Text>
        </View>}
        {isText && <Text style={[s.message, { color: isMe ? colors.onAccent : colors.textDark }]}>{message.contentUrlOrText}</Text>}
        {attachment && type === 'IMAGE' && source && (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="View photo" onPress={() => setShowPhoto(true)}>
            <Image source={source} accessibilityLabel={fileName} onError={() => setError('Image preview unavailable.')} style={s.image} resizeMode="cover" />
          </TouchableOpacity>
        )}
        {attachment && isAudio && (
          <VoiceMessage key={previewAttempt} source={source} durationMs={message.fileMetadata?.durationMs}
            retry={() => { setError(''); setPreviewAttempt(attempt => attempt + 1); }} />
        )}
        {attachment && !isAudio && (
          <TouchableOpacity style={s.attachment} accessibilityRole="button" accessibilityLabel={'Open or save ' + fileName}
            disabled={opening} onPress={() => void open()}>
            <Ionicons name={type === 'VIDEO' ? 'videocam-outline' : 'download-outline'} color={colors.primaryText} size={24} />
            <View style={s.attachmentText}>
              <Text style={s.title} numberOfLines={1}>{fileName}</Text>
              <Text style={s.detail}>{opening ? 'Opening…' : [details, 'Open or save'].filter(Boolean).join(' · ')}</Text>
            </View>
          </TouchableOpacity>
        )}
        {!isText && !attachment && <Text style={[s.message, { color: isMe ? colors.onAccent : colors.textDark }]}>Attachment unavailable.</Text>}
        {!!message.fileMetadata?.caption && <Text style={[s.message, { color: isMe ? colors.onAccent : colors.textDark, marginTop: SPACING.xs }]}>{message.fileMetadata.caption}</Text>}
        {!!error && (
          <View style={s.attachment}>
            <Text style={[s.detail, s.attachmentText]} accessibilityRole="alert">{error}</Text>
            {canPreview && <TouchableOpacity accessibilityRole="button" onPress={() => { setError(''); setPreviewAttempt(attempt => attempt + 1); }}>
              <Text style={s.title}>Retry</Text>
            </TouchableOpacity>}
          </View>
        )}
      <View style={s.metadata}>
        <Text style={[s.detail, isMe && s.outgoingMetadata]}>{new Date(message.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
        {isMe && <Text style={[s.detail, s.outgoingMetadata, message.status === 'READ' && s.readReceipt]} accessibilityLabel={message.status.toLowerCase()}>{message.status === 'SENT' ? '✓' : '✓✓'}</Text>}
      </View>
      </View>
      <TouchableOpacity style={s.replyButton} accessibilityRole="button" accessibilityLabel="Reply to message" onPress={() => onReply(message)}>
        <Ionicons name="arrow-undo-outline" color={colors.primaryText} size={18} />
      </TouchableOpacity>
      </View>
      {showPhoto && <Modal visible transparent animationType="fade" onRequestClose={() => setShowPhoto(false)}>
        <View style={s.photoOverlay}>
          <TouchableOpacity style={s.replyButton} accessibilityRole="button" accessibilityLabel="Close photo" onPress={() => setShowPhoto(false)}>
            <Ionicons name="close" color={colors.white} size={24} />
          </TouchableOpacity>
          <Image source={source} style={s.photoPreview} accessibilityLabel={fileName} resizeMode="contain" />
        </View>
      </Modal>}
    </View>
  );
});

function VoiceMessage({ source, durationMs, retry }: {
  source?: { uri: string; headers?: Record<string, string> };
  durationMs?: number;
  retry: () => void;
}) {
  const s = useThemeValue(createStyles);
  const { colors } = useAppTheme();
  const [width, setWidth] = useState(0);
  const { isPlaying, position, duration, togglePlayback, seek, error } = useVoicePlayback(source, durationMs);
  const progress = duration > 0 ? Math.min(100, 100 * position / duration) : 0;
  return <View style={s.attachment}>
    <TouchableOpacity style={s.play} accessibilityRole="button" accessibilityLabel={isPlaying ? 'Pause voice message' : 'Play voice message'}
      disabled={!source} onPress={() => void togglePlayback()}>
      <Ionicons name={isPlaying ? 'pause' : 'play'} color={colors.onAccent} size={20} />
    </TouchableOpacity>
    <View style={s.attachmentText}>
      {error ? <TouchableOpacity accessibilityRole="button" onPress={retry}><Text style={s.title}>Retry audio</Text></TouchableOpacity> : <>
        <Pressable style={s.seekTarget} onLayout={event => setWidth(event.nativeEvent.layout.width)}
          accessibilityRole="adjustable" accessibilityLabel="Voice message playback position"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(progress) }}
          accessibilityActions={[{ name: 'increment', label: 'Seek forward five seconds' }, { name: 'decrement', label: 'Seek back five seconds' }]}
          onAccessibilityAction={event => void seek(position + (event.nativeEvent.actionName === 'increment' ? 5000 : -5000))}
          onPress={event => { if (width && duration) void seek(event.nativeEvent.locationX / width * duration); }}>
          <View style={s.seekTrack} pointerEvents="none"><View style={[s.seekFill, { width: `${progress}%` }]} /></View>
        </Pressable>
        <Text style={s.detail}>{source ? formatTime(position) + ' / ' + formatTime(duration) : 'Loading audio…'}</Text>
      </>}
    </View>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  row: { marginBottom: SPACING.sm, maxWidth: '94%' },
  incoming: { alignSelf: 'flex-start' },
  outgoing: { alignSelf: 'flex-end' },
  bubbleRow: { flexDirection: 'row', alignItems: 'center' },
  reverseRow: { flexDirection: 'row-reverse' },
  bubble: { flexShrink: 1, padding: SPACING.sm, paddingHorizontal: SPACING.md, borderRadius: RADIUS.md },
  bubbleMe: { backgroundColor: colors.tealFill, borderBottomRightRadius: RADIUS.xs },
  bubbleThem: { backgroundColor: colors.surfaceCard, borderBottomLeftRadius: RADIUS.xs, borderWidth: 1, borderColor: colors.inputBorder },
  message: { fontSize: 15, lineHeight: 22 },
  metadata: { flexDirection: 'row', alignSelf: 'flex-end', gap: SPACING.xs, marginTop: SPACING.xs },
  outgoingMetadata: { color: colors.onAccent },
  readReceipt: { color: colors.inverseMuted },
  quote: { backgroundColor: colors.surfaceMuted, borderLeftWidth: 3, borderLeftColor: colors.primaryText,
    borderRadius: RADIUS.xs, padding: SPACING.sm, marginBottom: SPACING.xs },
  quoteName: { color: colors.primaryText, fontWeight: '700', fontSize: 13 },
  replyButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  photoOverlay: { flex: 1, padding: SPACING.lg, backgroundColor: colors.navyDark },
  photoPreview: { flex: 1, width: '100%' },
  seekTarget: { minHeight: 44, justifyContent: 'center' },
  seekTrack: { height: 5, borderRadius: RADIUS.round, backgroundColor: colors.inputBorder },
  seekFill: { height: '100%', borderRadius: RADIUS.round, backgroundColor: colors.primaryText },
  image: { width: 220, maxWidth: '100%', height: 160, borderRadius: RADIUS.md, marginBottom: SPACING.xs },
  attachment: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, padding: SPACING.sm, backgroundColor: colors.surfaceMuted, borderRadius: RADIUS.md, minHeight: 48, width: 220, maxWidth: '100%' },
  attachmentText: { flex: 1 },
  title: { fontSize: 14, color: colors.textDark, fontWeight: '700' },
  detail: { fontSize: 12, color: colors.textBody },
  play: { width: 48, height: 48, borderRadius: RADIUS.round, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.tealFill },
});
