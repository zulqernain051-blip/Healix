import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import React, { useState } from 'react';
import { StyleSheet, View, Modal, TouchableOpacity } from 'react-native';
import { Text } from 'react-native-paper';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../theme';
import { DateField, TimeField } from '../common/DateTimeField';

interface RescheduleRequestModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (newScheduledAt: string) => Promise<void>;
  isLoading?: boolean;
}

export const RescheduleRequestModal: React.FC<RescheduleRequestModalProps> = ({
  visible,
  onClose,
  onConfirm,
  isLoading = false,
}) => {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const todayStr = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(todayStr);
  const [time, setTime] = useState('10:00');

  const combined = date.trim() && time.trim() ? `${date.trim()} ${time.trim()}` : '';

  const handleSubmit = async () => {
    if (!combined) return;
    await onConfirm(combined);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          <Text style={styles.title}>Reschedule Visit</Text>
          <Text style={styles.sub}>Pick your preferred new date and time slot:</Text>

          <View style={{ gap: SPACING.sm, marginBottom: SPACING.lg }}>
            <DateField label="New Date" value={date} minDate={todayStr} onChangeText={setDate} />
            <TimeField label="New Time" value={time} onChangeText={setTime} />
          </View>

          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={isLoading}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.confirmBtn, !combined && styles.disabledBtn]}
              onPress={handleSubmit}
              disabled={!combined || isLoading}
            >
              <Text style={styles.confirmBtnText}>{isLoading ? 'Saving...' : 'Reschedule'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: COLORS.modalBackdrop,
      justifyContent: 'center',
      padding: SPACING.lg,
    },
    modalContent: { width: '100%', maxWidth: 500, alignSelf: 'center',
      backgroundColor: COLORS.surfaceCard,
      borderRadius: 0,
      padding: SPACING.xl,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
    },
    title: {
      color: COLORS.textDark,
      fontSize: TYPOGRAPHY.sizes.md,
      fontWeight: '700',
      marginBottom: 4,
    },
    sub: {
      color: COLORS.textBody,
      fontSize: 12,
      marginBottom: SPACING.md,
    },
    btnRow: {
      flexDirection: 'row',
      gap: SPACING.md,
    },
    cancelBtn: {
      flex: 1,
      backgroundColor: COLORS.glassSurface,
      paddingVertical: SPACING.md,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
    },
    cancelBtnText: {
      color: COLORS.textBody,
      fontSize: 12,
      fontWeight: '600',
    },
    confirmBtn: {
      flex: 1,
      backgroundColor: COLORS.emeraldFill,
      paddingVertical: SPACING.md,
      borderRadius: RADIUS.md,
      alignItems: 'center',
    },
    disabledBtn: {
      opacity: 0.5,
    },
    confirmBtnText: {
      color: COLORS.onAccent,
      fontSize: 12,
      fontWeight: '700',
    },
  });
