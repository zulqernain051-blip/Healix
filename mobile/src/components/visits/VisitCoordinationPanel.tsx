import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Linking, View } from 'react-native';
import { Button, Checkbox, Portal, SegmentedButtons, Text, TextInput } from 'react-native-paper';
import { apiClient } from '../../api/client';
import { navigate } from '../../utils/navigation';
import { ClinicalDialog } from '../common/ClinicalDialog';
import { useFlowStyles } from '../common/WorkflowPage';
import { useAppTheme } from '../../theme/ThemeProvider';

type Consultation = { threadId: string; doctor: { fullName: string; phone: string }; hospital: string; distanceKm: number };
type Frequency = 'DAILY' | 'WEEKLY' | 'BIWEEKLY';

export function VisitCoordinationPanel({ visitId }: { visitId: string }) {
  const styles = useFlowStyles();
  const { colors } = useAppTheme();
  const [dialog, setDialog] = useState<'dispatch' | 'follow-up' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [consult, setConsult] = useState<Consultation>();
  const [frequency, setFrequency] = useState<Frequency>('WEEKLY');
  const [count, setCount] = useState('1');
  const [agreed, setAgreed] = useState(false);
  const [dispatchId, setDispatchId] = useState('');
  const endpoint = `/visits/${visitId}`;
  const tracking = useQuery({ queryKey: ['visit-dispatch', dispatchId], enabled: !!dispatchId,
    queryFn: () => apiClient.get<{ status: string; destinationHospital: string; ambulance: { vehicleNumber: string } | null }>(`/dispatch/${dispatchId}/tracking`),
    refetchInterval: query => ['COMPLETED', 'CANCELLED'].includes(query.state.data?.status ?? '') ? false : 5000 });

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try { await task(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'The action could not be completed.'); }
    finally { setBusy(false); }
  }

  return <View style={styles.card}>
    <Text style={styles.title}>Coordinate Care</Text>
    <Text style={styles.body}>Reach an available hospital doctor, record an agreed follow-up plan, or request transport from the Healix fleet.</Text>
    <Button mode="outlined" icon="doctor" disabled={busy} onPress={() => void run(async () => setConsult(await apiClient.post<Consultation>(`${endpoint}/consult-doctor`, {})))}>Find Available Doctor</Button>
    {consult && <>
      <Text style={styles.sectionHeading}>{consult.doctor.fullName}</Text>
      <Text style={styles.body}>{consult.hospital} · {consult.distanceKm.toFixed(1)} km from this visit</Text>
      <Button icon="message-outline" onPress={() => navigate('/(nurse)/messages/chat', { threadId: consult.threadId, name: consult.doctor.fullName, role: 'DOCTOR' })}>Open Consultation Chat</Button>
      {!!consult.doctor.phone && <Button icon="phone-outline" onPress={() => void Linking.openURL(`tel:${consult.doctor.phone.replace(/[^+\d]/g, '')}`).catch(() => setError('Calling is unavailable on this device.'))}>Call Doctor</Button>}
    </>}
    <Button mode="outlined" icon="calendar-sync" disabled={busy} onPress={() => { setError(''); setDialog('follow-up'); }}>Set Follow-up Visits</Button>
    <Button mode="outlined" icon="ambulance" textColor={colors.red} disabled={busy} onPress={() => { setError(''); setDialog('dispatch'); }}>Request Emergency Dispatch</Button>
    {!dialog && !!error && <Text accessibilityRole="alert" style={{ color: colors.red }}>{error}</Text>}
    {!!notice && <Text accessibilityLiveRegion="polite" style={styles.body}>{notice}</Text>}
    {tracking.data && <Text style={styles.body}>{tracking.data.status.replaceAll('_', ' ')} · {tracking.data.ambulance?.vehicleNumber ?? 'No vehicle assigned'} · {tracking.data.destinationHospital}</Text>}
    <Portal><ClinicalDialog visible={dialog !== null} dismissable={!busy} onDismiss={() => setDialog(null)}>
      <ClinicalDialog.Title>{dialog === 'dispatch' ? 'Request Emergency Dispatch' : 'Recurring Follow-up Visits'}</ClinicalDialog.Title>
      <ClinicalDialog.Content>
        {dialog === 'dispatch' ? <Text style={styles.body}>Healix will request a fleet ambulance and route to an available network hospital. If transport is pending, a crew has yet to be assigned.</Text> : <>
          <Text style={styles.body}>Record the follow-up plan after discussion with the doctor. Visits continue at the existing contract rate.</Text>
          <SegmentedButtons value={frequency} onValueChange={value => setFrequency(value as Frequency)} buttons={[{ value: 'DAILY', label: 'Daily' }, { value: 'WEEKLY', label: 'Weekly' }, { value: 'BIWEEKLY', label: 'Every 2 weeks' }]} />
          <TextInput mode="outlined" label="Additional visits (1–12)" value={count} keyboardType="number-pad" onChangeText={setCount} />
          <Checkbox.Item label="Patient agreed to the plan and rate" status={agreed ? 'checked' : 'unchecked'} onPress={() => setAgreed(value => !value)} />
        </>}
        {!!error && <Text accessibilityRole="alert" style={{ color: colors.red }}>{error}</Text>}
      </ClinicalDialog.Content>
      <ClinicalDialog.Actions>
        <Button disabled={busy} onPress={() => setDialog(null)}>Cancel</Button>
        <Button mode="contained" loading={busy} disabled={busy || (dialog === 'follow-up' && (!agreed || !/^(?:[1-9]|1[0-2])$/.test(count)))} onPress={() => void run(async () => {
          if (dialog === 'dispatch') {
            const dispatch = await apiClient.post<{ id: string; status: string }>(`${endpoint}/dispatch-ambulance`, {});
            setDispatchId(dispatch.id);
            setNotice(dispatch.status === 'PENDING' ? 'Dispatch request is pending assignment.' : `Dispatch status: ${dispatch.status.replaceAll('_', ' ').toLowerCase()}.`);
          } else {
            await apiClient.put(`${endpoint}/recurrence-plan`, { frequency, additionalVisits: Number(count), patientAgreed: agreed });
            setNotice('Follow-up visits were added to the contract plan.');
          }
          setDialog(null);
        })}>{dialog === 'dispatch' ? 'Request Dispatch' : 'Save Plan'}</Button>
      </ClinicalDialog.Actions>
    </ClinicalDialog></Portal>
  </View>;
}
