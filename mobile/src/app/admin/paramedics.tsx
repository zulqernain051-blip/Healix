import { useAppTheme, useThemeValue, usePaperTheme } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, TextInput, SafeAreaView, StatusBar, FlatList, Platform, Linking } from 'react-native';
import { Card, Button, Chip, Divider, Portal, TextInput as PaperTextInput, Provider as PaperProvider } from 'react-native-paper';
import { ClinicalDialog as Dialog } from '../../components/common/ClinicalDialog';
import { navigate } from '../../utils/navigation';
import { downloadPrivateFile } from '../../utils/fileTransfer';
import {
  useAdminParamedicCredentials,
  useAdminPendingParamedics,
  useApproveParamedic,
  useRejectParamedic,
  useRevokeParamedic,
  useUpdateUserStatus,
  useCreateParamedic,
  useInviteUser,
} from '../../hooks/useAdmin';
import { SPACING, RADIUS } from '../../theme';

export default function AdminParamedics() {
  const { dark: isDarkTheme } = useAppTheme();
  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);
  const paperTheme = usePaperTheme();

  const { data: pendingRaw = [], isLoading: loadingPending } = useAdminPendingParamedics();
  const { data: allRaw = [], isLoading: loadingAll } = useAdminParamedicCredentials();
  const pendingList: any[] = Array.isArray(pendingRaw) ? pendingRaw : [];
  const allList: any[] = Array.isArray(allRaw) ? allRaw : [];

  const { mutateAsync: approveParamedic } = useApproveParamedic();
  const { mutateAsync: rejectParamedic } = useRejectParamedic();
  const { mutateAsync: revokeParamedic } = useRevokeParamedic();
  const { mutateAsync: updateUserStatus } = useUpdateUserStatus();
  const createParamedic = useCreateParamedic();
  const inviteUser = useInviteUser();

  const [tab, setTab] = useState<'PENDING' | 'REVOKED' | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [reasonModal, setReasonModal] = useState<{ id: string; mode: 'REJECT' | 'REVOKE' } | null>(null);
  const [reasonText, setReasonText] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [addMode, setAddMode] = useState<'DIRECT' | 'INVITE'>('INVITE');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [cnic, setCnic] = useState('');
  const [certNumber, setCertNumber] = useState('');
  const [password, setPassword] = useState('');

  const notify = (title: string, msg: string) => {
    if (Platform.OS === 'web') alert(`${title}: ${msg}`);
    else Alert.alert(title, msg);
  };

  const handleToggleStatus = async (userId: string, currentStatus: string) => {
    const targetStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await updateUserStatus({ userId, status: targetStatus });
      notify('Status Updated', `Paramedic account status changed to ${targetStatus}`);
    } catch (err: any) {
      notify('Error', err.message || 'Action failed');
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await approveParamedic(id);
      notify('Paramedic Approved', 'EMT credentials verified and responder activated.');
    } catch (err: any) {
      notify('Error', err.message || 'Action failed');
    }
  };

  const confirmReasonAction = async () => {
    if (!reasonModal || reasonText.trim().length < 10) {
      notify('Validation Error', 'Please provide a clear justification (min 10 chars).');
      return;
    }
    try {
      if (reasonModal.mode === 'REJECT') {
        await rejectParamedic({ paramedicId: reasonModal.id, reason: reasonText.trim() });
        notify('Paramedic Rejected', 'Verification application rejected.');
      } else {
        await revokeParamedic({ paramedicId: reasonModal.id, reason: reasonText.trim() });
        notify('Credentials Revoked', 'Paramedic EMT credentials revoked.');
      }
      setReasonModal(null);
      setReasonText('');
    } catch (err: any) {
      notify('Error', err.message || 'Action failed');
    }
  };

  const openDoc = async (fileUrl: string, paramedicId: string) => {
    try {
      const parsed = new URL(fileUrl);
      if (parsed.pathname.includes(`/paramedics/${paramedicId}/documents/`)) {
        await downloadPrivateFile(parsed.pathname.replace('/api/v1', ''), parsed.pathname.split('/').pop() || 'document.pdf');
      } else if (['https:', 'http:'].includes(parsed.protocol)) {
        await Linking.openURL(fileUrl);
      }
    } catch (e: any) {
      notify('Document Error', e.message || 'Unable to open document');
    }
  };

  const handleAddSubmit = async () => {
    try {
      if (addMode === 'INVITE') {
        if (!email.trim()) {
          notify('Validation Error', 'Email address is required for an invitation.');
          return;
        }
        const res: any = await inviteUser.mutateAsync({ email: email.trim(), phone: phone.trim() || undefined, role: 'PARAMEDIC' });
        const token = res?.token || res?.data?.token;
        notify('Invitation Created', token ? `Share token privately: ${token}` : 'Invitation sent successfully.');
      } else {
        await createParamedic.mutateAsync({
          email: email.trim(),
          phone: phone.trim(),
          fullName: fullName.trim(),
          password,
          cnic: cnic.trim(),
          certificationNumber: certNumber.trim(),
        });
        notify('Paramedic Created', 'Paramedic account is active and ready to sign in.');
      }
      setShowAddModal(false);
      setEmail(''); setPhone(''); setFullName(''); setCnic(''); setCertNumber(''); setPassword('');
    } catch (err: any) {
      notify('Error', err.message || 'Action failed');
    }
  };

  const revokedList = allList.filter((p: any) => p.verificationStatus === 'REVOKED' || p.verificationStatus === 'REJECTED');
  const baseList = tab === 'PENDING' ? pendingList : tab === 'REVOKED' ? revokedList : allList;

  const filteredList = baseList.filter((p: any) => {
    const q = search.toLowerCase();
    const u = p.user || {};
    return !search ||
      (u.fullName || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.phone || '').includes(search) ||
      (p.certificationNumber || '').toLowerCase().includes(q);
  });

  const isLoading = loadingPending || loadingAll;

  const renderItem = ({ item: p }: any) => {
    const u = p.user || {};
    const noteReason = p.revocationReason || p.rejectionReason;
    const docs: any[] = u.documents || [];
    return (
      <Card style={styles.card}>
        <Card.Content>
          <View style={styles.cardHeader}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.userName}>{u.fullName || 'Paramedic'}</Text>
              <Text style={styles.userSub}>{u.email} · {u.phone}</Text>
              <Text style={styles.certSub}>EMT Cert: {p.certificationNumber || 'Pending'} · CNIC: {p.cnic || 'Recorded'}</Text>
            </View>
            <View style={{ gap: 6, alignItems: 'flex-end' }}>
              <Chip
                textStyle={{ color: COLORS.onAccent, fontSize: 10, fontWeight: '800' }}
                style={{
                  backgroundColor:
                    p.verificationStatus === 'VERIFIED'
                      ? COLORS.emeraldFill
                      : p.verificationStatus === 'PENDING'
                        ? COLORS.amberFill
                        : COLORS.redFill,
                }}
              >
                {p.verificationStatus}
              </Chip>
              <Chip
                textStyle={{ color: COLORS.onAccent, fontSize: 10, fontWeight: '700' }}
                style={{ backgroundColor: u.status === 'ACTIVE' ? COLORS.navy : COLORS.redFill }}
              >
                {u.status}
              </Chip>
            </View>
          </View>

          {!!noteReason && (
            <View style={{ backgroundColor: p.verificationStatus === 'PENDING' ? COLORS.amberLight : COLORS.redLight, padding: 8, borderRadius: RADIUS.sm, marginTop: 8 }}>
              <Text style={{ color: COLORS.textDark, fontSize: 12 }}>
                <Text style={{ fontWeight: '800' }}>Note / Reason: </Text>
                {noteReason}
              </Text>
            </View>
          )}

          {docs.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {docs.map((doc: any) => (
                <Button key={doc.id} mode="outlined" compact onPress={() => void openDoc(doc.fileUrl, p.id)}>
                  {doc.documentType}
                </Button>
              ))}
            </View>
          )}

          <Divider style={styles.divider} />

          <View style={styles.actionsRow}>
            {p.verificationStatus === 'PENDING' && (
              <>
                <Button
                  mode="contained"
                  buttonColor={COLORS.emeraldFill}
                  textColor={COLORS.onAccent}
                  onPress={() => void handleApprove(p.id)}
                  style={{ borderRadius: RADIUS.md }}
                >
                  Approve EMT
                </Button>
                <Button
                  mode="outlined"
                  textColor={COLORS.red}
                  onPress={() => { setReasonText(''); setReasonModal({ id: p.id, mode: 'REJECT' }); }}
                  style={{ borderColor: COLORS.red, borderRadius: RADIUS.md }}
                >
                  Reject
                </Button>
              </>
            )}

            {(p.verificationStatus === 'REVOKED' || p.verificationStatus === 'REJECTED') && (
              <Button
                mode="contained"
                buttonColor={COLORS.emeraldFill}
                textColor={COLORS.onAccent}
                onPress={() => void handleApprove(p.id)}
                style={{ borderRadius: RADIUS.md }}
              >
                Re-Verify &amp; Restore EMT
              </Button>
            )}

            {p.verificationStatus === 'VERIFIED' && (
              <Button
                mode="outlined"
                textColor={COLORS.red}
                onPress={() => { setReasonText(''); setReasonModal({ id: p.id, mode: 'REVOKE' }); }}
                style={{ borderColor: COLORS.red, borderRadius: RADIUS.md }}
              >
                Revoke EMT Credentials
              </Button>
            )}

            <Button
              mode="outlined"
              textColor={u.status === 'ACTIVE' ? COLORS.amber : COLORS.emerald}
              onPress={() => handleToggleStatus(u.id, u.status)}
              style={{ borderColor: COLORS.inputBorder, borderRadius: RADIUS.md }}
            >
              {u.status === 'ACTIVE' ? 'Suspend Account' : 'Reactivate'}
            </Button>
          </View>
        </Card.Content>
      </Card>
    );
  };

  return (
    <PaperProvider theme={paperTheme}>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={isDarkTheme ? 'light-content' : 'dark-content'} />
        <View style={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigate('/admin')} style={styles.backBtn}>
              <Text style={styles.backText}>‹ Back to Command Center</Text>
            </TouchableOpacity>
            <Text style={styles.title}>Paramedic Governance</Text>
            <Text style={styles.subtitle}>Audit EMT certifications, revoke/restore credentials, and manage responder accounts</Text>
          </View>

          <View style={styles.tabRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              style={[styles.tabBtn, tab === 'PENDING' && styles.tabBtnActive]}
              onPress={() => setTab('PENDING')}
            >
              <Text style={[styles.tabBtnText, tab === 'PENDING' && styles.tabBtnTextActive]}>
                Pending ({pendingList.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.8}
              style={[styles.tabBtn, tab === 'REVOKED' && styles.tabBtnActive]}
              onPress={() => setTab('REVOKED')}
            >
              <Text style={[styles.tabBtnText, tab === 'REVOKED' && styles.tabBtnTextActive]}>
                Revoked ({revokedList.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.8}
              style={[styles.tabBtn, tab === 'ALL' && styles.tabBtnActive]}
              onPress={() => setTab('ALL')}
            >
              <Text style={[styles.tabBtnText, tab === 'ALL' && styles.tabBtnTextActive]}>
                All ({allList.length})
              </Text>
            </TouchableOpacity>
          </View>

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search name, email, phone, or EMT cert..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />

          {isLoading && filteredList.length === 0 ? (
            <ActivityIndicator color={COLORS.navy} size="large" style={{ marginTop: 40 }} />
          ) : (
            <FlatList
              data={filteredList}
              keyExtractor={(item: any) => item.id}
              renderItem={renderItem}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={() => (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyIcon}>🚑</Text>
                  <Text style={styles.emptyTitle}>No Paramedics Found</Text>
                  <Text style={styles.emptySub}>No paramedic records match this filter tab.</Text>
                </View>
              )}
            />
          )}
        </View>

        <TouchableOpacity activeOpacity={0.85} style={styles.fab} onPress={() => setShowAddModal(true)}>
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>

        <Portal>
          <Dialog visible={showAddModal} onDismiss={() => setShowAddModal(false)} style={{ backgroundColor: COLORS.surfaceCard }}>
            <Dialog.Title style={{ color: COLORS.textDark, fontWeight: '700' }}>Add Paramedic</Dialog.Title>
            <Dialog.Content>
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
                <Button mode={addMode === 'INVITE' ? 'contained' : 'outlined'} onPress={() => setAddMode('INVITE')}>Invite</Button>
                <Button mode={addMode === 'DIRECT' ? 'contained' : 'outlined'} onPress={() => setAddMode('DIRECT')}>Direct Create</Button>
              </View>
              <PaperTextInput mode="outlined" outlineColor={COLORS.inputBorder} activeOutlineColor={COLORS.navy} textColor={COLORS.textDark} label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" style={{ marginBottom: 10, backgroundColor: COLORS.surfaceCard }} />
              {addMode === 'DIRECT' && (
                <>
                  <PaperTextInput mode="outlined" outlineColor={COLORS.inputBorder} activeOutlineColor={COLORS.navy} textColor={COLORS.textDark} label="Phone (e.g. 03001234567)" value={phone} onChangeText={setPhone} style={{ marginBottom: 10, backgroundColor: COLORS.surfaceCard }} />
                  <PaperTextInput mode="outlined" outlineColor={COLORS.inputBorder} activeOutlineColor={COLORS.navy} textColor={COLORS.textDark} label="Full Name" value={fullName} onChangeText={setFullName} style={{ marginBottom: 10, backgroundColor: COLORS.surfaceCard }} />
                  <PaperTextInput mode="outlined" outlineColor={COLORS.inputBorder} activeOutlineColor={COLORS.navy} textColor={COLORS.textDark} label="Password" value={password} onChangeText={setPassword} secureTextEntry style={{ marginBottom: 10, backgroundColor: COLORS.surfaceCard }} />
                  <PaperTextInput mode="outlined" outlineColor={COLORS.inputBorder} activeOutlineColor={COLORS.navy} textColor={COLORS.textDark} label="CNIC (xxxxx-xxxxxxx-x)" value={cnic} onChangeText={setCnic} style={{ marginBottom: 10, backgroundColor: COLORS.surfaceCard }} />
                  <PaperTextInput mode="outlined" outlineColor={COLORS.inputBorder} activeOutlineColor={COLORS.navy} textColor={COLORS.textDark} label="EMT Certification Number" value={certNumber} onChangeText={setCertNumber} style={{ marginBottom: 10, backgroundColor: COLORS.surfaceCard }} />
                </>
              )}
            </Dialog.Content>
            <Dialog.Actions>
              <Button onPress={() => setShowAddModal(false)}>Cancel</Button>
              <Button onPress={handleAddSubmit} loading={createParamedic.isPending || inviteUser.isPending}>Submit</Button>
            </Dialog.Actions>
          </Dialog>

          <Dialog visible={!!reasonModal} onDismiss={() => setReasonModal(null)} style={{ backgroundColor: COLORS.surfaceCard }}>
            <Dialog.Title style={{ color: COLORS.textDark, fontWeight: '700' }}>
              {reasonModal?.mode === 'REJECT' ? 'Reject EMT Verification' : 'Revoke EMT Credentials'}
            </Dialog.Title>
            <Dialog.Content>
              <PaperTextInput
                mode="outlined"
                label="Justification Reason (min 10 chars)"
                value={reasonText}
                onChangeText={setReasonText}
                multiline
                style={{ marginBottom: 10, backgroundColor: COLORS.surfaceCard }}
              />
            </Dialog.Content>
            <Dialog.Actions>
              <Button onPress={() => setReasonModal(null)}>Cancel</Button>
              <Button textColor={COLORS.red} onPress={() => void confirmReasonAction()}>
                {reasonModal?.mode === 'REJECT' ? 'Reject' : 'Revoke'}
              </Button>
            </Dialog.Actions>
          </Dialog>
        </Portal>
      </SafeAreaView>
    </PaperProvider>
  );
}

const createStyles = (COLORS: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.surface },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
  },
  fabText: { fontSize: 30, color: COLORS.onAccent, fontWeight: '700', lineHeight: 32 },
  container: { flex: 1, backgroundColor: COLORS.surface, padding: SPACING.lg },
  listContent: { paddingBottom: 80 },
  header: { marginBottom: 14 },
  backBtn: { marginBottom: 8 },
  backText: { color: COLORS.navy, fontSize: 13, fontWeight: '700' },
  title: { color: COLORS.textDark, fontSize: 22, fontWeight: '800' },
  subtitle: { color: COLORS.textBody, fontSize: 12.5, marginTop: 4 },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tabBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceCard,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.inputBorder,
  },
  tabBtnActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  tabBtnText: { color: COLORS.textBody, fontSize: 12, fontWeight: '600' },
  tabBtnTextActive: { color: COLORS.onAccent, fontWeight: '700' },
  searchInput: {
    backgroundColor: COLORS.surfaceCard,
    color: COLORS.textDark,
    borderWidth: 1.5,
    borderColor: COLORS.inputBorder,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    fontSize: 13.5,
    marginBottom: 12,
  },
  card: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.inputBorder,
    marginBottom: 12,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  userName: { color: COLORS.textDark, fontSize: 15, fontWeight: '700' },
  userSub: { color: COLORS.textBody, fontSize: 12, marginTop: 3 },
  certSub: { color: COLORS.navy, fontSize: 11.5, fontWeight: '600', marginTop: 4 },
  divider: { backgroundColor: COLORS.dividerLight, marginVertical: 10 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' },
  emptyCard: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.lg,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.inputBorder,
  },
  emptyIcon: { fontSize: 36, marginBottom: 10 },
  emptyTitle: { color: COLORS.textDark, fontSize: 16, fontWeight: '700' },
  emptySub: { color: COLORS.textBody, fontSize: 12.5, textAlign: 'center', marginTop: 4 },
});
