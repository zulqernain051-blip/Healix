import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';

import { useState } from 'react';
import { View, StyleSheet, TextInput, Alert, TouchableOpacity, Platform } from 'react-native';
import { Button, Text, Card, Checkbox } from 'react-native-paper';
import { useScheduleFollowUp } from '../../hooks/useDoctor';
import { DateField } from '../common/DateTimeField';
import { localDateTime } from '../../utils/dates';


export function FollowUpForm({ caseId, hasCurrentNurse, onComplete, onCancel }: { caseId: string, hasCurrentNurse: boolean, onComplete: () => void, onCancel: () => void }) {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const { mutateAsync: scheduleFollowUp, isPending } = useScheduleFollowUp();
  const [daysFromNow, setDaysFromNow] = useState('7');
  const [targetDateStr, setTargetDateStr] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().split('T')[0];
  });
  const [instructions, setInstructions] = useState('');
  const [preferCurrentNurse, setPreferCurrentNurse] = useState(false);

  const handleDaysChange = (val: string) => {
    setDaysFromNow(val);
    const n = Number(val);
    if (Number.isInteger(n) && n > 0 && n <= 365) {
      setTargetDateStr(new Date(Date.now() + n * 86400000).toISOString().split('T')[0]);
    }
  };

  const handleDatePick = (ymd: string) => {
    setTargetDateStr(ymd);
    const parsed = localDateTime(ymd);
    if (parsed) {
      const todayMidnight = new Date();
      todayMidnight.setHours(0, 0, 0, 0);
      const diff = Math.round((parsed.getTime() - todayMidnight.getTime()) / 86400000);
      if (diff >= 1 && diff <= 365) setDaysFromNow(String(diff));
    }
  };

  const handleSubmit = async () => {
    const days = Number(daysFromNow);
    if (!Number.isInteger(days) || days <= 0 || days > 365) {
      if (Platform.OS === 'web') alert('Please enter a valid number of days in the future.'); else Alert.alert('Validation Error', 'Please enter a valid number of days in the future.');
      return;
    }

    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + days);

    try {
      await scheduleFollowUp({ 
        caseId, 
        data: { 
          targetDate: targetDate.toISOString(), 
          instructions: instructions.trim() || undefined,
          preferCurrentNurse: hasCurrentNurse ? preferCurrentNurse : undefined
        } 
      });
      if (Platform.OS === 'web') alert('Follow-up scheduled successfully.'); else Alert.alert('Success', 'Follow-up scheduled successfully. The current case can now be resolved.');
      onComplete();
    } catch (err: any) {
      { const msg = err.response?.data?.message || err.message || 'Failed to schedule follow-up'; if (Platform.OS === 'web') alert('Error: ' + msg); else Alert.alert('Error', msg); }
    }
  };

  return (
    <Card style={styles.card}>
      <Card.Content>
        <Text style={styles.title}>Schedule Follow-up Visit</Text>
        
        <Text style={styles.label}>Follow-up Date (Pick from Calendar or enter days)</Text>
        <View style={{ marginBottom: 12 }}>
          <DateField
            label="Target Follow-up Date (YYYY-MM-DD)"
            value={targetDateStr}
            minDate={new Date(Date.now() + 86400000).toISOString().split('T')[0]}
            onChangeText={handleDatePick}
          />
        </View>

        <Text style={styles.label}>When should the nurse visit? (Days from today)</Text>
        <TextInput 
          style={styles.input} 
          placeholder="e.g. 7" 
          placeholderTextColor={COLORS.textMuted} 
          keyboardType="numeric"
          value={daysFromNow} 
          onChangeText={handleDaysChange} 
        />
        
        <Text style={styles.label}>Clinical Instructions for Nurse (Optional)</Text>
        <TextInput 
          style={[styles.input, { height: 80, textAlignVertical: 'top' }]} 
          placeholder="Check blood pressure, monitor wound..." 
          placeholderTextColor={COLORS.textMuted} 
          multiline 
          value={instructions} 
          onChangeText={setInstructions} 
        />

        {hasCurrentNurse && (
          <TouchableOpacity 
            style={styles.checkboxRow} 
            activeOpacity={0.7} 
            onPress={() => setPreferCurrentNurse(!preferCurrentNurse)}
          >
            <Checkbox.Android 
              status={preferCurrentNurse ? 'checked' : 'unchecked'} 
              onPress={() => setPreferCurrentNurse(!preferCurrentNurse)}
              color={COLORS.primaryText}
            />
            <Text style={styles.checkboxLabel}>Prefer keeping the current nurse</Text>
          </TouchableOpacity>
        )}

        <View style={styles.actions}>
          <Button mode="text" onPress={onCancel} textColor={COLORS.textBody} disabled={isPending}>Cancel</Button>
          <Button mode="contained" onPress={handleSubmit} buttonColor={COLORS.navy} loading={isPending} disabled={isPending}>Schedule Follow-up</Button>
        </View>
      </Card.Content>
    </Card>
  );
}

const createStyles = (COLORS: ThemeColors) => (StyleSheet.create({
  card: { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.inputBorder, borderWidth: 1, marginBottom: 16 },
  title: { color: COLORS.textDark, fontSize: 18, fontWeight: 'bold', marginBottom: 16 },
  label: { color: COLORS.textBody, marginBottom: 6, fontSize: 14 },
  input: { backgroundColor: COLORS.surface, color: COLORS.textDark, padding: 12, borderRadius: 14, borderWidth: 1.5, borderColor: COLORS.inputBorder, marginBottom: 16 },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  checkboxLabel: { color: COLORS.textDark, fontSize: 14, marginLeft: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8 }
}));
