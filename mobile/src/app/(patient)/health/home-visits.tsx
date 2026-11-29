import { useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Avatar, Button, Chip, Text, TextInput } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppTheme, useThemeValue } from '../../../theme/ThemeProvider';
import type { ThemeColors } from '../../../theme';
import { RADIUS, SPACING } from '../../../theme';
import { localDateTime } from '../../../utils/dates';
import { useAuthStore } from '../../../store/auth';
import { apiClient } from '../../../api/client';
import { WorkflowPage, useFlowStyles } from '../../../components/common/WorkflowPage';
import { DateField, TimeField } from '../../../components/common/DateTimeField';

function quickDateStr(daysAhead: number): string {
  const d = new Date(Date.now() + daysAhead * 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const TIME_SLOTS = ['09:00', '11:00', '14:00', '16:00', '18:00'];

/**
 * Oladoc-style Verified Doctor Home Visits Screen.
 * Lets patients browse PMDC-verified specialists, pick quick date/time slots,
 * request home visits, and track or cancel appointments.
 */
export default function DoctorVisitsScreen() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);
  const s = useFlowStyles();

  const id = useAuthStore((state) => state.user?.patientId) || '';
  const qc = useQueryClient();
  const visits = useQuery({
    queryKey: ['patient', id, 'home-visits'],
    queryFn: () => apiClient.get<any[]>(`/patients/${id}/home-visits`),
    enabled: !!id,
    refetchInterval: 10000,
  });
  const doctors = useQuery({
    queryKey: ['patient', id, 'home-visit-doctors'],
    queryFn: () => apiClient.get<any[]>(`/patients/${id}/home-visits/doctors`),
    enabled: !!id,
  });

  const [search, setSearch] = useState('');
  const [doctorId, setDoctor] = useState('');
  const [date, setDate] = useState(() => quickDateStr(1));
  const [time, setTime] = useState('11:00');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const mutation = useMutation({
    mutationFn: (task: { endpoint: string; body: any; cancel?: boolean }) =>
      task.cancel ? apiClient.put(task.endpoint, task.body) : apiClient.post(task.endpoint, task.body),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['patient', id, 'home-visits'] });
      setError('');
      setSuccessMsg(
        vars.cancel ? 'Appointment cancelled.' : 'Doctor home visit request submitted for confirmation.'
      );
    },
    onError: (e: Error) => {
      setSuccessMsg('');
      setError(e.message);
    },
  });

  const filteredDoctors = useMemo(() => {
    const list = doctors.data || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((d: any) => {
      const name = String(d.user?.fullName || '').toLowerCase();
      const pmdc = String(d.pmdcNumber || '').toLowerCase();
      const bio = String(d.bio || '').toLowerCase();
      const specs = Array.isArray(d.specializations)
        ? d.specializations.map((sp: any) => sp.name || '').join(' ').toLowerCase()
        : '';
      return name.includes(q) || pmdc.includes(q) || bio.includes(q) || specs.includes(q);
    });
  }, [doctors.data, search]);

  const request = () => {
    setSuccessMsg('');
    const scheduled = localDateTime(date, time);
    if (
      !doctorId ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
      !scheduled ||
      scheduled.getTime() <= Date.now()
    ) {
      setError('Select a verified doctor and a valid future date & time slot.');
      return;
    }
    mutation.mutate({
      endpoint: `/patients/${id}/home-visits`,
      body: { doctorId, scheduledAt: scheduled.toISOString() },
    });
  };

  return (
    <WorkflowPage
      eyebrow="SPECIALIST CARE · OLADOC DIRECTORY"
      title="Doctor Home Visits"
      subtitle="Book PMDC-verified physicians for in-home clinical consultations"
      loading={visits.isLoading || doctors.isLoading}
      error={error || visits.error?.message || doctors.error?.message}
      retry={() => {
        void visits.refetch();
        void doctors.refetch();
      }}
    >
      {!!successMsg && (
        <View style={s.successBanner}>
          <Text style={{ color: COLORS.emerald, fontWeight: '700' }}>✓ {successMsg}</Text>
        </View>
      )}

      {/* Search Bar */}
      <View style={s.card}>
        <Text style={s.subtitle}>STEP 1 · SELECT PMDC VERIFIED DOCTOR</Text>
        <TextInput
          mode="outlined"
          outlineColor={COLORS.inputBorder}
          activeOutlineColor={COLORS.navy}
          textColor={COLORS.textDark}
          style={s.input}
          label="Search doctor name, specialty or PMDC #"
          value={search}
          onChangeText={setSearch}
          left={<TextInput.Icon icon="magnify" color={COLORS.textMuted} />}
        />

        {!doctors.isLoading && !doctors.error && filteredDoctors.length === 0 && (
          <Text style={s.body}>No verified doctors match your filter right now.</Text>
        )}

        <View style={{ gap: SPACING.sm, marginTop: SPACING.xs }}>
          {filteredDoctors.map((d: any) => {
            const selected = doctorId === d.id;
            const fullName = d.user?.fullName || 'Consultant Physician';
            const initials = fullName
              .replace(/^Dr\.?\s+/i, '')
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((n: string) => n[0])
              .join('')
              .toUpperCase();

            return (
              <TouchableOpacity
                key={d.id}
                activeOpacity={0.85}
                style={[styles.doctorCard, selected && styles.doctorCardSelected]}
                onPress={() => setDoctor(d.id)}
              >
                <Avatar.Text
                  size={48}
                  label={initials || 'MD'}
                  style={{ backgroundColor: selected ? COLORS.navy : COLORS.blueLight }}
                  color={selected ? COLORS.onAccent : COLORS.navy}
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.docTopRow}>
                    <Text style={styles.docName}>{fullName}</Text>
                    <View style={styles.pmdcBadge}>
                      <Ionicons name="checkmark-circle" size={12} color={COLORS.emerald} />
                      <Text style={styles.pmdcText}>PMDC {d.pmdcNumber}</Text>
                    </View>
                  </View>

                  {!!d.bio && (
                    <Text style={styles.docBio} numberOfLines={2}>
                      {d.bio}
                    </Text>
                  )}

                  <View style={styles.chipRow}>
                    <Chip compact style={styles.specChip} textStyle={styles.specChipText}>
                      {d.emergencyAvailable ? 'Priority On-Call' : 'Scheduled Home Visit'}
                    </Chip>
                    {Array.isArray(d.specializations) &&
                      d.specializations.slice(0, 2).map((sp: any) => (
                        <Chip key={sp.id || sp.name} compact style={styles.specChip} textStyle={styles.specChipText}>
                          {sp.name}
                        </Chip>
                      ))}
                  </View>
                </View>

                <Ionicons
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={selected ? COLORS.navy : COLORS.textMuted}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Schedule Selector Card */}
      <View style={s.card}>
        <Text style={s.subtitle}>STEP 2 · PICK DATE &amp; TIME SLOT</Text>
        <Text style={s.title}>Schedule Appointment</Text>
        <Text style={s.body}>
          Your doctor confirms the requested visit slot. For critical emergencies, use Emergency Dispatch.
        </Text>

        <Text style={styles.slotLabel}>Quick Dates</Text>
        <View style={styles.slotWrap}>
          {[
            { label: 'Tomorrow', val: quickDateStr(1) },
            { label: '+2 Days', val: quickDateStr(2) },
            { label: '+3 Days', val: quickDateStr(3) },
            { label: '+5 Days', val: quickDateStr(5) },
          ].map((preset) => (
            <TouchableOpacity
              key={preset.val}
              style={[styles.slotChip, date === preset.val && styles.slotChipActive]}
              onPress={() => setDate(preset.val)}
            >
              <Text style={[styles.slotText, date === preset.val && styles.slotTextActive]}>
                {preset.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.slotLabel}>Quick Time Slots</Text>
        <View style={styles.slotWrap}>
          {TIME_SLOTS.map((slot) => (
            <TouchableOpacity
              key={slot}
              style={[styles.slotChip, time === slot && styles.slotChipActive]}
              onPress={() => setTime(slot)}
            >
              <Text style={[styles.slotText, time === slot && styles.slotTextActive]}>
                {slot}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.customInputsRow}>
          <View style={{ flex: 1 }}>
            <DateField
              label="Date (YYYY-MM-DD)"
              value={date}
              minDate={quickDateStr(0)}
              onChangeText={setDate}
            />
          </View>
          <View style={{ flex: 1 }}>
            <TimeField
              label="Time (HH:MM)"
              value={time}
              onChangeText={setTime}
            />
          </View>
        </View>

        <Button
          mode="contained"
          buttonColor={COLORS.navy}
          textColor={COLORS.onAccent}
          disabled={mutation.isPending || !doctors.data?.length}
          loading={mutation.isPending}
          onPress={request}
          style={{ marginTop: 6, borderRadius: RADIUS.md }}
          labelStyle={{ fontWeight: '700' }}
        >
          Confirm Doctor Home Visit Request
        </Button>
      </View>

      {/* Existing Appointments */}
      <Text style={s.sectionHeading}>My Home Visit Appointments</Text>
      {visits.data?.map((v: any) => (
        <View key={v.id} style={s.card}>
          <View style={styles.visitHead}>
            <View style={{ flex: 1 }}>
              <Text style={s.title}>{v.doctors?.user?.fullName || 'Consultant Doctor'}</Text>
              <Text style={s.body}>{new Date(v.scheduledAt).toLocaleString()}</Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor:
                    v.status === 'COMPLETED'
                      ? COLORS.emeraldLight
                      : v.status === 'CANCELLED'
                      ? COLORS.redLight
                      : COLORS.blueLight,
                },
              ]}
            >
              <Text
                style={{
                  color:
                    v.status === 'COMPLETED'
                      ? COLORS.emerald
                      : v.status === 'CANCELLED'
                      ? COLORS.red
                      : COLORS.primaryText,
                  fontSize: 10.5,
                  fontWeight: '800',
                }}
              >
                {v.status.replaceAll('_', ' ')}
              </Text>
            </View>
          </View>
          {v.findings && <Text style={s.body}>Clinical Findings: {v.findings}</Text>}
          {v.outcomeNotes && <Text style={s.body}>Outcome: {v.outcomeNotes}</Text>}
          {['REQUESTED', 'SCHEDULED'].includes(v.status) && (
            <Button
              mode="outlined"
              textColor={COLORS.red}
              disabled={mutation.isPending}
              style={{ borderColor: COLORS.red, marginTop: 4 }}
              onPress={() =>
                mutation.mutate({
                  endpoint: `/patients/${id}/home-visits/${v.id}/cancel`,
                  body: {},
                  cancel: true,
                })
              }
            >
              Cancel Appointment
            </Button>
          )}
        </View>
      ))}
      {!visits.isLoading && !visits.error && !visits.data?.length && (
        <Text style={s.body}>No doctor home visit requests yet.</Text>
      )}
    </WorkflowPage>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    doctorCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      padding: SPACING.md,
    },
    doctorCardSelected: {
      borderColor: COLORS.navy,
      borderWidth: 2,
      backgroundColor: COLORS.blueLight,
    },
    docTopRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
    },
    docName: { color: COLORS.textDark, fontSize: 15, fontWeight: '800' },
    pmdcBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: COLORS.emeraldLight,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADIUS.round,
    },
    pmdcText: { color: COLORS.emerald, fontSize: 10.5, fontWeight: '800' },
    docBio: { color: COLORS.textBody, fontSize: 12, lineHeight: 17 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
    specChip: { backgroundColor: COLORS.surfaceCard },
    specChipText: { color: COLORS.primaryText, fontSize: 10.5, fontWeight: '700' },
    slotLabel: { color: COLORS.textDark, fontSize: 12.5, fontWeight: '700', marginTop: 6 },
    slotWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    slotChip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: RADIUS.round,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
    },
    slotChipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
    slotText: { color: COLORS.textBody, fontSize: 12, fontWeight: '700' },
    slotTextActive: { color: COLORS.onAccent },
    customInputsRow: { flexDirection: 'row', gap: SPACING.sm },
    visitHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.round },
  });
