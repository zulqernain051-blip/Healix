import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Button, Chip, Text, TextInput } from 'react-native-paper';
import * as DocumentPicker from 'expo-document-picker';
import { useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/auth';
import { useDoctorVerification, useResubmitDoctorVerification } from '../../hooks/useDoctor';
import { WorkflowPage, useFlowStyles } from '../../components/common/WorkflowPage';
import { uploadFile, downloadPrivateFile } from '../../utils/fileTransfer';
import { navigate } from '../../utils/navigation';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import { RADIUS, SPACING, ThemeColors } from '../../theme';

const DOCTOR_DOCUMENTS = [
  ['DOCTOR_PMDC', 'PMDC Registration / Renewal License'],
  ['CNIC_FRONT', 'Identity Document (CNIC Front)'],
  ['CNIC_BACK', 'Identity Document (CNIC Back)'],
  ['DEGREE', 'MBBS / Specialist Medical Degree'],
] as const;

export default function DoctorVerificationScreen() {
  const { colors: COLORS } = useAppTheme();
  const s = useFlowStyles();
  const ls = useThemeValue(createLocalStyles);

  const logout = useAuthStore(state => state.logout);
  const q = useDoctorVerification();
  const resubmit = useResubmitDoctorVerification();
  const qc = useQueryClient();

  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [pmdcNumber, setPmdcNumber] = useState('');
  const [bio, setBio] = useState('');
  const [appealNote, setAppealNote] = useState('');

  useEffect(() => {
    if (q.data?.pmdcNumber && !pmdcNumber) setPmdcNumber(q.data.pmdcNumber);
    if (q.data?.bio && !bio) setBio(q.data.bio);
  }, [q.data?.pmdcNumber, q.data?.bio]);

  const upload = async (documentType: string) => {
    setError('');
    setSuccessMsg('');
    try {
      const selected = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/png', 'image/jpeg'],
        copyToCacheDirectory: true,
      });
      if (selected.canceled) return;
      setBusy(documentType);
      await uploadFile('/doctors/me/verification/file', selected.assets[0], { documentType });
      await qc.invalidateQueries({ queryKey: ['doctor', 'verification'] });
      setSuccessMsg('Document uploaded. Submit re-verification below for Admin audit.');
    } catch (e: any) {
      setError(e.message || 'Document upload failed');
    } finally {
      setBusy('');
    }
  };

  const view = async (url: string, key: string) => {
    setBusy(key);
    setError('');
    try {
      const parsed = new URL(url);
      if (parsed.pathname.includes('/api/v1/doctors/') && parsed.pathname.includes('/documents/')) {
        await downloadPrivateFile(parsed.pathname.replace('/api/v1', ''), parsed.pathname.split('/').pop()!);
      } else if (['https:', 'http:'].includes(parsed.protocol)) {
        await Linking.openURL(url);
      }
    } catch (e: any) {
      setError(e.message || 'Unable to open document');
    } finally {
      setBusy('');
    }
  };

  const handleResubmit = async () => {
    setError('');
    setSuccessMsg('');
    if (pmdcNumber.trim().length < 4) {
      setError('Please enter a valid PMDC registration number (at least 4 characters).');
      return;
    }
    try {
      await resubmit.mutateAsync({
        pmdcNumber: pmdcNumber.trim(),
        bio: bio.trim() || undefined,
        note: appealNote.trim() || undefined,
      });
      setAppealNote('');
      setSuccessMsg('PMDC re-verification submitted! Your credential status is now PENDING Admin review.');
    } catch (e: any) {
      setError(e.message || 'Failed to submit PMDC re-verification');
    }
  };

  const vStatus = q.data?.verificationStatus || 'PENDING';
  const isVerified = vStatus === 'VERIFIED';
  const isRevokedOrRejected = vStatus === 'REVOKED' || vStatus === 'REJECTED';
  const reasonText = vStatus === 'REVOKED' ? q.data?.revocationReason : q.data?.rejectionReason;

  const badgeBg = isVerified
    ? COLORS.emeraldLight
    : isRevokedOrRejected
      ? COLORS.redLight
      : COLORS.amberLight;
  const badgeColor = isVerified ? COLORS.emerald : isRevokedOrRejected ? COLORS.red : COLORS.amber;

  return (
    <WorkflowPage
      title="PMDC Verification & Appeal"
      eyebrow="DOCTOR CREDENTIALING"
      subtitle="Verify your PMDC license or appeal revoked/rejected credentials"
      loading={q.isLoading}
      error={error || q.error?.message}
      retry={() => void q.refetch()}
    >
      <View style={s.card}>
        <View style={ls.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={s.subtitle}>PMDC CREDENTIAL STATUS</Text>
            <Text style={s.title}>{q.data?.pmdcNumber || 'PMDC Pending'}</Text>
          </View>
          <Chip
            style={{ backgroundColor: badgeBg }}
            textStyle={{ color: badgeColor, fontWeight: '800', fontSize: 11 }}
          >
            {vStatus}
          </Chip>
        </View>

        <Text style={s.body}>
          {isVerified
            ? 'Your PMDC credentials are verified. You have full access to the Doctor Triage Queue, prescriptions, and clinical reviews.'
            : isRevokedOrRejected
              ? 'Your clinical privileges are currently paused. Update your PMDC ID, upload supporting documents below, and submit for Admin re-verification.'
              : 'Your PMDC credential package is pending Administrator review. Access to case triage unlocks automatically once approved.'}
        </Text>

        {!!reasonText && (
          <View style={[ls.alertBox, { backgroundColor: COLORS.redLight, borderColor: COLORS.red }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="alert-circle" size={16} color={COLORS.red} />
              <Text style={{ color: COLORS.red, fontWeight: '800', fontSize: 12 }}>
                {vStatus === 'REVOKED' ? 'Admin Revocation Notice' : 'Rejection Note'}
              </Text>
            </View>
            <Text style={{ color: COLORS.textDark, fontSize: 13, lineHeight: 19, marginTop: 4 }}>
              {reasonText}
            </Text>
          </View>
        )}

        {!!successMsg && (
          <View style={[ls.alertBox, { backgroundColor: COLORS.emeraldLight, borderColor: COLORS.emerald }]}>
            <Text style={{ color: COLORS.emerald, fontWeight: '700', fontSize: 13 }}>{successMsg}</Text>
          </View>
        )}
      </View>

      {!isVerified && (
        <View style={s.card}>
          <Text style={s.subtitle}>PMDC RENEWAL &amp; APPEAL FORM</Text>
          <Text style={s.title}>Update PMDC ID &amp; Submit Re-Verification</Text>
          <Text style={s.body}>
            Confirm your PMDC Registration Number, attach renewed credentials below, and send for Admin approval.
          </Text>

          <TextInput
            mode="outlined"
            label="PMDC Registration Number"
            value={pmdcNumber}
            onChangeText={setPmdcNumber}
            outlineColor={COLORS.inputBorder}
            activeOutlineColor={COLORS.navy}
            textColor={COLORS.textDark}
            style={{ backgroundColor: COLORS.surfaceCard }}
          />
          <TextInput
            mode="outlined"
            label="Practice Summary / Bio (Optional)"
            value={bio}
            onChangeText={setBio}
            outlineColor={COLORS.inputBorder}
            activeOutlineColor={COLORS.navy}
            textColor={COLORS.textDark}
            style={{ backgroundColor: COLORS.surfaceCard }}
          />
          <TextInput
            mode="outlined"
            label="Appeal / Renewal Note for Admin (Optional)"
            placeholder="e.g. Uploaded renewed 2026 PMDC certificate & CNIC"
            value={appealNote}
            onChangeText={setAppealNote}
            multiline
            numberOfLines={3}
            outlineColor={COLORS.inputBorder}
            activeOutlineColor={COLORS.navy}
            textColor={COLORS.textDark}
            style={{ backgroundColor: COLORS.surfaceCard }}
          />

          <Button
            mode="contained"
            buttonColor={COLORS.navy}
            textColor={COLORS.onAccent}
            loading={resubmit.isPending}
            disabled={resubmit.isPending || !!busy}
            onPress={() => void handleResubmit()}
            style={{ borderRadius: RADIUS.md, marginTop: SPACING.xs }}
            icon="shield-refresh-outline"
          >
            {isRevokedOrRejected ? 'Submit PMDC for Re-Verification' : 'Update & Resubmit for Review'}
          </Button>
        </View>
      )}

      <Text style={s.sectionHeading}>Verification Documents</Text>
      {DOCTOR_DOCUMENTS.map(([key, label]) => {
        const check = q.data?.checks?.[key];
        const status = check?.status || 'NOT_SUBMITTED';
        return (
          <View key={key} style={s.card}>
            <View style={ls.rowBetween}>
              <Text style={[s.title, { fontSize: 15, flex: 1 }]}>{label}</Text>
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '800',
                  color:
                    status === 'APPROVED'
                      ? COLORS.emerald
                      : status === 'REJECTED'
                        ? COLORS.red
                        : COLORS.amber,
                }}
              >
                {status.replaceAll('_', ' ')}
              </Text>
            </View>
            {!!check?.rejectionReason && (
              <Text style={{ color: COLORS.red, fontSize: 12 }}>Review note: {check.rejectionReason}</Text>
            )}
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
              {check?.fileUrl && (
                <Button mode="outlined" compact disabled={!!busy} onPress={() => void view(check.fileUrl!, key)}>
                  View Uploaded
                </Button>
              )}
              <Button
                mode="contained"
                compact
                buttonColor={COLORS.navy}
                textColor={COLORS.onAccent}
                loading={busy === key}
                disabled={!!busy}
                onPress={() => void upload(key)}
              >
                {check?.fileUrl ? 'Upload Replacement' : 'Upload Document'}
              </Button>
            </View>
          </View>
        );
      })}

      <View style={{ gap: SPACING.sm }}>
        <Button mode="outlined" onPress={() => navigate('/(doctor)/(tabs)/profile')}>
          Back to Doctor Profile
        </Button>
        <Button
          mode="outlined"
          onPress={async () => {
            await useAuthStore.getState().loadUser();
            await q.refetch();
          }}
        >
          Refresh Approval Status
        </Button>
        <Button textColor={COLORS.red} onPress={() => void logout()}>
          Sign Out
        </Button>
      </View>
    </WorkflowPage>
  );
}

const createLocalStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    alertBox: {
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      marginTop: 4,
    },
  });
