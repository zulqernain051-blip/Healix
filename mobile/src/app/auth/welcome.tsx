import React from 'react';
import { ScrollView, StatusBar, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS, SPACING } from '../../theme';
import { navigate } from '../../utils/navigation';
import { ThemeToggleButton } from '../../components/common/AppearanceSettings';

const HIGHLIGHTS = [
  {
    icon: 'medkit-outline' as const,
    title: 'Verified Home Nursing Marketplace',
    body: 'Compare PNC-verified nurses, review transparent PKR bids, and verify home arrival via QR or GPS.',
  },
  {
    icon: 'person-add-outline' as const,
    title: 'PMDC Doctor Home Visits & Escalations',
    body: 'Book specialist home appointments or trigger 5m/15m SLA physician reviews on abnormal vitals.',
  },
  {
    icon: 'analytics-outline' as const,
    title: 'Multi-Modal AI Clinical Triage (CDSS)',
    body: 'Real-time vitals fusion scoring detects deterioration early with full clinical audit trails.',
  },
  {
    icon: 'car-outline' as const,
    title: '24/7 Paramedic Emergency Dispatch',
    body: 'Instant ambulance dispatch with live GPS telemetry, hospital routing, and care-team chat.',
  },
];

/**
 * FYP Screen 7.1 — Welcome & Landing Gate.
 * Presents Healix's verified healthcare ecosystem and routes users to Sign In, Sign Up, or Invitation activation.
 */
export default function WelcomeGateScreen() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);
  const insets = useSafeAreaInsets();
  const topPad = Math.max(insets.top, StatusBar.currentHeight ?? 24) + SPACING.md;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <StatusBar barStyle="light-content" />

      <LinearGradient
        colors={[COLORS.navyDark, COLORS.navy]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: topPad }]}
      >
        <View style={styles.topRow}>
          <View style={styles.logoWrap}>
            <View style={styles.logoBadge}>
              <Text style={styles.logoText}>H</Text>
            </View>
            <Text style={styles.brandName}>Healix</Text>
          </View>
          <ThemeToggleButton compact inverse />
        </View>

        <Text style={styles.eyebrow}>HOME HEALTHCARE &amp; TRIAGE PLATFORM</Text>
        <Text style={styles.headline}>Clinical care at your doorstep, connected 24/7.</Text>
        <Text style={styles.subheadline}>
          Built for Patients, PNC Registered Nurses, PMDC Consultants, Paramedics, and Operations Admins.
        </Text>

        <View style={styles.ctaRow}>
          <Button
            mode="contained"
            buttonColor={COLORS.accentBlue}
            textColor="#06294B"
            style={styles.primaryCta}
            labelStyle={{ fontWeight: '800' }}
            onPress={() => navigate('/auth/login')}
          >
            Sign In
          </Button>
          <Button
            mode="outlined"
            textColor={COLORS.headerText}
            style={styles.secondaryCta}
            labelStyle={{ fontWeight: '700' }}
            onPress={() => navigate('/auth/role-select')}
          >
            Create Account
          </Button>
        </View>
      </LinearGradient>

      <View style={styles.body}>
        <Text style={styles.sectionTitle}>Inside Healix</Text>
        <View style={styles.grid}>
          {HIGHLIGHTS.map((item) => (
            <View key={item.title} style={styles.featureCard}>
              <View style={styles.iconBox}>
                <Ionicons name={item.icon} size={22} color={COLORS.primaryText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.featureTitle}>{item.title}</Text>
                <Text style={styles.featureBody}>{item.body}</Text>
              </View>
            </View>
          ))}
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.inviteBanner}
          onPress={() => navigate('/auth/invited')}
        >
          <Ionicons name="key-outline" size={20} color={COLORS.primaryText} />
          <View style={{ flex: 1 }}>
            <Text style={styles.inviteTitle}>Have a Doctor, Paramedic, or Admin invitation?</Text>
            <Text style={styles.inviteSub}>Activate your 7-day onboarding token here ›</Text>
          </View>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: COLORS.surface },
    content: { paddingBottom: 40 },
    hero: {
      paddingHorizontal: SPACING.xl,
      paddingBottom: SPACING.xxl,
      borderBottomLeftRadius: RADIUS.xl,
      borderBottomRightRadius: RADIUS.xl,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: SPACING.lg,
    },
    logoWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    logoBadge: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: COLORS.headerAvatarBg,
      borderWidth: 1.5,
      borderColor: COLORS.accentBlue,
      alignItems: 'center',
      justifyContent: 'center',
    },
    logoText: { color: COLORS.headerText, fontSize: 19, fontWeight: '800' },
    brandName: { color: COLORS.headerText, fontSize: 20, fontWeight: '800' },
    eyebrow: {
      color: COLORS.accentBlue,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1,
    },
    headline: {
      color: COLORS.headerText,
      fontSize: 26,
      fontWeight: '800',
      lineHeight: 33,
      marginTop: 6,
    },
    subheadline: {
      color: COLORS.inverseMuted,
      fontSize: 13.5,
      lineHeight: 20,
      marginTop: 8,
    },
    ctaRow: {
      flexDirection: 'row',
      gap: SPACING.sm,
      marginTop: SPACING.lg,
    },
    primaryCta: { flex: 1, borderRadius: RADIUS.md },
    secondaryCta: { flex: 1, borderRadius: RADIUS.md, borderColor: 'rgba(255,255,255,0.4)' },
    body: {
      padding: SPACING.lg,
      maxWidth: 720,
      width: '100%',
      alignSelf: 'center',
      gap: SPACING.md,
    },
    sectionTitle: {
      color: COLORS.textDark,
      fontSize: 18,
      fontWeight: '800',
      marginTop: SPACING.xs,
    },
    grid: { gap: SPACING.sm + 2 },
    featureCard: {
      backgroundColor: COLORS.surfaceCard,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      padding: SPACING.md,
      flexDirection: 'row',
      gap: SPACING.md,
      alignItems: 'flex-start',
    },
    iconBox: {
      width: 42,
      height: 42,
      borderRadius: RADIUS.md,
      backgroundColor: COLORS.blueLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    featureTitle: { color: COLORS.textDark, fontSize: 14.5, fontWeight: '800' },
    featureBody: { color: COLORS.textBody, fontSize: 12.5, lineHeight: 18, marginTop: 3 },
    inviteBanner: {
      backgroundColor: COLORS.blueLight,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: COLORS.accentBlue,
      padding: SPACING.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      marginTop: SPACING.xs,
    },
    inviteTitle: { color: COLORS.textDark, fontSize: 13.5, fontWeight: '700' },
    inviteSub: { color: COLORS.primaryText, fontSize: 12, fontWeight: '600', marginTop: 2 },
  });
