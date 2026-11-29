import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Avatar, Button, Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS, SPACING } from '../../theme';
import { navigate } from '../../utils/navigation';
import { AuthShell } from '../../components/auth/AuthShell';

/**
 * Oladoc-style Role Selection Screen.
 * Guides new users to Patient or Nurse registration or Clinician/Admin Invitation activation.
 */
export default function RoleSelectScreen() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const pathways = [
    {
      title: 'Patient / Family Caregiver',
      badge: 'INSTANT SIGN UP',
      subtitle: 'Book verified home nurses, specialist doctor visits, prescriptions & AI risk tracking',
      icon: 'account-heart',
      accent: COLORS.navy,
      bg: COLORS.blueLight,
      onPress: () => navigate('/auth/register', { role: 'PATIENT' }),
    },
    {
      title: 'Registered Nurse (PNC)',
      badge: 'MARKETPLACE',
      subtitle: 'Bid on home care requests, record patient vitals, e-MAR logs & CDSS risk assessments',
      icon: 'medical-bag',
      accent: COLORS.emerald,
      bg: COLORS.emeraldLight,
      onPress: () => navigate('/auth/register', { role: 'NURSE' }),
    },
    {
      title: 'Invited Doctor, Paramedic or Admin',
      badge: '7-DAY TOKEN',
      subtitle: 'Activate a hospital-issued clinical consultant, responder, or administrator invitation',
      icon: 'key-variant',
      accent: COLORS.purple,
      bg: COLORS.purpleLight,
      onPress: () => navigate('/auth/invited'),
    },
  ];

  return (
    <AuthShell
      activeTab="signup"
      eyebrow="ONBOARDING PATHWAYS"
      title="Join Healix As"
      subtitle="Choose your verified healthcare account type to continue"
      onBackPress={() => navigate('/auth/login')}
    >
      <View style={styles.list}>
        {pathways.map((item) => (
          <TouchableOpacity
            key={item.title}
            activeOpacity={0.85}
            style={[styles.roleCard, { borderLeftColor: item.accent }]}
            onPress={item.onPress}
          >
            <Avatar.Icon
              size={46}
              icon={item.icon}
              color={item.accent}
              style={{ backgroundColor: item.bg }}
            />
            <View style={{ flex: 1 }}>
              <View style={styles.roleTopRow}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <View style={[styles.badgePill, { backgroundColor: item.bg }]}>
                  <Text style={[styles.badgeText, { color: item.accent }]}>{item.badge}</Text>
                </View>
              </View>
              <Text style={styles.cardSub}>{item.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        ))}
      </View>

      <Button
        mode="text"
        onPress={() => navigate('/auth/login')}
        textColor={COLORS.primaryText}
        style={styles.backButton}
      >
        Already registered? Sign In
      </Button>
    </AuthShell>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    list: { gap: SPACING.md },
    roleCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      borderLeftWidth: 4,
      padding: SPACING.md,
    },
    roleTopRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 6,
      marginBottom: 4,
    },
    cardTitle: { color: COLORS.textDark, fontWeight: '800', fontSize: 15 },
    badgePill: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADIUS.round,
    },
    badgeText: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.4 },
    cardSub: { color: COLORS.textBody, fontSize: 12.5, lineHeight: 17 },
    backButton: { marginTop: SPACING.md },
  });
