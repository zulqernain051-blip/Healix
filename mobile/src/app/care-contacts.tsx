import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Avatar, Button, Text, TextInput } from 'react-native-paper';
import { useQuery } from '@tanstack/react-query';
import { WorkflowPage, useFlowStyles } from '../components/common/WorkflowPage';
import { apiClient } from '../api/client';
import { messagesApi } from '../api/messages.api';
import { useAuthStore } from '../store/auth';
import { navigate } from '../utils/navigation';
import { SPACING } from '../theme';

type Contact = { id: string; fullName: string; phone: string; role: string };

export default function CareContacts() {
  const user = useAuthStore(state => state.user);
  const styles = useFlowStyles();
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const result = useQuery({ queryKey: ['care-contacts', user?.id], enabled: !!user?.id, queryFn: () => apiClient.get<Contact[]>('/care-contacts') });
  const query = filter.trim().toLowerCase();
  const contacts = (result.data ?? []).filter(contact => [contact.fullName, contact.role, contact.phone].some(value => value.toLowerCase().includes(query)));

  async function message(contact: Contact) {
    setSelected(contact.id);
    setError('');
    try {
      const { id } = await messagesApi.getOrCreateThread(contact.id);
      const group = user?.role === 'NURSE' ? '(nurse)' : user?.role === 'DOCTOR' ? '(doctor)' : '(patient)';
      navigate(`/${group}/messages/chat`, { threadId: id, name: contact.fullName, role: contact.role });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The conversation could not be opened.');
    } finally { setSelected(''); }
  }

  return <WorkflowPage title="Care Contacts" subtitle="Your Healix care team and their registered numbers." loading={result.isLoading}
    error={error || (result.error instanceof Error ? result.error.message : undefined)} retry={result.error ? () => void result.refetch() : undefined}>
    <TextInput mode="outlined" label="Search by name, role or phone" value={filter} onChangeText={setFilter} autoCorrect={false} />
    {result.isSuccess && !contacts.length && <View style={styles.card}>
      <Text style={styles.title}>{query ? 'No matching contacts' : 'No care contacts yet'}</Text>
      {!query && <Text style={styles.body}>Contacts appear when a contract is active or a clinician joins your care.</Text>}
    </View>}
    {contacts.map(contact => <View key={contact.id} style={styles.card}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.md }}>
        <Avatar.Text size={44} label={contact.fullName.split(/\s+/).slice(0, 2).map(name => name[0]).join('').toUpperCase()} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{contact.fullName}</Text>
          <Text style={styles.body}>{contact.role === 'DOCTOR' ? 'Doctor' : contact.role === 'NURSE' ? 'Nurse' : 'Patient'} · {contact.phone || 'No phone registered'}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm }}>
        <Button icon="message-outline" mode="outlined" loading={selected === contact.id} disabled={!!selected} onPress={() => void message(contact)}>Message</Button>
        {!!contact.phone && <Button icon="phone-outline" mode="text" onPress={() => void Linking.openURL(`tel:${contact.phone.replace(/[^+\d]/g, '')}`).catch(() => setError('Calling is unavailable on this device.'))}>Call</Button>}
      </View>
    </View>)}
  </WorkflowPage>;
}
