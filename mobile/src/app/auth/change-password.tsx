import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS } from '../../theme';
import { useChangePassword } from '../../hooks/useAuth';
import { AuthShell } from '../../components/auth/AuthShell';
import { appAlert } from '../../components/common/AppDialogs';

export default function ChangePasswordScreen() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);
  const router = useRouter();
  const changeMutation = useChangePassword();
  const isLoading = changeMutation.isPending;

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [hideOld, setHideOld] = useState(true);
  const [hideNew, setHideNew] = useState(true);
  const [hideConfirm, setHideConfirm] = useState(true);

  const handleSubmit = async () => {
    if (oldPassword.trim().length === 0) {
      appAlert('Validation Error', 'Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      appAlert('Validation Error', 'New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      appAlert('Validation Error', 'Passwords do not match.');
      return;
    }

    changeMutation.mutate(
      { oldPassword, newPassword },
      {
        onSuccess: () => {
          appAlert(
            'Password Updated',
            'Your password has been updated. Please sign in again.',
            [{ text: 'OK', onPress: () => router.replace('/auth/login') }]
          );
        },
        onError: (err: any) => appAlert('Change Password Failed', err.message || 'Unable to update password.'),
      }
    );
  };

  return (
    <AuthShell
      showTabs={false}
      eyebrow="ACCOUNT SECURITY"
      title="Change Password"
      subtitle="Update your Healix sign-in credentials safely"
      onBackPress={() => router.back()}
    >
      <TextInput
        label="Current Password"
        value={oldPassword}
        onChangeText={setOldPassword}
        secureTextEntry={hideOld}
        mode="outlined"
        outlineColor={COLORS.inputBorder}
        activeOutlineColor={COLORS.navy}
        textColor={COLORS.textDark}
        left={<TextInput.Icon icon="lock-outline" color={COLORS.textMuted} />}
        right={
          <TextInput.Icon
            icon={hideOld ? 'eye-outline' : 'eye-off-outline'}
            color={COLORS.textMuted}
            onPress={() => setHideOld(!hideOld)}
          />
        }
        style={styles.input}
      />

      <TextInput
        label="New Password"
        value={newPassword}
        onChangeText={setNewPassword}
        secureTextEntry={hideNew}
        placeholder="Min 8 chars, 1 number, 1 symbol"
        mode="outlined"
        outlineColor={COLORS.inputBorder}
        activeOutlineColor={COLORS.navy}
        textColor={COLORS.textDark}
        left={<TextInput.Icon icon="lock-plus-outline" color={COLORS.textMuted} />}
        right={
          <TextInput.Icon
            icon={hideNew ? 'eye-outline' : 'eye-off-outline'}
            color={COLORS.textMuted}
            onPress={() => setHideNew(!hideNew)}
          />
        }
        style={styles.input}
      />

      <TextInput
        label="Confirm New Password"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        secureTextEntry={hideConfirm}
        mode="outlined"
        outlineColor={COLORS.inputBorder}
        activeOutlineColor={COLORS.navy}
        textColor={COLORS.textDark}
        left={<TextInput.Icon icon="lock-check-outline" color={COLORS.textMuted} />}
        right={
          <TextInput.Icon
            icon={hideConfirm ? 'eye-outline' : 'eye-off-outline'}
            color={COLORS.textMuted}
            onPress={() => setHideConfirm(!hideConfirm)}
          />
        }
        style={styles.input}
      />

      <Button
        mode="contained"
        buttonColor={COLORS.navy}
        textColor={COLORS.onAccent}
        loading={isLoading}
        disabled={isLoading || oldPassword.trim().length === 0 || newPassword.length === 0}
        onPress={handleSubmit}
        style={styles.btn}
        contentStyle={{ paddingVertical: 6 }}
        labelStyle={{ fontWeight: '700' }}
      >
        Update Password
      </Button>

      <Button
        mode="outlined"
        textColor={COLORS.textBody}
        style={{ borderColor: COLORS.inputBorder, borderRadius: RADIUS.md, marginTop: 12 }}
        onPress={() => router.back()}
      >
        Cancel
      </Button>
    </AuthShell>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    input: { backgroundColor: COLORS.surfaceCard, marginBottom: 14 },
    btn: { borderRadius: RADIUS.md },
  });
