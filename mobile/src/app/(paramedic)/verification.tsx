import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Button, Chip, Text, TextInput } from 'react-native-paper';
import * as DocumentPicker from 'expo-document-picker';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/auth';
import { apiClient } from '../../api/client';
import { WorkflowPage, useFlowStyles } from '../../components/common/WorkflowPage';
import { uploadFile, downloadPrivateFile } from '../../utils/fileTransfer';
import { navigate } from '../../utils/navigation';
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import { RADIUS, SPACING, ThemeColors } from '../../theme';

const PARAMEDIC_DOCUMENTS = [
  ['DEGREE', 'EMT Certification / Paramedic Diploma'],
  ['CNIC_FRONT', 'Identity Document (CNIC Front)'],
  ['CNIC_BACK', 'Identity Document (CNIC Back)'],
  ['BACKGROUND_CHECK', 'Police / Driving Clearance Check'],
] as const;

export default function ParamedicVerificationScreen() {
  const { colors: COLORS } = useAppTheme();
  const s = useFlowStyles();
  const ls = useThemeValue(createLocalStyles);

  const logout = useAuthStore(state => state.logout);
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ['paramedic', 'verification'],
    queryFn: () => apiClient.get<any>('/paramedics/me/verification'),
  });

  const [busy, setBusy] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [certificationNumber, setCertificationNumber] = useState('');
  const [appealNote, setAppealNote] = useState('');

  useEffect(() => {
    if (q.data?.certificationNumber && !certificationNumber) {
      setCertificationNumber(q.data.certificationNumber);
    }
  }, [q.data?.certificationNumber]);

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
      await uploadFile('/paramedics/me/verification/file', selected.assets[0], { documentType });
      await qc.invalidateQueries({ queryKey: ['paramedic', 'verification'] });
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
      if (parsed.pathname.includes('/api/v1/paramedics/') && parsed.pathname.includes('/documents/')) {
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
    if (certificationNumber.trim().length < 4) {
      setError('Please enter a valid EMT certification number (at least 4 characters).');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post('/paramedics/me/verification/resubmit', {
        certificationNumber: certificationNumber.trim(),
        note: appealNote.trim() || undefined,
      });
      setAppealNote('');
      await qc.invalidateQueries({ queryKey: ['paramedic', 'verification'] });
      await useAuthStore.getState().loadUser();
      setSuccessMsg('EMT re-verification submitted! Your status is now PENDING Administrator review.');
    } catch (e: any) {
      setError(e.message || 'Failed to submit EMT re-verification');
    } finally {
      setSubmitting(false);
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
      title="EMT Verification & Appeal"
      eyebrow="PARAMEDIC CREDENTIALING"
      subtitle="Verify your EMT certification or appeal revoked credentials"
      loading={q.isLoading}
      error={error || q.error?.message}
      retry={() => void q.refetch()}
    >
      <View style={s.card}>
        <View style={ls.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={s.subtitle}>EMT CREDENTIAL STATUS</Text>
            <Text style={s.title}>{q.data?.certificationNumber || 'EMT Pending'}</Text>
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
            ? 'Your EMT certification is verified and active. You are eligible for emergency ambulance dispatches and hospital admissions.'
            : isRevokedOrRejected
              ? 'Your paramedic dispatch privileges are paused. Update your EMT ID, upload supporting documents below, and submit an appeal for Admin re-verification.'
              : 'Your EMT credential submission is pending Administrator review. Dispatch eligibility resumes automatically once approved.'}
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
          <Text style={s.subtitle}>EMT RENEWAL &amp; APPEAL FORM</Text>
          <Text style={s.title}>Update EMT ID &amp; Submit Re-Verification</Text>
          <Text style={s.body}>
            Confirm your EMT Certification Number, attach renewed documents below, and submit for Admin approval.
          </Text>

          <TextInput
            mode="outlined"
            label="EMT Certification Number"
            value={certificationNumber}
            onChangeText={setCertificationNumber}
            outlineColor={COLORS.inputBorder}
            activeOutlineColor={COLORS.navy}
            textColor={COLORS.textDark}
            style={{ backgroundColor: COLORS.surfaceCard }}
          />
          <TextInput
            mode="outlined"
            label="Appeal / Renewal Note for Admin (Optional)"
            placeholder="e.g. Uploaded renewed EMT certificate & driving clearance"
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
            loading={submitting}
            disabled={submitting || !!busy}
            onPress={() => void handleResubmit()}
            style={{ borderRadius: RADIUS.md, marginTop: SPACING.xs }}
            icon="shield-refresh-outline"
          >
            {isRevokedOrRejected ? 'Submit EMT Credentials for Re-Verification' : 'Update & Resubmit for Review'}
          </Button>
        </View>
      )}

      <Text style={s.sectionHeading}>Verification Documents</Text>
      {PARAMEDIC_DOCUMENTS.map(([key, label]) => {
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
        <Button mode="outlined" onPress={() => navigate('/(paramedic)')}>
          Back to Dispatch Console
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
