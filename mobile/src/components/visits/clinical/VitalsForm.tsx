import { useAppTheme, useThemeValue } from '../../../theme/ThemeProvider';
import type { ThemeColors } from '../../../theme';
import React, { useState } from 'react';
import { appAlert } from '../../common/AppDialogs';
import { View, StyleSheet, TextInput } from 'react-native';
import { Text, Button, Divider } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useSubmitVitals } from '../../../hooks/useVisits';
import { vitalsSchema, VitalsRecord } from '../../../types/visit';
import { RADIUS, SPACING } from '../../../theme';

interface VitalsFormProps {
  visitId: string;
  onSuccess: () => void;
  existingVitals?: VitalsRecord[];
}

const FIELDS = [
  { key: 'systolic', label: 'Systolic BP', unit: 'mmHg', range: '90–120', placeholder: '120' },
  { key: 'diastolic', label: 'Diastolic BP', unit: 'mmHg', range: '60–80', placeholder: '80' },
  { key: 'heartRate', label: 'Heart Rate', unit: 'bpm', range: '60–100', placeholder: '72' },
  { key: 'temperature', label: 'Temperature', unit: '°C', range: '36.1–37.2', placeholder: '36.6' },
  { key: 'oxygenSaturation', label: 'SpO₂', unit: '%', range: '95–100', placeholder: '98' },
  { key: 'bloodSugar', label: 'Blood Sugar (optional)', unit: 'mg/dL', range: '70–140', placeholder: '105' },
] as const;

type VitalsFormState = { [K in (typeof FIELDS)[number]['key']]: string } & {
  respiratoryRate: string;
};

export const VitalsForm: React.FC<VitalsFormProps> = ({ visitId, onSuccess, existingVitals }) => {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const latest = existingVitals?.[0];
  const [form, setForm] = useState<VitalsFormState>({
    systolic: latest?.systolic?.toString() || '',
    diastolic: latest?.diastolic?.toString() || '',
    heartRate: latest?.heartRate?.toString() || '',
    temperature: latest?.temperature?.toString() || '',
    oxygenSaturation: latest?.oxygenSaturation?.toString() || '',
    bloodSugar: latest?.bloodSugar?.toString() || '',
    respiratoryRate: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submitVitals = useSubmitVitals();

  const spo2Num = Number(form.oxygenSaturation);
  const sysNum = Number(form.systolic);
  const hrNum = Number(form.heartRate);
  const tempNum = Number(form.temperature);
  const rrNum = Number(form.respiratoryRate);
  const alerts: string[] = [];
  if (form.oxygenSaturation && Number.isFinite(spo2Num) && spo2Num < 92) {
    alerts.push('Low SpO₂ (< 92%): potential hypoxia — consider AI risk fusion escalation');
  }
  if (form.systolic && Number.isFinite(sysNum) && (sysNum >= 160 || sysNum < 90)) {
    alerts.push('Systolic BP outside safe threshold (90–160 mmHg)');
  }
  if (form.heartRate && Number.isFinite(hrNum) && (hrNum > 110 || hrNum < 50)) {
    alerts.push('Heart rate outside resting clinical band (50–110 bpm)');
  }
  if (form.temperature && Number.isFinite(tempNum) && tempNum >= 38.5) {
    alerts.push('Pyrexia detected (≥ 38.5 °C)');
  }
  if (form.respiratoryRate && Number.isFinite(rrNum) && (rrNum > 24 || rrNum < 10)) {
    alerts.push('Abnormal respiratory rate (normal 12–20 breaths/min)');
  }

  const handleSubmit = async () => {
    const parsed = {
      systolic: Number(form.systolic),
      diastolic: Number(form.diastolic),
      heartRate: Number(form.heartRate),
      temperature: Number(form.temperature),
      oxygenSaturation: Number(form.oxygenSaturation),
      bloodSugar: form.bloodSugar ? Number(form.bloodSugar) : undefined,
    };

    const result = vitalsSchema.safeParse(parsed);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((e) => {
        const field = e.path[0]?.toString();
        if (field) fieldErrors[field] = e.message;
      });
      setErrors(fieldErrors);
      return;
    }
    setErrors({});

    try {
      const saved = await submitVitals.mutateAsync({ visitId, data: result.data });
      onSuccess();
      appAlert(
        saved.queued ? 'Vitals saved as a draft' : 'Vitals saved',
        saved.queued
          ? 'Not yet delivered. Open Offline drafts to retry. Sync before finishing the visit.'
          : 'The physiological observations have been saved to the visit.'
      );
    } catch (err: any) {
      appAlert('Could not save observation', err.message || 'Please try again.');
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>7-Parameter Bedside Vitals Panel</Text>
      <Text style={styles.subtitle}>Live reference ranges &amp; threshold screening</Text>
      <Divider style={styles.divider} />

      {alerts.length > 0 && (
        <View style={styles.warningBanner}>
          <Ionicons name="warning" size={18} color={COLORS.red} />
          <View style={{ flex: 1, gap: 2 }}>
            {alerts.map((msg) => (
              <Text key={msg} style={styles.warningText}>
                • {msg}
              </Text>
            ))}
          </View>
        </View>
      )}

      {FIELDS.map((f) => (
        <View key={f.key} style={styles.fieldRow}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>
              {f.label} <Text style={styles.unit}>({f.unit})</Text>
            </Text>
            <Text style={styles.rangeText}>Normal: {f.range}</Text>
          </View>
          <TextInput
            style={[styles.input, errors[f.key] ? styles.inputError : null]}
            value={form[f.key]}
            onChangeText={(v) => setForm((prev) => ({ ...prev, [f.key]: v }))}
            keyboardType="numeric"
            placeholder={f.placeholder}
            placeholderTextColor={COLORS.textMuted}
          />
          {errors[f.key] && <Text style={styles.errorText}>{errors[f.key]}</Text>}
        </View>
      ))}

      {/* 7th Physiological Reference Observation */}
      <View style={styles.fieldRow}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>
            Respiratory Rate <Text style={styles.unit}>(breaths/min · bedside check)</Text>
          </Text>
          <Text style={styles.rangeText}>Normal: 12–20</Text>
        </View>
        <TextInput
          style={styles.input}
          value={form.respiratoryRate}
          onChangeText={(v) => setForm((prev) => ({ ...prev, respiratoryRate: v }))}
          keyboardType="numeric"
          placeholder="16"
          placeholderTextColor={COLORS.textMuted}
        />
      </View>

      <Button
        mode="contained"
        buttonColor={COLORS.navy}
        textColor={COLORS.onAccent}
        onPress={handleSubmit}
        loading={submitVitals.isPending}
        disabled={submitVitals.isPending}
        style={{ marginTop: 8, borderRadius: RADIUS.md }}
        labelStyle={{ fontWeight: '700' }}
      >
        Submit Bedside Vitals
      </Button>
    </View>
  );
};

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: COLORS.surfaceCard,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      padding: SPACING.lg,
      marginBottom: SPACING.lg,
    },
    title: { color: COLORS.textDark, fontSize: 16, fontWeight: '800' },
    subtitle: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
    divider: { backgroundColor: COLORS.dividerLight, marginVertical: 12 },
    warningBanner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      backgroundColor: COLORS.redLight,
      borderWidth: 1,
      borderColor: COLORS.red,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      marginBottom: 14,
    },
    warningText: { color: COLORS.red, fontSize: 12, fontWeight: '700', lineHeight: 17 },
    fieldRow: { marginBottom: 12 },
    labelRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    label: { color: COLORS.textDark, fontSize: 13, fontWeight: '700' },
    unit: { color: COLORS.textBody, fontWeight: '400' },
    rangeText: { color: COLORS.emerald, fontSize: 11, fontWeight: '700' },
    input: {
      backgroundColor: COLORS.surface,
      color: COLORS.textDark,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      padding: 11,
      borderRadius: RADIUS.md,
      fontSize: 14,
    },
    inputError: { borderColor: COLORS.red },
    errorText: { color: COLORS.red, fontSize: 11, marginTop: 2 },
  });
