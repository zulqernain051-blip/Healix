import { View } from 'react-native';
import { Avatar, Button, Text } from 'react-native-paper';
import { useQuery } from '@tanstack/react-query';
import { authApi } from '../api/auth.api';
import { AppearanceSettings } from '../components/common/AppearanceSettings';
import { WorkflowPage, useFlowStyles } from '../components/common/WorkflowPage';
import { useAuthStore } from '../store/auth';
import { useAppTheme } from '../theme/ThemeProvider';
import { navigate } from '../utils/navigation';

const roles = {
  PATIENT: 'Patient',
  NURSE: 'Nurse',
  DOCTOR: 'Doctor',
  ADMIN: 'Administrator',
  PARAMEDIC: 'Paramedic',
};

export default function AccountProfile() {
  const user = useAuthStore(state => state.user);
  const profile = useQuery({
    queryKey: ['account-profile', user?.id],
    queryFn: authApi.getMe,
    enabled: Boolean(user),
  });
  const account = profile.data || user;
  const styles = useFlowStyles();
  const { colors } = useAppTheme();
  const initials = account?.fullName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();

  return (
    <WorkflowPage title="My profile" eyebrow="HEALIX ACCOUNT"
      loading={profile.isFetching} error={profile.error?.message} retry={() => void profile.refetch()}>
      {account && (
        <View style={styles.card}>
          <Avatar.Text label={initials || '?'} size={56} color={colors.onAccent} style={{ backgroundColor: colors.navy }} />
          <Text style={styles.title}>{account.fullName}</Text>
          <Text style={styles.body}>{roles[account.role]} · {account.status.replaceAll('_', ' ').toLowerCase()}</Text>
          <Text style={styles.subtitle}>Email</Text>
          <Text style={styles.body} selectable>{account.email}</Text>
          <Text style={styles.subtitle}>Phone</Text>
          <Text style={styles.body} selectable>{account.phone}</Text>
          <View style={styles.row}>
            {account.role === 'PATIENT' && <Button mode="outlined" onPress={() => navigate('/(patient)/profile/edit')}>Edit personal information</Button>}
            {account.role === 'NURSE' && <Button mode="outlined" onPress={() => navigate('/(nurse)/profile/verification')}>PNC verification</Button>}
            {account.role === 'DOCTOR' && <Button mode="outlined" onPress={() => navigate('/(doctor)/verification')}>PMDC verification</Button>}
            {account.role === 'PARAMEDIC' && <Button mode="outlined" onPress={() => navigate('/(paramedic)/verification')}>EMT verification</Button>}
            <Button mode="outlined" onPress={() => navigate('/auth/change-password')}>Change password</Button>
            <Button mode="outlined" onPress={() => navigate('/auth/security')}>Two-step verification</Button>
          </View>
        </View>
      )}
      <AppearanceSettings />
    </WorkflowPage>
  );
}
