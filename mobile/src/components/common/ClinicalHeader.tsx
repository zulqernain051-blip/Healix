import React from 'react';
import {
  Platform,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../theme';
import { goBack } from '../../utils/navigation';
import { ThemeToggleButton } from './AppearanceSettings';

export interface ClinicalHeaderProps {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
  showThemeToggle?: boolean;
  roundedBottom?: boolean;
  children?: React.ReactNode;
}

/**
 * First-Page Top Blue Header shared across all mobile tabs and inner screens.
 * Respects system safe area insets so Android clock, battery, and signal icons
 * sit cleanly above the header content.
 */
export const ClinicalHeader: React.FC<ClinicalHeaderProps> = ({
  title,
  eyebrow,
  subtitle,
  showBack = false,
  onBack,
  rightSlot,
  showThemeToggle = true,
  roundedBottom = false,
  children,
}) => {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);
  const insets = useSafeAreaInsets();

  const topPad =
    Platform.OS === 'web'
      ? SPACING.md
      : Math.max(insets.top, StatusBar.currentHeight ?? 24) + SPACING.sm;

  return (
    <LinearGradient
      colors={[COLORS.navyDark, COLORS.navy]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.wrapper,
        { paddingTop: topPad },
        roundedBottom && styles.roundedBottom,
      ]}
    >
      <StatusBar barStyle="light-content" />
      <View style={styles.mainRow}>
        {showBack ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={onBack ?? goBack}
            style={styles.backBtn}
            hitSlop={10}
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.headerText} />
          </TouchableOpacity>
        ) : (
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>H</Text>
          </View>
        )}

        <View style={styles.titleBlock}>
          {!!eyebrow && (
            <Text style={styles.eyebrow} numberOfLines={1}>
              {eyebrow}
            </Text>
          )}
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {!!subtitle && (
            <Text style={styles.subtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          )}
        </View>

        <View style={styles.rightWrap}>
          {rightSlot}
          {showThemeToggle && <ThemeToggleButton compact inverse />}
        </View>
      </View>

      {children ? <View style={styles.bottomSlot}>{children}</View> : null}
    </LinearGradient>
  );
};

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    wrapper: {
      paddingHorizontal: SPACING.lg,
      paddingBottom: SPACING.md + 2,
      backgroundColor: COLORS.navyDark,
    },
    roundedBottom: {
      borderBottomLeftRadius: RADIUS.xl,
      borderBottomRightRadius: RADIUS.xl,
      paddingBottom: SPACING.lg + 2,
    },
    mainRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm + 2,
    },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: COLORS.headerAvatarBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandMark: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: COLORS.headerAvatarBg,
      borderWidth: 1,
      borderColor: COLORS.accentBlue,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandMarkText: {
      color: COLORS.headerText,
      fontSize: 16,
      fontWeight: '800',
    },
    titleBlock: {
      flex: 1,
      minWidth: 0,
    },
    eyebrow: {
      color: COLORS.accentBlue,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.9,
      textTransform: 'uppercase',
      marginBottom: 1,
    },
    title: {
      color: COLORS.headerText,
      fontSize: TYPOGRAPHY.sizes.lg + 2,
      fontWeight: '800',
      letterSpacing: -0.2,
    },
    subtitle: {
      color: COLORS.inverseMuted,
      fontSize: 12,
      fontWeight: '500',
      marginTop: 2,
      lineHeight: 16,
    },
    rightWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs + 2,
    },
    bottomSlot: {
      marginTop: SPACING.md,
    },
  });
