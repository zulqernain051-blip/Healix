import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Button, Chip, Text, TextInput } from 'react-native-paper';
import * as DocumentPicker from 'expo-document-picker';
import { useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../store/auth';
import { useNurseVerification, useResubmitNurseVerification } from '../../../hooks/useNurse';
import { WorkflowPage, useFlowStyles } from '../../../components/common/WorkflowPage';
import { uploadFile, downloadPrivateFile } from '../../../utils/fileTransfer';
import { navigate } from '../../../utils/navigation';
import { useAppTheme, useThemeValue } from '../../../theme/ThemeProvider';
import { RADIUS, SPACING, ThemeColors } from '../../../theme';

const DOCUMENTS = [
  ['NURSE_LICENSE', 'Nursing Council License (PNC)'],
  ['CNIC_FRONT', 'Identity Document (CNIC Front)'],
  ['CNIC_BACK', 'Identity Document (CNIC Back)'],
  ['DEGREE', 'Nursing Degree / Diploma'],
  ['BACKGROUND_CHECK', 'Police / Background Check'],
] as const;

export default function VerificationScreen() {
  const { colors: COLORS } = useAppTheme();
  const s = useFlowStyles();
  const ls = useThemeValue(createLocalStyles);

  const user = useAuthStore(state => state.user);
  const logout = useAuthStore(state => state.logout);
  const id = user?.nurseId || '';
  const q = useNurseVerification(id);
  const resubmit = useResubmitNurseVerification();
  const qc = useQueryClient();

  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [pncNumber, setPncNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [appealNote, setAppealNote] = useState('');

  useEffect(() => {
    if (q.data?.pncNumber && !pncNumber) setPncNumber(q.data.pncNumber);
    if (q.data?.licenseNumber && !licenseNumber) setLicenseNumber(q.data.licenseNumber);
  }, [q.data?.pncNumber, q.data?.licenseNumber]);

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
      await uploadFile(`/nurses/${id}/verification/file`, selected.assets[0], { documentType });
      await qc.invalidateQueries({ queryKey: ['nurse', id, 'verification'] });
      setSuccessMsg('Document uploaded. Submit re-verification below when ready for Admin audit.');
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
      if (parsed.pathname.startsWith(`/api/v1/nurses/${id}/documents/`)) {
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
    if (!id) return;
    setError('');
    setSuccessMsg('');
    if (pncNumber.trim().length < 4) {
      setError('Please enter a valid PNC registration number (at least 4 characters).');
      return;
    }
    try {
      await resubmit.mutateAsync({
        nurseId: id,
        data: {
          pncNumber: pncNumber.trim(),
          licenseNumber: licenseNumber.trim() || undefined,
          note: appealNote.trim() || undefined,
        },
      });
      setAppealNote('');
      setSuccessMsg('Re-verification request submitted! Your PNC status is now PENDING administrator review.');
    } catch (e: any) {
      setError(e.message || 'Failed to submit re-verification request');
    }
  };

  const vStatus = q.data?.verificationStatus || (q.data?.isFullyVerified ? 'VERIFIED' : 'PENDING');
  const isRevokedOrRejected = vStatus === 'REVOKED' || vStatus === 'REJECTED';
  const isVerified = vStatus === 'VERIFIED';
  const reasonText = vStatus === 'REVOKED' ? q.data?.revocationReason : q.data?.rejectionReason;

  const badgeBg = isVerified
    ? COLORS.emeraldLight
    : isRevokedOrRejected
      ? COLORS.redLight
      : COLORS.amberLight;
  const badgeColor = isVerified ? COLORS.emerald : isRevokedOrRejected ? COLORS.red : COLORS.amber;

  return (
    <WorkflowPage
      title="PNC Verification & Appeal"
      eyebrow="CREDENTIAL COMPLIANCE"
      subtitle="Submit renewed documents or appeal revoked/rejected credentials"
      loading={q.isLoading}
      error={error || q.error?.message}
      retry={() => void q.refetch()}
    >
      {/* Current Credential Status Hero Card */}
      <View style={s.card}>
        <View style={ls.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={s.subtitle}>PNC CREDENTIAL STATUS</Text>
            <Text style={s.title}>{q.data?.pncNumber || 'PNC Pending'}</Text>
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
            ? 'Your PNC credentials are active and verified. You can accept home care requests and conduct visits.'
            : isRevokedOrRejected
              ? 'Your nursing credentials require re-verification before you can accept new care work or conduct visits. Upload renewed documents below and submit an appeal.'
              : 'Your credential package is currently in the Administrator review queue. Once approved, your nursing privileges will activate automatically.'}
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

      {/* Re-Verification ID & Appeal Form (Visible when REVOKED, REJECTED, or PENDING) */}
      {!isVerified && (
        <View style={s.card}>
          <Text style={s.subtitle}>RE-VERIFICATION &amp; RENEWAL FORM</Text>
          <Text style={s.title}>Update PNC ID &amp; Submit Appeal</Text>
          <Text style={s.body}>
            Update your PNC Registration Number if renewed, upload supporting documents below, then submit for Admin re-verification.
          </Text>

          <TextInput
            mode="outlined"
            label="PNC Registration Number"
            value={pncNumber}
            onChangeText={setPncNumber}
            outlineColor={COLORS.inputBorder}
            activeOutlineColor={COLORS.navy}
            textColor={COLORS.textDark}
            style={{ backgroundColor: COLORS.surfaceCard }}
          />
          <TextInput
            mode="outlined"
            label="Nursing License Number (Optional)"
            value={licenseNumber}
            onChangeText={setLicenseNumber}
            outlineColor={COLORS.inputBorder}
            activeOutlineColor={COLORS.navy}
            textColor={COLORS.textDark}
            style={{ backgroundColor: COLORS.surfaceCard }}
          />
          <TextInput
            mode="outlined"
            label="Explanation / Renewal Note for Admin (Optional)"
            placeholder="e.g. Renewed PNC card uploaded, resolved previous discrepancy"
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
            {isRevokedOrRejected ? 'Submit Credentials for Re-Verification' : 'Update & Resubmit for Review'}
          </Button>
        </View>
      )}

      {/* Document Upload & Inspection Cards */}
      <Text style={s.sectionHeading}>Supporting Verification Documents</Text>
      {DOCUMENTS.map(([key, label]) => {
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
        <Button mode="outlined" onPress={() => navigate('/(nurse)/(tabs)/profile')}>
          Back to Nurse Profile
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
