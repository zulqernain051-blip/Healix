import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, HelperText, TextInput } from 'react-native-paper';
import { useLocalSearchParams } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS } from '../../theme';
import { authApi } from '../../api/auth.api';
import { useAuthStore } from '../../store/auth';
import { navigate } from '../../utils/navigation';
import { AuthShell } from '../../components/auth/AuthShell';

export default function MfaVerifyScreen() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const { emailOrPhone } = useLocalSearchParams<{ emailOrPhone: string }>();
  const [code, setCode] = useState('');
  const setSession = useAuthStore((state) => state.setSession);

  const mfaMutation = useMutation({
    mutationFn: (data: { emailOrPhone: string; code: string }) => authApi.verifyMfaLogin(data),
    onSuccess: async (res) => {
      await setSession(res.user, res.tokens.accessToken, res.tokens.refreshToken);
    },
  });

  const handleVerify = () => {
    const clean = code.trim();
    if (clean.length !== 6) return;
    mfaMutation.mutate({ emailOrPhone: (emailOrPhone || '').trim(), code: clean });
  };

  return (
    <AuthShell
      showTabs={false}
      eyebrow="TWO-STEP SECURITY"
      title="MFA Verification"
      subtitle={`Enter the 6-digit security code sent to ${emailOrPhone || 'your email'}`}
      onBackPress={() => navigate('/auth/login')}
    >
      <TextInput
        label="6-Digit MFA Code"
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
        mode="outlined"
        keyboardType="number-pad"
        maxLength={6}
        style={styles.input}
        outlineColor={COLORS.inputBorder}
        activeOutlineColor={COLORS.navy}
        textColor={COLORS.textDark}
        left={<TextInput.Icon icon="shield-lock-outline" color={COLORS.textMuted} />}
      />
      {mfaMutation.error && (
        <HelperText type="error" visible={true}>
          {(mfaMutation.error as any).message || 'Invalid code'}
        </HelperText>
      )}
      <Button
        mode="contained"
        onPress={handleVerify}
        loading={mfaMutation.isPending}
        disabled={mfaMutation.isPending || code.trim().length !== 6}
        style={styles.button}
        contentStyle={{ paddingVertical: 6 }}
        buttonColor={COLORS.navy}
        textColor={COLORS.onAccent}
        labelStyle={{ fontWeight: '700' }}
      >
        Verify &amp; Sign In
      </Button>
      <Button
        mode="text"
        textColor={COLORS.primaryText}
        onPress={() => navigate('/auth/login')}
        style={{ marginTop: 10 }}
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
    button: { marginTop: 8, borderRadius: RADIUS.md },
  });
