import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from 'react-native-paper';
import { SPACING, RADIUS, TYPOGRAPHY } from '../../theme';
import { TimeWindow } from '../../types/care';
import { DateField, TimeField } from '../common/DateTimeField';
import { localDateTime } from '../../utils/dates';

interface Props {
  selectedDate: Date | null;
  onDateChange: (date: Date) => void;
  selectedTime: Date | null;
  onTimeChange: (time: Date | null) => void;
  selectedTimeWindow: TimeWindow | null;
  onTimeWindowChange: (window: TimeWindow | null) => void;
  isRecurring?: boolean;
}

const TIME_WINDOWS: { label: string; value: TimeWindow }[] = [
  { label: 'Morning', value: 'MORNING' },
  { label: 'Afternoon', value: 'AFTERNOON' },
  { label: 'Evening', value: 'EVENING' },
  { label: 'Night', value: 'NIGHT' },
  { label: 'Flexible', value: 'FLEXIBLE' },
];

const toYmd = (d: Date) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

const toHm = (d: Date) =>
  [String(d.getHours()).padStart(2, '0'), String(d.getMinutes()).padStart(2, '0')].join(':');

export const DateTimePreferencePicker: React.FC<Props> = ({
  selectedDate,
  onDateChange,
  selectedTime,
  onTimeChange,
  selectedTimeWindow,
  onTimeWindowChange,
  isRecurring = false,
}) => {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const dateStr = selectedDate ? toYmd(selectedDate) : '';
  const timeStr = selectedTime ? toHm(selectedTime) : '';
  const todayYmd = toYmd(new Date());

  const handleDateText = (ymd: string) => {
    const parsed = localDateTime(ymd);
    if (parsed) onDateChange(parsed);
  };

  const handleTimeText = (hhmm: string) => {
    if (!hhmm.trim()) {
      onTimeChange(null);
      return;
    }
    const base = dateStr || todayYmd;
    const parsed = localDateTime(base, hhmm);
    if (parsed) {
      onTimeChange(parsed);
      onTimeWindowChange(null);
    }
  };

  const handleSelectWindow = (window: TimeWindow) => {
    onTimeWindowChange(window);
    onTimeChange(null);
  };

  return (
    <View style={styles.container}>
      <View style={styles.section}>
        <DateField
          label={isRecurring ? 'Start Date *' : 'Preferred Date *'}
          value={dateStr}
          minDate={todayYmd}
          onChangeText={handleDateText}
          placeholder="Tap calendar icon to pick date"
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Preferred Time Window *</Text>
        <View style={styles.windowGrid}>
          {TIME_WINDOWS.map((win) => {
            const isActive = selectedTimeWindow === win.value;
            return (
              <TouchableOpacity
                key={win.value}
                style={[styles.windowPill, isActive && styles.windowPillActive]}
                onPress={() => handleSelectWindow(win.value)}
                activeOpacity={0.7}
              >
                <Text style={[styles.windowText, isActive && styles.windowTextActive]}>
                  {win.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ marginTop: SPACING.sm }}>
          <TimeField
            label="Or Specific Start Time (Optional HH:MM)"
            value={timeStr}
            onChangeText={handleTimeText}
            placeholder="Tap clock icon to choose exact time"
          />
        </View>
      </View>
    </View>
  );
};

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    container: {
      marginBottom: SPACING.md,
    },
    section: {
      marginBottom: SPACING.md,
    },
    label: {
      fontSize: TYPOGRAPHY.sizes.sm,
      fontWeight: '600',
      color: COLORS.textDark,
      marginBottom: SPACING.xs,
    },
    windowGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.sm,
    },
    windowPill: {
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: RADIUS.round,
      backgroundColor: COLORS.glassSurface,
      borderWidth: 1,
      borderColor: COLORS.glassBorder,
    },
    windowPillActive: {
      backgroundColor: COLORS.navy,
      borderColor: COLORS.navy,
    },
    windowText: {
      fontSize: TYPOGRAPHY.sizes.sm,
      fontWeight: '500',
      color: COLORS.textDark,
    },
    windowTextActive: {
      color: COLORS.onAccent,
      fontWeight: '700',
    },
  });
