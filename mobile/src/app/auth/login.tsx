import { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import { useLocalSearchParams } from 'expo-router';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS, SPACING } from '../../theme';
import { navigate } from '../../utils/navigation';
import { useLogin } from '../../hooks/useAuth';
import { ApiError } from '../../types/api';
import { GoogleSignInButton } from '../../components/auth/GoogleSignInButton';
import { AuthShell } from '../../components/auth/AuthShell';
import { authApi } from '../../api/auth.api';
import { useAuthStore } from '../../store/auth';

/**
 * Clinical Login Screen.
 * Renders responsive Split-Screen on Web / Tablet and Top-Blue Hero Card on Mobile.
 */
export default function LoginScreen() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const params = useLocalSearchParams<{ message?: string }>();
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [secureTextEntry, setSecureTextEntry] = useState(true);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const setSession = useAuthStore(state => state.setSession);

  const loginMutation = useLogin();
  const isLoading = loginMutation.isPending;
  const error = loginMutation.error as ApiError | null;

  const handleLogin = () => {
    const cleanId = emailOrPhone.trim();
    if (!cleanId || !password) return;
    loginMutation.mutate(
      { emailOrPhone: cleanId, password },
      {
        onSuccess: (data: any) => {
          if (data.mfaRequired) {
            navigate('/auth/mfa-verify', { emailOrPhone: cleanId });
          }
        },
        onError: (err: any) => {
          if (err.message && err.message.includes('verify your OTP')) {
            navigate('/auth/verify-otp', { emailOrPhone: cleanId });
          }
        },
      }
    );
  };

  const handleGoogleCredential = async (credential: string) => {
    setGoogleBusy(true);
    setGoogleError('');
    try {
      const result = await authApi.googleLogin({ credential });
      if (result.mfaRequired) {
        navigate('/auth/mfa-verify', { emailOrPhone: result.email });
      } else {
        await setSession(result.user, result.tokens.accessToken, result.tokens.refreshToken);
      }
    } catch (err: any) {
      setGoogleError(err.message || 'Google sign-in failed.');
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <AuthShell
      activeTab="login"
      eyebrow="HEALIX CARE PORTAL"
      title="Welcome Back"
      subtitle="Sign in to access your Patient, Nurse, Doctor, Paramedic, or Admin portal"
    >
      {!!params.message && (
        <View style={styles.infoBanner}>
          <Text style={styles.infoBannerText}>{params.message}</Text>
        </View>
      )}

      <TextInput
        label="Email or Phone Number"
        value={emailOrPhone}
        onChangeText={(val) => {
          setEmailOrPhone(val);
          if (error) loginMutation.reset();
        }}
        mode="outlined"
        keyboardType="email-address"
        autoCapitalize="none"
        left={<TextInput.Icon icon="email-outline" color={COLORS.textMuted} />}
        style={styles.input}
        outlineColor={COLORS.inputBorder}
        activeOutlineColor={COLORS.navy}
        textColor={COLORS.textDark}
      />

      <TextInput
        label="Password"
        value={password}
        onChangeText={(val) => {
          setPassword(val);
          if (error) loginMutation.reset();
        }}
        mode="outlined"
        secureTextEntry={secureTextEntry}
        left={<TextInput.Icon icon="lock-outline" color={COLORS.textMuted} />}
        right={
          <TextInput.Icon
            icon={secureTextEntry ? 'eye-outline' : 'eye-off-outline'}
            color={COLORS.textMuted}
            onPress={() => setSecureTextEntry(!secureTextEntry)}
          />
        }
        style={styles.input}
        outlineColor={COLORS.inputBorder}
        activeOutlineColor={COLORS.navy}
        textColor={COLORS.textDark}
      />

      <View style={styles.utilityRow}>
        <Text style={styles.utilityNote}>Encrypted session · 2FA ready</Text>
        <TouchableOpacity
          onPress={() => {
            loginMutation.reset();
            navigate('/auth/forgot');
          }}
        >
          <Text style={styles.forgotText}>Forgot Password?</Text>
        </TouchableOpacity>
      </View>

      {error && (
        <HelperText type="error" visible={true} style={styles.errorText}>
          {error.message}
        </HelperText>
      )}

      <Button
        mode="contained"
        onPress={handleLogin}
        loading={isLoading}
        disabled={isLoading || !emailOrPhone.trim() || !password}
        style={styles.button}
        contentStyle={styles.buttonContent}
        buttonColor={COLORS.navy}
        textColor={COLORS.onAccent}
        labelStyle={{ fontWeight: '700' }}
      >
        Sign In
      </Button>

      <GoogleSignInButton
        onCredential={handleGoogleCredential}
        onError={setGoogleError}
        disabled={googleBusy || isLoading}
      />
      {!!googleError && <HelperText type="error" visible>{googleError}</HelperText>}

      <Button
        mode="outlined"
        icon="key-variant"
        textColor={COLORS.primaryText}
        style={styles.inviteBtn}
        onPress={() => navigate('/auth/invited')}
      >
        Accept an Invitation Token
      </Button>

      <View style={styles.footer}>
        <Text style={styles.footerText}>New to Healix? </Text>
        <Text
          style={styles.link}
          onPress={() => {
            loginMutation.reset();
            navigate('/auth/role-select');
          }}
        >
          Create Account
        </Text>
      </View>
    </AuthShell>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    infoBanner: {
      backgroundColor: COLORS.emeraldLight,
      borderColor: COLORS.emerald,
      borderWidth: 1,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      marginBottom: 14,
    },
    infoBannerText: { color: COLORS.emerald, fontSize: 13, fontWeight: '700' },
    input: { marginBottom: 12, backgroundColor: COLORS.surfaceCard },
    utilityRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    utilityNote: { color: COLORS.textMuted, fontSize: 11.5, fontWeight: '600' },
    forgotText: { color: COLORS.primaryText, fontWeight: '700', fontSize: 12.5 },
    button: { marginTop: 4, borderRadius: RADIUS.md },
    buttonContent: { paddingVertical: 6 },
    errorText: { marginBottom: 8, fontSize: 13 },
    inviteBtn: { marginTop: 12, borderColor: COLORS.inputBorder, borderRadius: RADIUS.md },
    footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 16 },
    footerText: { color: COLORS.textBody, fontSize: 13.5 },
    link: { color: COLORS.primaryText, fontWeight: '800', fontSize: 13.5 },
  });
