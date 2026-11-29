import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, TextInput } from 'react-native-paper';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS } from '../../theme';
import { navigate } from '../../utils/navigation';
import { useResetPassword } from '../../hooks/useAuth';
import { AuthShell } from '../../components/auth/AuthShell';
import { appAlert } from '../../components/common/AppDialogs';

export default function ResetPasswordScreen() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);
  const router = useRouter();
  const { emailOrPhone } = useLocalSearchParams<{ emailOrPhone: string }>();
  const resetMutation = useResetPassword();
  const isLoading = resetMutation.isPending;

  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [hideNew, setHideNew] = useState(true);
  const [hideConfirm, setHideConfirm] = useState(true);

  const handleSubmit = async () => {
    if (code.trim().length !== 6) {
      appAlert('Validation Error', 'Verification code must be exactly 6 digits.');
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

    resetMutation.mutate(
      { emailOrPhone: (emailOrPhone || '').trim(), code: code.trim(), password: newPassword },
      {
        onSuccess: () => {
          appAlert(
            'Password Reset Successful',
            'Your account password has been updated. Please sign in with your new credentials.',
            [{ text: 'Sign In', onPress: () => navigate('/auth/login', { message: 'Password updated. Sign in below.' }) }]
          );
        },
        onError: (err: any) => appAlert('Reset Failed', err.message || 'Unable to reset password.'),
      }
    );
  };

  return (
    <AuthShell
      showTabs={false}
      eyebrow="PASSWORD RESET"
      title="Set New Password"
      subtitle={`Enter the 6-digit OTP code sent to ${emailOrPhone || 'your email/phone'}`}
      onBackPress={() => router.replace('/auth/login')}
    >
      <TextInput
        label="6-Digit OTP Reset Code"
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
        keyboardType="numeric"
        placeholder="123456"
        maxLength={6}
        mode="outlined"
        outlineColor={COLORS.inputBorder}
        activeOutlineColor={COLORS.navy}
        textColor={COLORS.textDark}
        left={<TextInput.Icon icon="shield-key-outline" color={COLORS.textMuted} />}
        style={styles.otpInput}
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
        left={<TextInput.Icon icon="lock-outline" color={COLORS.textMuted} />}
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
        disabled={isLoading || code.trim().length !== 6 || newPassword.length === 0}
        onPress={handleSubmit}
        style={styles.btn}
        contentStyle={{ paddingVertical: 6 }}
        labelStyle={{ fontWeight: '700' }}
      >
        Confirm &amp; Save Password
      </Button>

      <Button
        mode="text"
        textColor={COLORS.primaryText}
        onPress={() => router.replace('/auth/login')}
        style={{ marginTop: 10 }}
      >
        Cancel &amp; Back to Sign In
      </Button>
    </AuthShell>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    otpInput: { backgroundColor: COLORS.surfaceCard, marginBottom: 14, fontSize: 18, letterSpacing: 4 },
    input: { backgroundColor: COLORS.surfaceCard, marginBottom: 14 },
    btn: { borderRadius: RADIUS.md },
  });
