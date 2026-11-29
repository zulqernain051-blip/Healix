import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Button, HelperText, TextInput } from 'react-native-paper';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS } from '../../theme';
import { authApi } from '../../api/auth.api';
import { navigate } from '../../utils/navigation';
import { AuthShell } from '../../components/auth/AuthShell';

export default function InvitedRegistration() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

  const [fields, setFields] = useState({
    invitationToken: '',
    email: '',
    phone: '',
    fullName: '',
    password: '',
    cnic: '',
    professionalId: '',
  });
  const [secureTextEntry, setSecureTextEntry] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const result: any = await authApi.registerInvited({
        ...fields,
        invitationToken: fields.invitationToken.trim(),
        email: fields.email.trim(),
        phone: fields.phone.trim(),
        fullName: fields.fullName.trim(),
        cnic: fields.cnic.trim(),
        professionalId: fields.professionalId.trim() || undefined,
      });
      if (result.emailVerificationRequired) {
        navigate('/auth/verify-otp', { emailOrPhone: fields.email.trim(), ...(result.verificationEmailSent ? {} : { delivery: 'retry' }) });
      } else {
        navigate('/auth/login', { message: 'Account created. You can sign in now.' });
      }
    } catch (e: any) {
      setError(e.message || 'Activation failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      activeTab="invited"
      eyebrow="CLINICIAN & ADMIN ONBOARDING"
      title="Accept Invitation"
      subtitle="Activate your Doctor, Paramedic, or Administrator account using a 7-day token"
      onBackPress={() => navigate('/auth/login')}
    >
      <TextInput
        mode="outlined"
        outlineColor={COLORS.inputBorder}
        activeOutlineColor={COLORS.navy}
        textColor={COLORS.textDark}
        label="Invitation token"
        value={fields.invitationToken}
        onChangeText={v => setFields(f => ({ ...f, invitationToken: v }))}
        autoCapitalize="none"
        style={styles.input}
        left={<TextInput.Icon icon="key-variant" color={COLORS.textMuted} />}
      />

      <View style={isWide ? styles.gridRow : undefined}>
        <View style={isWide ? styles.gridCol : undefined}>
          <TextInput
            mode="outlined"
            outlineColor={COLORS.inputBorder}
            activeOutlineColor={COLORS.navy}
            textColor={COLORS.textDark}
            label="Full name"
            value={fields.fullName}
            onChangeText={v => setFields(f => ({ ...f, fullName: v }))}
            autoCapitalize="words"
            style={styles.input}
            left={<TextInput.Icon icon="account-outline" color={COLORS.textMuted} />}
          />
        </View>
        <View style={isWide ? styles.gridCol : undefined}>
          <TextInput
            mode="outlined"
            outlineColor={COLORS.inputBorder}
            activeOutlineColor={COLORS.navy}
            textColor={COLORS.textDark}
            label="Phone (03XXXXXXXXX)"
            value={fields.phone}
            onChangeText={v => setFields(f => ({ ...f, phone: v }))}
            keyboardType="phone-pad"
            style={styles.input}
            left={<TextInput.Icon icon="phone-outline" color={COLORS.textMuted} />}
          />
        </View>
      </View>

      <TextInput
        mode="outlined"
        outlineColor={COLORS.inputBorder}
        activeOutlineColor={COLORS.navy}
        textColor={COLORS.textDark}
        label="Invited email address"
        value={fields.email}
        onChangeText={v => setFields(f => ({ ...f, email: v }))}
        keyboardType="email-address"
        autoCapitalize="none"
        style={styles.input}
        left={<TextInput.Icon icon="email-outline" color={COLORS.textMuted} />}
      />

      <View style={isWide ? styles.gridRow : undefined}>
        <View style={isWide ? styles.gridCol : undefined}>
          <TextInput
            mode="outlined"
            outlineColor={COLORS.inputBorder}
            activeOutlineColor={COLORS.navy}
            textColor={COLORS.textDark}
            label="CNIC (XXXXX-XXXXXXX-X)"
            value={fields.cnic}
            onChangeText={v => setFields(f => ({ ...f, cnic: v }))}
            style={styles.input}
            left={<TextInput.Icon icon="card-account-details-outline" color={COLORS.textMuted} />}
          />
        </View>
        <View style={isWide ? styles.gridCol : undefined}>
          <TextInput
            mode="outlined"
            outlineColor={COLORS.inputBorder}
            activeOutlineColor={COLORS.navy}
            textColor={COLORS.textDark}
            label="PMDC / PNC / Cert ID"
            value={fields.professionalId}
            onChangeText={v => setFields(f => ({ ...f, professionalId: v }))}
            autoCapitalize="characters"
            style={styles.input}
            left={<TextInput.Icon icon="shield-account-outline" color={COLORS.textMuted} />}
          />
        </View>
      </View>

      <TextInput
        mode="outlined"
        outlineColor={COLORS.inputBorder}
        activeOutlineColor={COLORS.navy}
        textColor={COLORS.textDark}
        label="New Healix password"
        value={fields.password}
        onChangeText={v => setFields(f => ({ ...f, password: v }))}
        secureTextEntry={secureTextEntry}
        style={styles.input}
        left={<TextInput.Icon icon="lock-outline" color={COLORS.textMuted} />}
        right={
          <TextInput.Icon
            icon={secureTextEntry ? 'eye-outline' : 'eye-off-outline'}
            color={COLORS.textMuted}
            onPress={() => setSecureTextEntry(!secureTextEntry)}
          />
        }
      />

      {!!error && <HelperText type="error" visible>{error}</HelperText>}

      <Button
        mode="contained"
        buttonColor={COLORS.navy}
        textColor={COLORS.onAccent}
        loading={busy}
        disabled={busy || !fields.invitationToken.trim() || !fields.email.trim() || !fields.password}
        onPress={() => void submit()}
        style={styles.btn}
        contentStyle={{ paddingVertical: 6 }}
        labelStyle={{ fontWeight: '700' }}
      >
        Activate &amp; Create Account
      </Button>
    </AuthShell>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    gridRow: { flexDirection: 'row', gap: 10 },
    gridCol: { flex: 1 },
    input: { marginBottom: 10, backgroundColor: COLORS.surfaceCard },
    btn: { marginTop: 8, borderRadius: RADIUS.md },
  });
