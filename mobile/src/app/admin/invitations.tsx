


import { useState } from 'react';
import { Text, TextInput, Button } from 'react-native-paper';
import { View } from 'react-native';
import { apiClient } from '../../api/client';
import { WorkflowPage, useFlowStyles } from '../../components/common/WorkflowPage';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useQuery } from '@tanstack/react-query';
import { confirmAction } from '../../components/common/AppDialogs';

type Invitation = { id: string; email: string | null; phone: string | null; role: string; expiresAt: string; usedAt: string | null };

export default function Invitations() {
  const s = useFlowStyles();
  const { colors: COLORS } = useAppTheme();

  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const history = useQuery({
    queryKey: ['admin', 'invitations'],
    queryFn: () => apiClient.get<Invitation[]>('/admin/invitations'),
  });

  const submit = async (id?: string) => {
    setBusy(true);
    setError('');
    setToken('');
    try {
      const result = id
        ? await apiClient.post<{ token: string }>(`/admin/invitations/${id}/replace`, {})
        : await apiClient.post<{ token: string }>('/admin/users/invite', { email: email.trim(), role });
      setToken(result.token);
      void history.refetch();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <WorkflowPage title="Invite an Account" error={error}>
      <View style={s.card}>
        <Text style={s.subtitle}>ONE-TIME INVITATION</Text>
        <Text style={s.title}>Create Role Invitation</Text>
        <Text style={s.body}>
          Invite a specific email. Share the resulting token privately with that person; it expires after 7 days and can be used once. They accept it from Sign In &rarr; Accept an Invitation and choose their own password.
        </Text>
        <TextInput
          mode="outlined"
          outlineColor={COLORS.inputBorder}
          activeOutlineColor={COLORS.navy}
          textColor={COLORS.textDark}
          style={s.input}
          label="Recipient email"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          left={<TextInput.Icon icon="email-outline" />}
        />
        <Text style={{ color: COLORS.textDark, fontWeight: '700', fontSize: 12.5 }}>Select Assigned Role</Text>
        <View style={s.row}>
          {['ADMIN', 'DOCTOR', 'PARAMEDIC', 'NURSE', 'PATIENT'].map(r => (
            <Button
              key={r}
              compact
              mode={role === r ? 'contained' : 'outlined'}
              buttonColor={role === r ? COLORS.navy : undefined}
              textColor={role === r ? COLORS.onAccent : COLORS.primaryText}
              onPress={() => setRole(r)}
            >
              {r}
            </Button>
          ))}
        </View>
        <Button
          mode="contained"
          buttonColor={COLORS.navy}
          textColor={COLORS.onAccent}
          disabled={busy || !email.trim() || !role}
          loading={busy}
          onPress={() => void submit()}
        >
          Create Invitation
        </Button>
      </View>
      {!!token && (
        <View style={s.successBanner}>
          <Text style={s.title}>One-time invitation token</Text>
          <Text selectable style={[s.body, { fontWeight: '700', marginTop: 4 }]}>
            {token}
          </Text>
        </View>
      )}
      <View style={s.card}>
        <Text style={s.title}>Invitation history</Text>
        {history.isLoading && <Text style={s.body}>Loading invitations…</Text>}
        {history.error && <>
          <Text accessibilityRole="alert" style={s.body}>{history.error.message}</Text>
          <Button onPress={() => void history.refetch()}>Retry</Button>
        </>}
        {history.data?.length === 0 && <Text style={s.body}>No invitations have been created.</Text>}
        {history.data?.map(invitation => (
          <View key={invitation.id} style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={s.body}>{invitation.email || invitation.phone}</Text>
              <Text style={s.subtitle}>{invitation.role} · {invitation.usedAt ? 'Accepted' : Date.parse(invitation.expiresAt) <= Date.now() ? 'Expired' : 'Pending'}</Text>
            </View>
            {!invitation.usedAt && <Button mode="outlined" compact disabled={busy} onPress={async () => {
              if (await confirmAction('Replace invitation token?', 'The previous token will stop working.')) await submit(invitation.id);
            }}>Reissue</Button>}
          </View>
        ))}
      </View>
    </WorkflowPage>
  );
}
