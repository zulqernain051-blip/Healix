import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import { useLocalSearchParams } from 'expo-router';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS } from '../../theme';
import { navigate } from '../../utils/navigation';
import { useResendOtp, useVerifyOtp } from '../../hooks/useAuth';
import { ApiError } from '../../types/api';
import { AuthShell } from '../../components/auth/AuthShell';

export default function VerifyOtpScreen() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const params = useLocalSearchParams();
  const emailOrPhone = ((params.emailOrPhone as string) || '').trim();

  const [code, setCode] = useState('');
  const resend = useResendOtp();
  const verifyOtpMutation = useVerifyOtp();
  const isLoading = verifyOtpMutation.isPending;
  const error = verifyOtpMutation.error as ApiError | null;

  const handleVerify = () => {
    const clean = code.trim();
    if (!/^\d{6}$/.test(clean) || !emailOrPhone) return;
    verifyOtpMutation.mutate(
      { emailOrPhone, code: clean },
      {
        onSuccess: (result) => {
          navigate('/auth/login', {
            message:
              result.status === 'ACTIVE'
                ? 'Email verified. You can now sign in.'
                : result.role === 'NURSE'
                ? 'Email verified. Sign in to submit your professional verification documents.'
                : 'Email verified. Your account awaits administrator approval.',
          });
        },
      }
    );
  };

  return (
    <AuthShell
      showTabs={false}
      eyebrow="EMAIL VERIFICATION"
      title="Verify Your Account"
      subtitle={params.delivery === 'retry' ? 'Your account is ready to verify. Request a verification code below.'
        : `Enter the 6-digit verification code sent to ${emailOrPhone || 'your registered email'}`}
      onBackPress={() => navigate('/auth/login')}
    >
      <TextInput
        label="6-Digit Verification Code"
        value={code}
        maxLength={6}
        keyboardType="number-pad"
        onChangeText={(val) => {
          setCode(val.replace(/\D/g, '').slice(0, 6));
          if (error) verifyOtpMutation.reset();
        }}
        mode="outlined"
        style={styles.input}
        outlineColor={COLORS.inputBorder}
        activeOutlineColor={COLORS.navy}
        textColor={COLORS.textDark}
        left={<TextInput.Icon icon="shield-check-outline" color={COLORS.textMuted} />}
      />

      {error && (
        <HelperText type="error" visible={true} style={styles.errorText}>
          {error.message}
        </HelperText>
      )}

      <Button
        mode="contained"
        onPress={handleVerify}
        loading={isLoading}
        disabled={isLoading || !/^\d{6}$/.test(code.trim()) || !emailOrPhone}
        style={styles.button}
        contentStyle={styles.buttonContent}
        buttonColor={COLORS.navy}
        textColor={COLORS.onAccent}
        labelStyle={{ fontWeight: '700' }}
      >
        Verify Code
      </Button>

      <Button
        mode="text"
        textColor={COLORS.primaryText}
        loading={resend.isPending}
        disabled={resend.isPending || !emailOrPhone}
        onPress={() => resend.mutate({ emailOrPhone })}
        style={{ marginTop: 8 }}
      >
        Resend Verification Code
      </Button>
      {resend.isSuccess && <Text style={styles.sentText}>✓ New verification code sent.</Text>}
      {resend.error && <HelperText type="error">{resend.error.message}</HelperText>}

      <Button
        mode="text"
        onPress={() => navigate('/auth/login')}
        textColor={COLORS.textBody}
        style={styles.backButton}
      >
        ‹ Back to Sign In
      </Button>
    </AuthShell>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    input: {
      marginBottom: 14,
      backgroundColor: COLORS.surfaceCard,
      fontSize: 20,
      letterSpacing: 6,
    },
    button: { marginTop: 6, borderRadius: RADIUS.md },
    buttonContent: { paddingVertical: 6 },
    errorText: { marginBottom: 10, fontSize: 13.5, textAlign: 'center' },
    sentText: { textAlign: 'center', color: COLORS.emerald, fontWeight: '700', marginTop: 4 },
    backButton: { marginTop: 10 },
  });
