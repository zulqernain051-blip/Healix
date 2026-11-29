import { useState } from 'react';
import { StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS, SPACING } from '../../theme';
import { navigate } from '../../utils/navigation';
import { useRegister } from '../../hooks/useAuth';
import { ApiError } from '../../types/api';
import { AuthShell } from '../../components/auth/AuthShell';

export default function RegisterScreen() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

  const params = useLocalSearchParams();
  const initialRole = params.role === 'NURSE' ? 'NURSE' : 'PATIENT';
  const [role, setRole] = useState<'PATIENT' | 'NURSE'>(initialRole);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [cnic, setCnic] = useState('');
  const [pncNumber, setPncNumber] = useState('');

  const [secureTextEntry, setSecureTextEntry] = useState(true);
  const registerMutation = useRegister();
  const isLoading = registerMutation.isPending;
  const error = registerMutation.error as ApiError | null;

  const formatCnic = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 13);
    if (digits.length <= 5) return digits;
    if (digits.length <= 12) return digits.slice(0, 5) + '-' + digits.slice(5);
    return digits.slice(0, 5) + '-' + digits.slice(5, 12) + '-' + digits.slice(12);
  };

  const handleCnicChange = (val: string) => {
    setCnic(formatCnic(val));
    if (error) registerMutation.reset();
  };

  const isEmailValid = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
  const isPhoneValid = (val: string) => /^03\d{9}$/.test(val.trim());
  const isCnicValid = (val: string) => /^\d{5}-\d{7}-\d{1}$/.test(val.trim());
  const hasMinLen = password.length >= 8;
  const hasDigit = /[0-9]/.test(password);
  const hasSymbol = /[!@#$%^&*()[\]{}|_+=;:"'<>,.?/~`\-]/.test(password);
  const isPasswordValid = (val: string) =>
    /^(?=.*[0-9])(?=.*[!@#$%^&*()[\]{}|_+=;:"'<>,.?/~`\-]).{8,}$/.test(val);

  const isFormValid = () => {
    if (!fullName.trim() || fullName.trim().length < 3) return false;
    if (!isEmailValid(email)) return false;
    if (!isPhoneValid(phone)) return false;
    if (!isPasswordValid(password)) return false;
    if (!isCnicValid(cnic)) return false;
    if (role === 'NURSE' && !pncNumber.trim()) return false;
    return true;
  };

  const handleRegister = async () => {
    if (!isFormValid()) return;
    const payload: any = {
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password,
      role,
      cnic: cnic.trim(),
    };
    if (role === 'NURSE') payload.pncNumber = pncNumber.trim();

    registerMutation.mutate(payload, {
      onSuccess: () => {
        navigate('/auth/verify-otp', { emailOrPhone: email.trim() });
      },
    });
  };

  return (
    <AuthShell
      activeTab="signup"
      eyebrow={role === 'NURSE' ? 'NURSE ONBOARDING (PNC)' : 'PATIENT REGISTRATION'}
      title="Create Account"
      subtitle={`Registering as a ${role === 'NURSE' ? 'Registered Nurse (PNC)' : 'Patient / Family Caregiver'}`}
      onBackPress={() => navigate('/auth/role-select')}
    >
      {/* Inline Role Switcher */}
      <View style={styles.roleSwitch}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.roleChip, role === 'PATIENT' && styles.roleChipActive]}
          onPress={() => setRole('PATIENT')}
        >
          <Ionicons
            name="heart-outline"
            size={15}
            color={role === 'PATIENT' ? COLORS.onAccent : COLORS.textBody}
          />
          <Text style={[styles.roleChipText, role === 'PATIENT' && styles.roleChipTextActive]}>
            Patient
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.roleChip, role === 'NURSE' && styles.roleChipActive]}
          onPress={() => setRole('NURSE')}
        >
          <Ionicons
            name="medkit-outline"
            size={15}
            color={role === 'NURSE' ? COLORS.onAccent : COLORS.textBody}
          />
          <Text style={[styles.roleChipText, role === 'NURSE' && styles.roleChipTextActive]}>
            Nurse (PNC)
          </Text>
        </TouchableOpacity>
      </View>

      <View style={isWide ? styles.gridRow : undefined}>
        <View style={isWide ? styles.gridCol : undefined}>
          <TextInput
            label="Full Name"
            value={fullName}
            onChangeText={(val) => {
              setFullName(val);
              if (error) registerMutation.reset();
            }}
            mode="outlined"
            error={fullName.length > 0 && fullName.trim().length < 3}
            left={<TextInput.Icon icon="account-outline" color={COLORS.textMuted} />}
            style={styles.input}
            outlineColor={COLORS.inputBorder}
            activeOutlineColor={COLORS.navy}
            textColor={COLORS.textDark}
          />
          {fullName.length > 0 && fullName.trim().length < 3 && (
            <HelperText type="error" visible style={styles.fieldError}>
              Full name must be at least 3 characters
            </HelperText>
          )}
        </View>

        <View style={isWide ? styles.gridCol : undefined}>
          <TextInput
            label="Phone Number"
            value={phone}
            placeholder="03001234567"
            onChangeText={(val) => {
              setPhone(val);
              if (error) registerMutation.reset();
            }}
            mode="outlined"
            keyboardType="phone-pad"
            error={phone.length > 0 && !isPhoneValid(phone)}
            left={<TextInput.Icon icon="phone-outline" color={COLORS.textMuted} />}
            style={styles.input}
            outlineColor={COLORS.inputBorder}
            activeOutlineColor={COLORS.navy}
            textColor={COLORS.textDark}
          />
          {phone.length > 0 && !isPhoneValid(phone) && (
            <HelperText type="error" visible style={styles.fieldError}>
              Must start with 03 (11 digits)
            </HelperText>
          )}
        </View>
      </View>

      <TextInput
        label="Email Address"
        value={email}
        onChangeText={(val) => {
          setEmail(val);
          if (error) registerMutation.reset();
        }}
        mode="outlined"
        keyboardType="email-address"
        autoCapitalize="none"
        error={email.length > 0 && !isEmailValid(email)}
        left={<TextInput.Icon icon="email-outline" color={COLORS.textMuted} />}
        style={styles.input}
        outlineColor={COLORS.inputBorder}
        activeOutlineColor={COLORS.navy}
        textColor={COLORS.textDark}
      />
      {email.length > 0 && !isEmailValid(email) && (
        <HelperText type="error" visible style={styles.fieldError}>
          Enter a valid email address
        </HelperText>
      )}

      <View style={isWide ? styles.gridRow : undefined}>
        <View style={isWide ? styles.gridCol : undefined}>
          <TextInput
            label="CNIC Number"
            value={cnic}
            placeholder="37405-1234567-1"
            onChangeText={handleCnicChange}
            mode="outlined"
            keyboardType="numeric"
            maxLength={15}
            error={cnic.length > 0 && !isCnicValid(cnic)}
            left={<TextInput.Icon icon="card-account-details-outline" color={COLORS.textMuted} />}
            style={styles.input}
            outlineColor={COLORS.inputBorder}
            activeOutlineColor={COLORS.navy}
            textColor={COLORS.textDark}
          />
          {cnic.length > 0 && !isCnicValid(cnic) && (
            <HelperText type="error" visible style={styles.fieldError}>
              Format: XXXXX-XXXXXXX-X
            </HelperText>
          )}
        </View>

        {role === 'NURSE' && (
          <View style={isWide ? styles.gridCol : undefined}>
            <TextInput
              label="PNC Registration No."
              value={pncNumber}
              onChangeText={(val) => {
                setPncNumber(val);
                if (error) registerMutation.reset();
              }}
              mode="outlined"
              error={pncNumber.length > 0 && !pncNumber.trim()}
              left={<TextInput.Icon icon="shield-account-outline" color={COLORS.textMuted} />}
              style={styles.input}
              outlineColor={COLORS.inputBorder}
              activeOutlineColor={COLORS.navy}
              textColor={COLORS.textDark}
            />
            {pncNumber.length > 0 && !pncNumber.trim() && (
              <HelperText type="error" visible style={styles.fieldError}>
                PNC registration number is required
              </HelperText>
            )}
          </View>
        )}
      </View>

      <TextInput
        label="Password"
        value={password}
        onChangeText={(val) => {
          setPassword(val);
          if (error) registerMutation.reset();
        }}
        mode="outlined"
        secureTextEntry={secureTextEntry}
        error={password.length > 0 && !isPasswordValid(password)}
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

      <View style={styles.strengthRow}>
        {[
          { ok: hasMinLen, label: '8+ characters' },
          { ok: hasDigit, label: '1 number' },
          { ok: hasSymbol, label: '1 symbol' },
        ].map((rule) => (
          <View
            key={rule.label}
            style={[styles.strengthPill, rule.ok && styles.strengthPillOk]}
          >
            <Ionicons
              name={rule.ok ? 'checkmark-circle' : 'ellipse-outline'}
              size={12}
              color={rule.ok ? COLORS.emerald : COLORS.textMuted}
            />
            <Text style={[styles.strengthText, rule.ok && { color: COLORS.emerald }]}>
              {rule.label}
            </Text>
          </View>
        ))}
      </View>

      {error && (
        <HelperText type="error" visible style={styles.errorText}>
          {error.message}
        </HelperText>
      )}

      <Button
        mode="contained"
        onPress={handleRegister}
        loading={isLoading}
        disabled={isLoading || !isFormValid()}
        style={styles.button}
        contentStyle={styles.buttonContent}
        buttonColor={COLORS.navy}
        textColor={COLORS.onAccent}
        labelStyle={{ fontWeight: '700' }}
      >
        Register &amp; Send Email OTP
      </Button>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Already have an account? </Text>
        <Text
          style={styles.link}
          onPress={() => {
            registerMutation.reset();
            navigate('/auth/login');
          }}
        >
          Sign In
        </Text>
      </View>
    </AuthShell>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    roleSwitch: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 8,
    },
    roleChip: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: RADIUS.md,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
    },
    roleChipActive: {
      backgroundColor: COLORS.navy,
      borderColor: COLORS.navy,
    },
    roleChipText: {
      color: COLORS.textBody,
      fontSize: 13,
      fontWeight: '700',
    },
    roleChipTextActive: {
      color: COLORS.onAccent,
    },
    gridRow: {
      flexDirection: 'row',
      gap: SPACING.sm,
    },
    gridCol: {
      flex: 1,
    },
    input: { marginBottom: 4, marginTop: 8, backgroundColor: COLORS.surfaceCard },
    fieldError: { marginBottom: 2, fontSize: 12 },
    strengthRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 8,
    },
    strengthPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADIUS.round,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
    },
    strengthPillOk: {
      backgroundColor: COLORS.emeraldLight,
      borderColor: COLORS.emerald,
    },
    strengthText: {
      color: COLORS.textMuted,
      fontSize: 11,
      fontWeight: '600',
    },
    button: { marginTop: 14, borderRadius: RADIUS.md },
    buttonContent: { paddingVertical: 6 },
    errorText: { marginTop: 8, marginBottom: 4, fontSize: 13, textAlign: 'center' },
    footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 16 },
    footerText: { color: COLORS.textBody, fontSize: 13.5 },
    link: { color: COLORS.primaryText, fontWeight: '800', fontSize: 13.5 },
  });
