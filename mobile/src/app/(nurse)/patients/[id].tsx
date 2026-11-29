
import { useAppTheme, useThemeValue } from '../../../theme/ThemeProvider';
import type { ThemeColors } from '../../../theme';
import React from 'react';
import { StyleSheet, View, Text, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { usePatientProfile } from '../../../hooks/usePatient';
import { PatientMedicalSummaryCard } from '../../../components/nurse/PatientMedicalSummaryCard';
import { EmptyState } from '../../../components/common/EmptyState';
import { ClinicalHeader } from '../../../components/common/ClinicalHeader';
import { SPACING, TYPOGRAPHY } from '../../../theme';
import { Button } from 'react-native-paper';
import { navigate } from '../../../utils/navigation';

export default function PatientDetailScreen() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: patientProfile, isLoading, error } = usePatientProfile(id || '');

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
        <ClinicalHeader showBack eyebrow="PATIENT PROFILE" title="Medical Summary" />
        <View style={styles.centered}>
          <ActivityIndicator color={COLORS.navy} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !patientProfile) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
        <ClinicalHeader showBack eyebrow="PATIENT PROFILE" title="Patient Medical Profile" />
        <EmptyState title="Patient Not Found" subtitle="Could not retrieve details for this patient." />
      </SafeAreaView>
    );
  }

  const formattedPatient = {
    patientName: patientProfile.user?.fullName || 'Unknown',
    dob: (patientProfile.dob || patientProfile.dateOfBirth) ? new Date(patientProfile.dob || patientProfile.dateOfBirth!).toISOString().split('T')[0] : 'N/A',
    gender: patientProfile.gender || 'N/A',
    allergies: patientProfile.allergies || [],
    chronicConditions: patientProfile.medicalConditions?.map((c: any) => ({ name: c })) || [],
    emergencyContacts: patientProfile.emergencyContacts || [],
  };

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <ClinicalHeader
        showBack
        eyebrow="PATIENT CLINICAL CHART"
        title={formattedPatient.patientName}
        subtitle={`${formattedPatient.gender} · DOB: ${formattedPatient.dob}`}
      />
      <ScrollView contentContainerStyle={{ padding: SPACING.lg }}>
        <PatientMedicalSummaryCard patient={formattedPatient} />
        <Button mode="contained" style={{ marginTop: SPACING.lg }} onPress={() => navigate(`/(nurse)/patients/${id}/history`)}>Open and record medical history</Button>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (COLORS: ThemeColors) => (StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    padding: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.emeraldLight,
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: { color: COLORS.textDark, fontSize: TYPOGRAPHY.sizes.lg, fontWeight: '700' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
}));
