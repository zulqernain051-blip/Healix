import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS, SPACING } from '../../theme';
import { ThemeToggleButton } from '../common/AppearanceSettings';
import { navigate } from '../../utils/navigation';

interface AuthShellProps {
  title: string;
  subtitle: string;
  eyebrow?: string;
  activeTab?: 'login' | 'signup' | 'invited' | 'recovery';
  showTabs?: boolean;
  onBackPress?: () => void;
  children: React.ReactNode;
}

/**
 * Shared responsive Authentication Shell across Mobile Native and Mobile-on-Web.
 * Matches Web Admin Portal's executive split-screen on wide viewports (width >= 820)
 * and renders a sleek Clinical Navy hero + elevated clinical card on mobile.
 */
export const AuthShell: React.FC<AuthShellProps> = ({
  title,
  subtitle,
  eyebrow = 'HEALIX CLINICAL HEALTH',
  activeTab = 'login',
  showTabs = true,
  onBackPress,
  children,
}) => {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWide = width >= 820;

  const topPad =
    Platform.OS === 'web'
      ? SPACING.lg
      : Math.max(insets.top, StatusBar.currentHeight ?? 24) + SPACING.md;

  const tabsRow = showTabs ? (
    <View style={styles.tabStrip}>
      <TouchableOpacity
        activeOpacity={0.85}
        style={[styles.tabPill, activeTab === 'login' && styles.tabPillActive]}
        onPress={() => navigate('/auth/login')}
      >
        <Text style={[styles.tabPillText, activeTab === 'login' && styles.tabPillTextActive]}>
          Sign In
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        activeOpacity={0.85}
        style={[styles.tabPill, activeTab === 'signup' && styles.tabPillActive]}
        onPress={() => navigate('/auth/role-select')}
      >
        <Text style={[styles.tabPillText, activeTab === 'signup' && styles.tabPillTextActive]}>
          Create Account
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        activeOpacity={0.85}
        style={[styles.tabPill, activeTab === 'invited' && styles.tabPillActive]}
        onPress={() => navigate('/auth/invited')}
      >
        <Text style={[styles.tabPillText, activeTab === 'invited' && styles.tabPillTextActive]}>
          Invited
        </Text>
      </TouchableOpacity>
    </View>
  ) : null;

  const trustFooter = (
    <View style={styles.trustRow}>
      <View style={styles.trustItem}>
        <Ionicons name="shield-checkmark" size={14} color={COLORS.emerald} />
        <Text style={styles.trustText}>HIPAA Audit</Text>
      </View>
      <View style={styles.trustItem}>
        <Ionicons name="medkit" size={14} color={COLORS.accentBlue} />
        <Text style={styles.trustText}>PMDC &amp; PNC Verified</Text>
      </View>
      <View style={styles.trustItem}>
        <Ionicons name="pulse" size={14} color={COLORS.red} />
        <Text style={styles.trustText}>24/7 AI Triage</Text>
      </View>
    </View>
  );

  if (isWide) {
    return (
      <View style={styles.splitContainer}>
        <StatusBar barStyle="light-content" />

        {/* Left Executive Brand Pane */}
        <LinearGradient
          colors={['#06294B', '#0B4268', '#125884']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.brandPane}
        >
          <View>
            <View style={styles.brandHeaderRow}>
              <View style={styles.logoBox}>
                <Text style={styles.logoMark}>H</Text>
              </View>
              <View>
                <Text style={styles.brandTitle}>Healix Care Network</Text>
                <Text style={styles.brandTag}>CLINICAL HOME HEALTHCARE ECOSYSTEM</Text>
              </View>
            </View>

            <Text style={styles.brandHeadline}>
              Hospital-grade home care, rapid triage &amp; verified specialists.
            </Text>
            <Text style={styles.brandCopy}>
              Connect patients, PNC-verified home nurses, PMDC-licensed doctors, paramedics, and clinical operations in one audited care platform.
            </Text>

            <View style={styles.featureList}>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={18} color="#29A9F5" />
                <Text style={styles.featureText}>Oladoc-grade nurse marketplace &amp; doctor home visits</Text>
              </View>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                <Text style={styles.featureText}>Multi-modal AI vitals &amp; clinical risk fusion CDSS</Text>
              </View>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={18} color="#7DD3FC" />
                <Text style={styles.featureText}>WhatsApp-style encrypted care chat &amp; live GPS dispatch</Text>
              </View>
            </View>
          </View>

          <View style={styles.brandBottom}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.overviewLinkBtn}
              onPress={() => navigate('/auth/welcome')}
            >
              <Ionicons name="sparkles-outline" size={15} color="#FFFFFF" />
              <Text style={styles.overviewLinkText}>Explore Healix Platform Tour</Text>
            </TouchableOpacity>
            <Text style={styles.brandCopyright}>HIPAA-Aligned Audit Trail · 5m / 15m Clinical SLA</Text>
          </View>
        </LinearGradient>

        {/* Right Form Pane */}
        <ScrollView
          style={styles.formPane}
          contentContainerStyle={styles.formPaneContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.wideTopBar}>
            {onBackPress ? (
              <TouchableOpacity onPress={onBackPress} style={styles.wideBackBtn}>
                <Ionicons name="arrow-back" size={16} color={COLORS.primaryText} />
                <Text style={styles.wideBackText}>Back</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={() => navigate('/auth/welcome')} style={styles.wideBackBtn}>
                <Ionicons name="compass-outline" size={16} color={COLORS.primaryText} />
                <Text style={styles.wideBackText}>Platform Guide</Text>
              </TouchableOpacity>
            )}
            <ThemeToggleButton compact />
          </View>

          <View style={styles.wideCard}>
            <Text style={styles.cardEyebrow}>{eyebrow}</Text>
            <Text style={styles.cardTitle}>{title}</Text>
            <Text style={styles.cardSubtitle}>{subtitle}</Text>
            {tabsRow}
            {children}
            {trustFooter}
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.mobileRoot}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar barStyle="light-content" />
      <ScrollView
        style={styles.mobileRoot}
        contentContainerStyle={styles.mobileScrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={[COLORS.navyDark, COLORS.navy]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: topPad }]}
        >
          <View style={styles.heroTopRow}>
            {onBackPress ? (
              <TouchableOpacity onPress={onBackPress} style={styles.heroIconBtn}>
                <Ionicons name="arrow-back" size={19} color={COLORS.headerText} />
              </TouchableOpacity>
            ) : (
              <View style={styles.brandBadge}>
                <Text style={styles.brandMark}>H</Text>
              </View>
            )}
            <TouchableOpacity
              onPress={() => navigate('/auth/welcome')}
              style={styles.guideChip}
              activeOpacity={0.85}
            >
              <Ionicons name="sparkles-outline" size={13} color={COLORS.headerText} />
              <Text style={styles.guideChipText}>Overview</Text>
            </TouchableOpacity>
            <ThemeToggleButton compact inverse />
          </View>

          <Text style={styles.eyebrow}>{eyebrow}</Text>
          <Text style={styles.heroTitle}>Healix</Text>
          <Text style={styles.heroSubtitle}>
            Trusted Home Care, Specialist Visits &amp; Rapid AI Triage
          </Text>
        </LinearGradient>

        <View style={styles.mobileCard}>
          {tabsRow}
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.cardSubtitle}>{subtitle}</Text>
          {children}
          {trustFooter}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    splitContainer: {
      flex: 1,
      flexDirection: 'row',
      backgroundColor: COLORS.surface,
    },
    brandPane: {
      width: '45%',
      minWidth: 340,
      padding: 40,
      justifyContent: 'space-between',
    },
    brandHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    logoBox: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: '#29A9F5',
      alignItems: 'center',
      justifyContent: 'center',
    },
    logoMark: {
      color: '#FFFFFF',
      fontSize: 21,
      fontWeight: '800',
    },
    brandTitle: {
      color: '#FFFFFF',
      fontSize: 18,
      fontWeight: '800',
    },
    brandTag: {
      color: '#7DD3FC',
      fontSize: 10.5,
      fontWeight: '700',
      letterSpacing: 0.8,
      marginTop: 2,
    },
    brandHeadline: {
      color: '#FFFFFF',
      fontSize: 30,
      fontWeight: '800',
      lineHeight: 38,
      marginTop: 28,
      letterSpacing: -0.4,
    },
    brandCopy: {
      color: '#CBD5E1',
      fontSize: 14,
      lineHeight: 22,
      marginTop: 14,
      maxWidth: 460,
    },
    featureList: {
      marginTop: 26,
      gap: 12,
    },
    featureItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    featureText: {
      color: '#E0F2FE',
      fontSize: 13.5,
      fontWeight: '600',
      flex: 1,
    },
    brandBottom: {
      gap: 12,
    },
    overviewLinkBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 8,
      backgroundColor: 'rgba(255,255,255,0.12)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.22)',
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: RADIUS.round,
    },
    overviewLinkText: {
      color: '#FFFFFF',
      fontSize: 12.5,
      fontWeight: '700',
    },
    brandCopyright: {
      color: '#BAE6FD',
      fontSize: 12,
      fontWeight: '500',
    },
    formPane: {
      flex: 1,
      backgroundColor: COLORS.surface,
    },
    formPaneContent: {
      flexGrow: 1,
      paddingHorizontal: 28,
      paddingVertical: 24,
      justifyContent: 'center',
      alignItems: 'center',
    },
    wideTopBar: {
      width: '100%',
      maxWidth: 520,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.md,
    },
    wideBackBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: RADIUS.round,
      backgroundColor: COLORS.surfaceCard,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
    },
    wideBackText: {
      color: COLORS.primaryText,
      fontSize: 12.5,
      fontWeight: '700',
    },
    wideCard: {
      width: '100%',
      maxWidth: 520,
      backgroundColor: COLORS.surfaceCard,
      borderRadius: RADIUS.xl,
      padding: 28,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      shadowColor: COLORS.shadow,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.08,
      shadowRadius: 24,
      elevation: 4,
    },
    mobileRoot: {
      flex: 1,
      backgroundColor: COLORS.surface,
    },
    mobileScrollContent: {
      flexGrow: 1,
      backgroundColor: COLORS.surface,
      paddingBottom: 32,
    },
    hero: {
      backgroundColor: COLORS.navyDark,
      paddingBottom: 50,
      paddingHorizontal: SPACING.lg,
      alignItems: 'center',
      borderBottomLeftRadius: RADIUS.xl,
      borderBottomRightRadius: RADIUS.xl,
    },
    heroTopRow: {
      width: '100%',
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
      gap: 8,
    },
    heroIconBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: COLORS.headerAvatarBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandBadge: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: COLORS.headerAvatarBg,
      borderWidth: 1.5,
      borderColor: COLORS.accentBlue,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandMark: {
      color: COLORS.headerText,
      fontSize: 18,
      fontWeight: '800',
    },
    guideChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: COLORS.headerAvatarBg,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADIUS.round,
      marginLeft: 'auto',
    },
    guideChipText: {
      color: COLORS.headerText,
      fontSize: 11.5,
      fontWeight: '700',
    },
    eyebrow: {
      color: COLORS.accentBlue,
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 1.1,
    },
    heroTitle: {
      fontSize: 34,
      fontWeight: '800',
      color: COLORS.headerText,
      letterSpacing: -0.5,
      marginTop: 2,
    },
    heroSubtitle: {
      fontSize: 13,
      color: COLORS.inverseMuted,
      marginTop: 4,
      textAlign: 'center',
    },
    mobileCard: {
      backgroundColor: COLORS.surfaceCard,
      borderRadius: RADIUS.xl,
      marginHorizontal: SPACING.lg,
      marginTop: -26,
      padding: 20,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      shadowColor: COLORS.shadow,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.08,
      shadowRadius: 16,
      elevation: 4,
    },
    cardEyebrow: {
      color: COLORS.primaryText,
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 1,
      marginBottom: 4,
    },
    cardTitle: {
      fontSize: 22,
      fontWeight: '800',
      color: COLORS.textDark,
      letterSpacing: -0.2,
    },
    cardSubtitle: {
      fontSize: 13,
      color: COLORS.textBody,
      marginTop: 4,
      marginBottom: 16,
      lineHeight: 19,
    },
    tabStrip: {
      flexDirection: 'row',
      backgroundColor: COLORS.surfaceMuted,
      borderRadius: RADIUS.md,
      padding: 4,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      gap: 4,
    },
    tabPill: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: RADIUS.sm,
      alignItems: 'center',
    },
    tabPillActive: {
      backgroundColor: COLORS.navy,
    },
    tabPillText: {
      color: COLORS.textBody,
      fontSize: 12.5,
      fontWeight: '700',
    },
    tabPillTextActive: {
      color: COLORS.onAccent,
    },
    trustRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-around',
      gap: 8,
      marginTop: 18,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: COLORS.dividerLight,
    },
    trustItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    trustText: {
      color: COLORS.textMuted,
      fontSize: 11,
      fontWeight: '700',
    },
  });
