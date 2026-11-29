import React from 'react';
import {
  Platform,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { SPACING, TYPOGRAPHY } from '../../theme';
import { useAuthStore } from '../../store/auth';
import { getDashboardRoute } from '../../utils/authRouting';
import { ThemeToggleButton } from '../common/AppearanceSettings';

/** Screens that already draw their own header with a back button (avoid showing two). */
const HAS_OWN_HEADER = [
  'admin/care', 'admin/emergency', 'admin/reviews', 'admin/clinical',
  'admin/users', 'admin/config', 'admin/audit', 'admin/doctors', 'admin/nurses', 'admin/paramedics', 'admin/patients', 'admin/verification',
  '(doctor)/action', '(doctor)/careplan', '(doctor)/diagnosis',
  '(doctor)/messages/chat', '(doctor)/reviews', '(doctor)/emergency', '(doctor)/nurse-review',
  '(nurse)/messages/chat', '(nurse)/visits', '(nurse)/patients', '(nurse)/ai',
  '(nurse)/availability', '(nurse)/vacations',
  '(patient)/messages/chat', '(patient)/requests', '(patient)/visits',
  '(patient)/marketplace', '(patient)/notifications', '(patient)/ai', '(patient)/emergency',
  '(patient)/health/home-visits', '(patient)/health/medical',
  '(patient)/profile/emergency-contacts', '(patient)/records/risk-history',
  'support', 'analytics', 'adherence', 'care-plans', 'settings', 'invitations', 'account',
];

/** Friendly titles for route folders and files. Anything missing is prettified automatically. */
const TITLES: Record<string, string> = {
  marketplace: 'Marketplace', contracts: 'Contracts', favorites: 'Saved Nurses', requests: 'Care Requests',
  records: 'Health Records', 'risk-history': 'Risk History', health: 'My Health', medical: 'Medical History',
  careplans: 'Care Plans', 'care-plans': 'Care Plans', prescriptions: 'Prescriptions', caregivers: 'Caregivers',
  recurring: 'Recurring Care', notifications: 'Notifications', visits: 'Visits', messages: 'Messages', chat: 'Chat',
  ai: 'AI Assistant', profile: 'Profile', patients: 'Patients', schedule: 'Schedule', sync: 'Offline Sync',
  emergency: 'Emergency', analytics: 'Analytics', support: 'Support', adherence: 'Medication Adherence',
  reviews: 'Reviews', diagnosis: 'Diagnosis', careplan: 'Care Plan', action: 'Clinical Actions',
  users: 'Users', nurses: 'Nurses', doctors: 'Doctors', paramedics: 'Paramedics', ambulances: 'Ambulance Fleet',
  network: 'Hospital Network', invitations: 'Invitations', verification: 'Verification', config: 'Settings',
  audit: 'Audit Log', clinical: 'Clinical Operations', care: 'Care Operations', 'nurse-review': 'Nurse Review',
  security: 'Account Security', 'change-password': 'Change Password', new: 'New Request',
  earnings: 'Earnings & Payouts', payments: 'Billing & Payments', vitals: 'Vitals History',
  'clinical-outcomes': 'Clinical Outcomes', edit: 'Edit Profile', availability: 'Availability',
  vacations: 'Time Off & Vacations',
};

function prettify(name: string) {
  return TITLES[name] ?? name.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function titleFor(parts: string[]) {
  const last = parts[parts.length - 1];
  if (!last) return '';
  if (last.startsWith('[')) {
    const parent = parts[parts.length - 2] ?? '';
    const label = prettify(parent).replace(/s$/, '');
    return parent ? `${label} Details` : 'Details';
  }
  if (last === 'index') return prettify(parts[parts.length - 2] ?? '');
  return prettify(last);
}

/**
 * Top Blue Clinical Header bar rendered automatically for inner screens that do not
 * manage their own header. Back always returns to the previous screen or dashboard.
 */
export function BackBar() {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const role = useAuthStore(state => state.user?.role);
  const segments = useSegments() as string[];
  const path = segments.join('/');

  const isRoot = segments.length === 0
    || segments.includes('(tabs)')
    || path === 'admin' || path === 'admin/index'
    || path === '(paramedic)' || path === '(paramedic)/index'
    || segments[0] === 'auth'
    || segments[0] === 'unsupported-role';
  if (isRoot || width > 768 || HAS_OWN_HEADER.some(prefix => path.startsWith(prefix))) return null;

  const visible = segments.filter(s => !(s.startsWith('(') && s.endsWith(')')));
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace((role ? getDashboardRoute(role) : '/auth/login') as any);
  };

  const topPad =
    Platform.OS === 'web'
      ? SPACING.sm
      : Math.max(insets.top, StatusBar.currentHeight ?? 24) + SPACING.xs;

  return (
    <LinearGradient
      colors={[COLORS.navyDark, COLORS.navy]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.bar, { paddingTop: topPad }]}
    >
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={goBack}
        style={styles.back}
        hitSlop={12}
      >
        <Ionicons name="arrow-back" size={20} color={COLORS.headerText} />
      </TouchableOpacity>
      <Text style={styles.title} numberOfLines={1}>
        {titleFor(visible)}
      </Text>
      <ThemeToggleButton compact inverse />
    </LinearGradient>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: COLORS.navyDark,
      paddingHorizontal: SPACING.md,
      paddingBottom: SPACING.sm + 2,
      gap: SPACING.sm,
    },
    back: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: COLORS.headerAvatarBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      flex: 1,
      ...TYPOGRAPHY.bodyMedium,
      fontSize: 18,
      fontWeight: '800',
      color: COLORS.headerText,
    },
  });
