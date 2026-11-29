import React from 'react';
import {
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Avatar, Button, Chip, Divider, Text } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import type { ThreadParticipantProfile } from '../../api/messages.api';
import { RADIUS, SPACING } from '../../theme';

interface ChatContactProfileModalProps {
  visible: boolean;
  onClose: () => void;
  fallbackName: string;
  fallbackRole: string;
  profileData?: ThreadParticipantProfile;
  loading?: boolean;
}

/**
 * WhatsApp + Oladoc-style Contact Profile Sheet shown when tapping a care team
 * member's name or avatar inside the chat header.
 */
export const ChatContactProfileModal: React.FC<ChatContactProfileModalProps> = ({
  visible,
  onClose,
  fallbackName,
  fallbackRole,
  profileData,
  loading = false,
}) => {
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);

  const p = profileData?.participant;
  const fullName = p?.fullName || fallbackName || 'Care Contact';
  const role = p?.role || fallbackRole || 'Verified Member';
  const initials = fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(n => n[0])
    .join('')
    .toUpperCase();

  const isNurse = role.toUpperCase() === 'NURSE';
  const isDoctor = role.toUpperCase() === 'DOCTOR';
  const isPatient = role.toUpperCase() === 'PATIENT';

  const nurse = p?.nurse;
  const doctor = p?.doctor;
  const patient = p?.patient;
  const verifiedStatus = nurse?.verificationStatus || doctor?.verificationStatus;
  const isVerified = verifiedStatus === 'VERIFIED';
  const licenseLabel = nurse?.pncNumber
    ? `PNC License: ${nurse.pncNumber}`
    : doctor?.pmdcNumber
    ? `PMDC Reg: ${doctor.pmdcNumber}`
    : null;
  const specializations = nurse?.specializations || [];
  const bio = nurse?.bio || doctor?.bio;
  const avatarPhoto = nurse?.photoUrl || patient?.photoUrl;
  const phone = p?.phone;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <LinearGradient
            colors={[COLORS.navyDark, COLORS.navy]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            <View style={styles.heroTop}>
              <Text style={styles.heroEyebrow}>HEALIX CARE CONTACT INFO</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={10}>
                <Ionicons name="close" size={20} color={COLORS.headerText} />
              </TouchableOpacity>
            </View>

            <View style={styles.profileCenter}>
              {avatarPhoto ? (
                <Avatar.Image size={76} source={{ uri: avatarPhoto }} style={styles.avatar} />
              ) : (
                <Avatar.Text
                  size={76}
                  label={initials || 'HC'}
                  style={styles.avatar}
                  color={COLORS.headerText}
                />
              )}

              <Text style={styles.name}>{fullName}</Text>

              <View style={styles.badgesRow}>
                <View style={styles.rolePill}>
                  <Text style={styles.rolePillText}>{role}</Text>
                </View>
                {(isVerified || isPatient) && (
                  <View style={styles.verifiedPill}>
                    <Ionicons name="checkmark-circle" size={13} color={COLORS.emerald} />
                    <Text style={styles.verifiedPillText}>
                      {isNurse ? 'PNC Verified' : isDoctor ? 'PMDC Verified' : 'Verified Patient'}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </LinearGradient>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {loading && !p && (
              <Text style={styles.muted}>Loading full profile details...</Text>
            )}

            {/* Quick Action Strip (Call + Care Status) */}
            <View style={styles.quickRow}>
              {phone ? (
                <TouchableOpacity
                  style={styles.quickAction}
                  activeOpacity={0.85}
                  onPress={() => void Linking.openURL(`tel:${phone}`)}
                >
                  <Ionicons name="call-outline" size={20} color={COLORS.navy} />
                  <Text style={styles.quickLabel}>Call</Text>
                </TouchableOpacity>
              ) : null}

              <View style={styles.quickAction}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={20}
                  color={COLORS.emerald}
                />
                <Text style={styles.quickLabel}>
                  {nurse?.available
                    ? 'Available Now'
                    : doctor?.emergencyAvailable
                    ? 'Emergency Ready'
                    : (p?.status || 'Active').replaceAll('_', ' ')}
                </Text>
              </View>
            </View>

            {/* Professional Credentials */}
            {(licenseLabel || nurse?.experience != null || specializations.length > 0) && (
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>CREDENTIALS &amp; SPECIALTY</Text>
                {licenseLabel && <Text style={styles.infoPrimary}>{licenseLabel}</Text>}
                {nurse?.experience != null && (
                  <Text style={styles.infoSecondary}>Experience: {nurse.experience} yrs</Text>
                )}
                {specializations.length > 0 && (
                  <View style={styles.chipWrap}>
                    {specializations.map((spec) => (
                      <Chip
                        key={spec.id}
                        compact
                        style={styles.chip}
                        textStyle={styles.chipText}
                      >
                        {spec.specialization}
                      </Chip>
                    ))}
                  </View>
                )}
              </View>
            )}

            {/* About / Bio */}
            {bio && (
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>ABOUT</Text>
                <Text style={styles.infoSecondary}>{bio}</Text>
              </View>
            )}

            {/* Patient Summary (for nurse/doctor viewing patient) */}
            {isPatient && patient && (
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>PATIENT SUMMARY</Text>
                {patient.city && <Text style={styles.infoSecondary}>City: {patient.city}</Text>}
                {patient.gender && <Text style={styles.infoSecondary}>Gender: {patient.gender}</Text>}
              </View>
            )}

            {/* Contact Details */}
            <View style={styles.card}>
              <Text style={styles.sectionLabel}>CONTACT DETAILS</Text>
              {phone ? (
                <View style={styles.detailRow}>
                  <Ionicons name="call-outline" size={16} color={COLORS.textMuted} />
                  <Text style={styles.infoPrimary}>{phone}</Text>
                </View>
              ) : null}
              {p?.email ? (
                <View style={styles.detailRow}>
                  <Ionicons name="mail-outline" size={16} color={COLORS.textMuted} />
                  <Text style={styles.infoSecondary}>{p.email}</Text>
                </View>
              ) : null}
              <Divider style={{ marginVertical: 8, backgroundColor: COLORS.dividerLight }} />
              <View style={styles.detailRow}>
                <Ionicons name="lock-closed-outline" size={15} color={COLORS.emerald} />
                <Text style={styles.securityNote}>
                  Protected HIPAA-audited Healix clinical care channel
                </Text>
              </View>
            </View>

            <Button
              mode="contained"
              buttonColor={COLORS.navy}
              textColor={COLORS.onAccent}
              onPress={onClose}
              style={{ borderRadius: RADIUS.md }}
            >
              Back to Conversation
            </Button>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: COLORS.modalBackdrop,
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: COLORS.surface,
      borderTopLeftRadius: 0,
      borderTopRightRadius: 0,
      maxHeight: '88%',
      overflow: 'hidden',
    },
    hero: {
      paddingTop: SPACING.lg,
      paddingBottom: SPACING.xl,
      paddingHorizontal: SPACING.lg,
    },
    heroTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.md,
    },
    heroEyebrow: {
      color: COLORS.accentBlue,
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.9,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: COLORS.headerAvatarBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileCenter: {
      alignItems: 'center',
    },
    avatar: {
      backgroundColor: COLORS.navy,
      borderWidth: 2,
      borderColor: COLORS.accentBlue,
      marginBottom: SPACING.sm,
    },
    name: {
      color: COLORS.headerText,
      fontSize: 21,
      fontWeight: '800',
      textAlign: 'center',
    },
    badgesRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 8,
      justifyContent: 'center',
    },
    rolePill: {
      backgroundColor: COLORS.headerAvatarBg,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADIUS.round,
    },
    rolePillText: {
      color: COLORS.headerText,
      fontSize: 11,
      fontWeight: '700',
    },
    verifiedPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: COLORS.emeraldLight,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADIUS.round,
    },
    verifiedPillText: {
      color: COLORS.emerald,
      fontSize: 11,
      fontWeight: '800',
    },
    body: {
      padding: SPACING.lg,
      gap: SPACING.md,
      paddingBottom: 32,
    },
    quickRow: {
      flexDirection: 'row',
      gap: SPACING.sm,
    },
    quickAction: {
      flex: 1,
      backgroundColor: COLORS.surfaceCard,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      paddingVertical: 12,
      alignItems: 'center',
      gap: 4,
    },
    quickLabel: {
      color: COLORS.textDark,
      fontSize: 12,
      fontWeight: '700',
    },
    card: {
      backgroundColor: COLORS.surfaceCard,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: COLORS.inputBorder,
      padding: SPACING.md,
      gap: 6,
    },
    sectionLabel: {
      color: COLORS.textMuted,
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.7,
    },
    infoPrimary: {
      color: COLORS.textDark,
      fontSize: 14,
      fontWeight: '700',
    },
    infoSecondary: {
      color: COLORS.textBody,
      fontSize: 13,
      lineHeight: 19,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 4,
    },
    chip: {
      backgroundColor: COLORS.blueLight,
    },
    chipText: {
      color: COLORS.primaryText,
      fontSize: 11,
      fontWeight: '700',
    },
    detailRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    securityNote: {
      color: COLORS.emerald,
      fontSize: 12,
      fontWeight: '600',
      flex: 1,
    },
    muted: {
      color: COLORS.textMuted,
      fontSize: 13,
      textAlign: 'center',
    },
  });
