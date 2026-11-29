import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import { RADIUS, SPACING, type ThemeColors } from '../../theme';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MINUTE_STEPS = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];
const QUICK_TIMES = ['08:00', '09:00', '12:00', '14:00', '17:00', '20:00'];

function toYmd(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function parseYmd(str?: string): Date | null {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? dt : null;
}

interface DateFieldProps {
  label: string;
  value: string;
  onChangeText: (ymd: string) => void;
  placeholder?: string;
  minDate?: string; // YYYY-MM-DD
  maxDate?: string; // YYYY-MM-DD
  error?: boolean;
  helperText?: string;
  outlineColor?: string;
  activeOutlineColor?: string;
  style?: StyleProp<TextStyle>;
  editable?: boolean;
}

export const DateField: React.FC<DateFieldProps> = ({
  label,
  value,
  onChangeText,
  placeholder = 'YYYY-MM-DD',
  minDate,
  maxDate,
  error,
  helperText,
  outlineColor,
  activeOutlineColor,
  style,
  editable = true,
}) => {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const initialDate = parseYmd(value) || parseYmd(maxDate && maxDate < toYmd(new Date()) ? maxDate : undefined) || new Date();
  const [visible, setVisible] = useState(false);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [showYears, setShowYears] = useState(false);

  const years = useMemo(() => {
    const startYear = minDate ? Math.max(1920, Number(minDate.slice(0, 4))) : 1930;
    const endYear = maxDate ? Math.min(2040, Number(maxDate.slice(0, 4))) : 2035;
    const arr: number[] = [];
    for (let y = endYear; y >= startYear; y--) arr.push(y);
    return arr;
  }, [minDate, maxDate]);

  const openModal = () => {
    if (!editable) return;
    const current = toYmd(new Date());
    const withinRange = minDate && current < minDate ? minDate : maxDate && current > maxDate ? maxDate : current;
    const base = parseYmd(value) || parseYmd(withinRange) || new Date();
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setShowYears(false);
    setVisible(true);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(y => y - 1);
    } else {
      setViewMonth(m => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(y => y + 1);
    } else {
      setViewMonth(m => m + 1);
    }
  };

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const todayStr = toYmd(new Date());

  return (
    <View>
      <TextInput
        mode="outlined"
        label={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.textMuted}
        editable={editable}
        error={error}
        outlineColor={outlineColor || COLORS.inputBorder}
        activeOutlineColor={activeOutlineColor || COLORS.navy}
        textColor={COLORS.textDark}
        outlineStyle={{ borderRadius: 14, borderWidth: 1.5 }}
        style={[{ backgroundColor: COLORS.surfaceCard }, style]}
        right={
          <TextInput.Icon
            icon="calendar-month"
            color={COLORS.primaryText}
            accessibilityLabel="Open calendar"
            forceTextInputFocus={false}
            onPress={openModal}
          />
        }
      />
      {!!helperText && (
        <HelperText type={error ? 'error' : 'info'} visible>
          {helperText}
        </HelperText>
      )}

      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalTop}>
              <Text style={styles.modalEyebrow}>SELECT DATE</Text>
              <TouchableOpacity onPress={() => setVisible(false)} hitSlop={8}>
                <Ionicons name="close" size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.monthHeader}>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Previous month" onPress={prevMonth} style={styles.navBtn}>
                <Ionicons name="chevron-back" size={18} color={COLORS.primaryText} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.monthYearBtn}
                onPress={() => setShowYears(s => !s)}
                activeOpacity={0.8}
              >
                <Text style={styles.monthYearText}>
                  {MONTH_NAMES[viewMonth]} {viewYear}
                </Text>
                <Ionicons
                  name={showYears ? 'chevron-up' : 'chevron-down'}
                  size={15}
                  color={COLORS.navy}
                />
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Next month" onPress={nextMonth} style={styles.navBtn}>
                <Ionicons name="chevron-forward" size={18} color={COLORS.primaryText} />
              </TouchableOpacity>
            </View>

            {showYears ? (
              <ScrollView style={{ maxHeight: 240 }} contentContainerStyle={styles.yearGrid}>
                {years.map(y => (
                  <TouchableOpacity
                    key={y}
                    style={[styles.yearPill, y === viewYear && styles.pillActive]}
                    onPress={() => {
                      setViewYear(y);
                      setShowYears(false);
                    }}
                  >
                    <Text style={[styles.yearText, y === viewYear && styles.pillTextActive]}>
                      {y}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : (
              <>
                <View style={styles.weekRow}>
                  {DAY_NAMES.map(d => (
                    <Text key={d} style={styles.weekText}>
                      {d}
                    </Text>
                  ))}
                </View>

                <View style={styles.daysGrid}>
                  {Array.from({ length: firstDay }).map((_, idx) => (
                    <View key={`empty-${idx}`} style={styles.dayCellBlank} />
                  ))}
                  {Array.from({ length: daysInMonth }).map((_, idx) => {
                    const day = idx + 1;
                    const ymd = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const disabled = Boolean((minDate && ymd < minDate) || (maxDate && ymd > maxDate));
                    const isSelected = value === ymd;
                    const isToday = ymd === todayStr;

                    return (
                      <TouchableOpacity
                        key={ymd}
                      accessibilityRole="button"
                      accessibilityLabel={ymd}
                      accessibilityState={{ selected: isSelected, disabled }}
                        disabled={disabled}
                        style={[
                          styles.dayCell,
                          isToday && !isSelected && styles.dayToday,
                          isSelected && styles.daySelected,
                          disabled && styles.dayDisabled,
                        ]}
                        onPress={() => {
                          onChangeText(ymd);
                          setVisible(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            isSelected && styles.pillTextActive,
                            disabled && { color: COLORS.textMuted },
                          ]}
                        >
                          {day}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <View style={styles.modalActions}>
              <Button
                mode="text"
                compact
                onPress={() => {
                  if ((!minDate || todayStr >= minDate) && (!maxDate || todayStr <= maxDate)) {
                    onChangeText(todayStr);
                    setVisible(false);
                  } else {
                    setViewYear(new Date().getFullYear());
                    setViewMonth(new Date().getMonth());
                  }
                }}
              >
                Today
              </Button>
              <Button
                mode="text"
                compact
                textColor={COLORS.textMuted}
                onPress={() => {
                  onChangeText('');
                  setVisible(false);
                }}
              >
                Clear
              </Button>
              <Button mode="contained" compact buttonColor={COLORS.navy} onPress={() => setVisible(false)}>
                Done
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

interface TimeFieldProps {
  label: string;
  value: string;
  onChangeText: (hhmm: string) => void;
  placeholder?: string;
  error?: boolean;
  helperText?: string;
  outlineColor?: string;
  activeOutlineColor?: string;
  style?: StyleProp<TextStyle>;
}

export const TimeField: React.FC<TimeFieldProps> = ({
  label,
  value,
  onChangeText,
  placeholder = 'HH:MM (24h)',
  error,
  helperText,
  outlineColor,
  activeOutlineColor,
  style,
}) => {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const [visible, setVisible] = useState(false);
  const [hour, setHour] = useState(9);
  const [minute, setMinute] = useState(0);

  const openModal = () => {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
    if (match) {
      setHour(Number(match[1]));
      setMinute(Number(match[2]));
    } else {
      const now = new Date();
      setHour(now.getHours());
      setMinute(Math.floor(now.getMinutes() / 5) * 5);
    }
    setVisible(true);
  };

  const formatted = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const periodLabel = `${hour % 12 === 0 ? 12 : hour % 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;

  return (
    <View>
      <TextInput
        mode="outlined"
        label={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.textMuted}
        error={error}
        outlineColor={outlineColor || COLORS.inputBorder}
        activeOutlineColor={activeOutlineColor || COLORS.navy}
        textColor={COLORS.textDark}
        outlineStyle={{ borderRadius: 14, borderWidth: 1.5 }}
        style={[{ backgroundColor: COLORS.surfaceCard }, style]}
        right={
          <TextInput.Icon
            icon="clock-time-four-outline"
            color={COLORS.navy}
            forceTextInputFocus={false}
            onPress={openModal}
          />
        }
      />
      {!!helperText && (
        <HelperText type={error ? 'error' : 'info'} visible>
          {helperText}
        </HelperText>
      )}

      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalTop}>
              <Text style={styles.modalEyebrow}>SELECT TIME</Text>
              <TouchableOpacity onPress={() => setVisible(false)} hitSlop={8}>
                <Ionicons name="close" size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.timeReadout}>
              <Text style={styles.timeReadoutMain}>{formatted}</Text>
              <Text style={styles.timeReadoutSub}>{periodLabel}</Text>
            </View>

            <Text style={styles.subLabel}>Quick Presets</Text>
            <View style={styles.presetRow}>
              {QUICK_TIMES.map(t => (
                <TouchableOpacity
                  key={t}
                  style={[styles.miniPill, formatted === t && styles.pillActive]}
                  onPress={() => {
                    onChangeText(t);
                    setVisible(false);
                  }}
                >
                  <Text style={[styles.miniPillText, formatted === t && styles.pillTextActive]}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.subLabel}>Hour (00 – 23)</Text>
            <View style={styles.gridWrap}>
              {Array.from({ length: 24 }).map((_, h) => (
                <TouchableOpacity
                  key={h}
                  style={[styles.numCell, h === hour && styles.pillActive]}
                  onPress={() => setHour(h)}
                >
                  <Text style={[styles.numCellText, h === hour && styles.pillTextActive]}>
                    {String(h).padStart(2, '0')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={[styles.modalTop, { marginTop: SPACING.sm }]}>
              <Text style={styles.subLabel}>Minute</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => setMinute(m => (m + 59) % 60)}
                >
                  <Text style={styles.stepBtnText}>-1m</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => setMinute(m => (m + 1) % 60)}
                >
                  <Text style={styles.stepBtnText}>+1m</Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={styles.gridWrap}>
              {MINUTE_STEPS.map(ms => {
                const m = Number(ms);
                return (
                  <TouchableOpacity
                    key={ms}
                    style={[styles.numCell, minute === m && styles.pillActive]}
                    onPress={() => setMinute(m)}
                  >
                    <Text style={[styles.numCellText, minute === m && styles.pillTextActive]}>{ms}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.modalActions}>
              <Button mode="text" textColor={COLORS.textMuted} onPress={() => setVisible(false)}>
                Cancel
              </Button>
              <Button
                mode="contained"
                buttonColor={COLORS.navy}
                onPress={() => {
                  onChangeText(formatted);
                  setVisible(false);
                }}
              >
                Confirm Time
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: COLORS.modalBackdrop,
      justifyContent: 'center',
      alignItems: 'center',
      padding: SPACING.lg,
    },
    modalCard: {
      width: '100%',
      maxWidth: 380,
      backgroundColor: COLORS.surfaceCard,
      borderRadius: 0,
      padding: SPACING.lg,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      gap: SPACING.sm,
    },
    modalTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    modalEyebrow: {
      color: COLORS.primaryText,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.9,
    },
    monthHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginVertical: 4,
    },
    navBtn: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthYearBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: COLORS.blueLight,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 12,
    },
    monthYearText: {
      color: COLORS.primaryText,
      fontSize: 15,
      fontWeight: '800',
    },
    yearGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      paddingVertical: 6,
      justifyContent: 'center',
    },
    yearPill: {
      width: '22%',
      paddingVertical: 9,
      borderRadius: 10,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      alignItems: 'center',
    },
    yearText: { color: COLORS.textDark, fontSize: 13, fontWeight: '700' },
    weekRow: {
      flexDirection: 'row',
      borderBottomWidth: 1,
      borderBottomColor: COLORS.dividerLight,
      paddingBottom: 6,
    },
    weekText: {
      width: '14.28%',
      textAlign: 'center',
      color: COLORS.textMuted,
      fontSize: 11.5,
      fontWeight: '700',
    },
    daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    dayCellBlank: { width: '14.28%', height: 38 },
    dayCell: {
      width: '14.28%',
      height: 38,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      marginVertical: 1,
    },
    dayToday: {
      borderWidth: 1.5,
      borderColor: COLORS.accentBlue,
    },
    daySelected: { backgroundColor: COLORS.navy },
    dayDisabled: { opacity: 0.3 },
    dayText: { color: COLORS.textDark, fontSize: 13, fontWeight: '600' },
    pillActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
    pillTextActive: { color: COLORS.onAccent, fontWeight: '800' },
    timeReadout: {
      backgroundColor: COLORS.blueLight,
      borderRadius: 14,
      paddingVertical: 10,
      paddingHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
    },
    timeReadoutMain: { color: COLORS.navy, fontSize: 26, fontWeight: '800', letterSpacing: 1 },
    timeReadoutSub: { color: COLORS.textBody, fontSize: 13, fontWeight: '700' },
    subLabel: { color: COLORS.textMuted, fontSize: 11.5, fontWeight: '700', marginTop: 2 },
    presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    miniPill: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 10,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
    },
    miniPillText: { color: COLORS.textDark, fontSize: 12, fontWeight: '700' },
    gridWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    numCell: {
      width: '14.5%',
      paddingVertical: 7,
      borderRadius: 10,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      alignItems: 'center',
    },
    numCellText: { color: COLORS.textDark, fontSize: 12, fontWeight: '700' },
    stepBtn: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
    },
    stepBtnText: { color: COLORS.navy, fontSize: 11.5, fontWeight: '800' },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: 6,
      marginTop: SPACING.sm,
    },
  });
