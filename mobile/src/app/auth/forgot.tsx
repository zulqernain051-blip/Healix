import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS } from '../../theme';
import { navigate } from '../../utils/navigation';
import { useForgotPassword } from '../../hooks/useAuth';
import { AuthShell } from '../../components/auth/AuthShell';
import { appAlert } from '../../components/common/AppDialogs';

export default function ForgotPasswordScreen() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);
  const router = useRouter();
  const forgotMutation = useForgotPassword();
  const isLoading = forgotMutation.isPending;
  const [emailOrPhone, setEmailOrPhone] = useState('');

  const handleSubmit = async () => {
    const clean = emailOrPhone.trim();
    if (!clean) {
      appAlert('Validation Error', 'Please enter your registered email or phone number.');
      return;
    }

    forgotMutation.mutate(
      { emailOrPhone: clean },
      {
        onSuccess: () => {
          appAlert(
            'OTP Dispatched',
            'A 6-digit password reset verification code has been generated and sent.',
            [{ text: 'Continue', onPress: () => navigate('/auth/reset', { emailOrPhone: clean }) }]
          );
        },
        onError: (err: any) => {
          appAlert('Error', err.message || 'Could not send reset code.');
        },
      }
    );
  };

  return (
    <AuthShell
      showTabs={false}
      eyebrow="ACCOUNT RECOVERY"
      title="Recover Password"
      subtitle="Enter your registered email or phone number to receive a 6-digit reset OTP"
      onBackPress={() => router.back()}
    >
      <TextInput
        label="Email or Phone Number"
        value={emailOrPhone}
        onChangeText={setEmailOrPhone}
        placeholder="e.g. user@gmail.com or 03001234567"
        autoCapitalize="none"
        mode="outlined"
        outlineColor={COLORS.inputBorder}
        activeOutlineColor={COLORS.navy}
        textColor={COLORS.textDark}
        left={<TextInput.Icon icon="email-outline" color={COLORS.textMuted} />}
        style={styles.input}
      />

      <Button
        mode="contained"
        buttonColor={COLORS.navy}
        textColor={COLORS.onAccent}
        loading={isLoading}
        disabled={isLoading || emailOrPhone.trim().length === 0}
        onPress={handleSubmit}
        style={styles.btn}
        contentStyle={{ paddingVertical: 6 }}
        labelStyle={{ fontWeight: '700' }}
      >
        Send 6-Digit Reset Code
      </Button>

      <Button
        mode="text"
        textColor={COLORS.primaryText}
        onPress={() => router.back()}
        style={{ marginTop: 10 }}
      >
        ‹ Back to Sign In
      </Button>
    </AuthShell>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    input: { backgroundColor: COLORS.surfaceCard, marginBottom: 16 },
    btn: { borderRadius: RADIUS.md },
  });
