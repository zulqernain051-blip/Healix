
import { useAppTheme, useThemeValue } from '../../theme/ThemeProvider';
import type { ThemeColors } from '../../theme';
import { appAlert } from '../../components/common/AppDialogs';
import { useState } from 'react';
import { StyleSheet, View, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ClinicalHeader } from '../../components/common/ClinicalHeader';
import { Text } from 'react-native-paper';


import { 
  useMedicalHistory, 
  useAddCondition, 
  useAddAllergy, 
  useAddMedication 
} from '../../hooks/useHealth';
import { SPACING, RADIUS, TYPOGRAPHY } from '../../theme';

import { AllergyCard } from './AllergyCard';
import { AddAllergyModal } from './AddAllergyModal';
import { ConditionCard } from './ConditionCard';
import { AddConditionModal } from './AddConditionModal';
import { MedicationCard } from './MedicationCard';
import { AddMedicationModal } from './AddMedicationModal';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';

const TABS = ['Overview', 'Conditions', 'Allergies', 'Medications'] as const;
type Tab = typeof TABS[number];

export function MedicalHistory({ patientId, editable = false }: { patientId: string; editable?: boolean }) {

  const { colors: COLORS } = useAppTheme();
  const styles = useThemeValue(createStyles);


  const { data: medicalHistory, isLoading: isFetching, error, refetch } = useMedicalHistory(patientId);
  const { mutateAsync: addCondition, isPending: isAddingCondition } = useAddCondition();
  const { mutateAsync: addAllergy, isPending: isAddingAllergy } = useAddAllergy();
  const { mutateAsync: addMedication, isPending: isAddingMedication } = useAddMedication();

  const [activeTab, setActiveTab] = useState<Tab>('Overview');
  const [showAllergyModal, setShowAllergyModal] = useState(false);
  const [showConditionModal, setShowConditionModal] = useState(false);
  const [showMedicationModal, setShowMedicationModal] = useState(false);

  const handleAddAllergy = async (allergen: string, severity: 'MILD' | 'MODERATE' | 'SEVERE') => {
    if (!patientId) return;
    try {
      await addAllergy({ patientId, data: { allergen: allergen.trim(), severity, reaction: '' } });
      appAlert('Success', 'Allergy added to medical record.');
      setShowAllergyModal(false);
    } catch (err: any) {
      throw err;
    }
  };

  const handleAddCondition = async (name: string, diagnosedDate?: string, notes?: string) => {
    if (!patientId) return;
    try {
      await addCondition({ patientId, data: { name, diagnosedDate, notes } });
      appAlert('Success', 'Condition added to medical record.');
      setShowConditionModal(false);
    } catch (err: any) {
      throw err;
    }
  };

  const handleAddMedication = async (name: string, dosage: string, frequency: string) => {
    if (!patientId) return;
    try {
      await addMedication({ patientId, data: { name, dosage, frequency, active: true } });
      appAlert('Success', 'Medication added to medical record.');
      setShowMedicationModal(false);
    } catch (err: any) {
      throw err;
    }
  };

  const conditions = medicalHistory?.chronicConditions || [];
  const allergies = medicalHistory?.allergies || [];
  const medications = medicalHistory?.medications || [];

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      <ClinicalHeader
        showBack
        eyebrow="ELECTRONIC HEALTH RECORD"
        title="Medical History"
        subtitle={editable ? "Record the history discussed with the patient" : "Previous checkups and history recorded by your care team"}
      />
      {!patientId ? <ErrorState error="This patient record is unavailable." />
        : isFetching && !medicalHistory ? <LoadingState message="Loading medical history…" />
        : error && !medicalHistory ? <ErrorState error={error} onRetry={() => void refetch()} />
        : <View style={styles.container}>

        {/* Filter Tabs */}
        <View style={styles.tabRow}>
          {TABS.map(tab => (
            <TouchableOpacity
              key={tab}
              style={[styles.tabPill, activeTab === tab && styles.tabPillActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>{tab}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Tab: Overview */}
          {activeTab === 'Overview' && (
            <View style={styles.sectionGap}>
              <Text style={styles.sectionTitle}>Recent completed visits</Text>
              {medicalHistory?.recentCheckups?.length ? medicalHistory.recentCheckups.map(visit => (
                <ConditionCard key={visit.id}
                  name={visit.request.type.replaceAll('_', ' ').toLowerCase()}
                  notes={[new Date(visit.completedAt).toLocaleDateString(), visit.nurse?.user.fullName || visit.doctor?.user.fullName].filter(Boolean).join(' · ')}
                />
              )) : <Text style={styles.emptyText}>No completed visits recorded yet.</Text>}
              <Text style={styles.sectionTitle}>Recorded diagnoses</Text>
              {medicalHistory?.diagnoses?.length ? medicalHistory.diagnoses.map(entry => (
                <ConditionCard key={entry.id} name={entry.description} diagnosedDate={entry.diagnosedAt} notes={entry.doctor?.user.fullName} />
              )) : <Text style={styles.emptyText}>No diagnoses recorded yet.</Text>}
              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionTitle}>Chronic Conditions ({conditions.length})</Text>
                {editable && <TouchableOpacity onPress={() => setShowConditionModal(true)}>
                  <Text style={styles.addText}>+ Add</Text>
                </TouchableOpacity>}
              </View>
              {conditions.slice(0, 2).map((c, i) => (
                <ConditionCard key={c.id || i} name={c.name} diagnosedDate={c.diagnosedDate} notes={c.notes} />
              ))}

              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionTitle}>Allergies ({allergies.length})</Text>
                {editable && <TouchableOpacity onPress={() => setShowAllergyModal(true)}>
                  <Text style={styles.addText}>+ Add</Text>
                </TouchableOpacity>}
              </View>
              {allergies.slice(0, 2).map((a, i) => (
                <AllergyCard key={a.id || i} allergen={a.allergen} severity={a.severity} />
              ))}

              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionTitle}>Active Medications ({medications.length})</Text>
                {editable && <TouchableOpacity onPress={() => setShowMedicationModal(true)}>
                  <Text style={styles.addText}>+ Add</Text>
                </TouchableOpacity>}
              </View>
              {medications.slice(0, 2).map((m, i) => (
                <MedicationCard key={m.id || i} name={m.name} dosage={m.dosage} frequency={m.frequency} active={m.active} />
              ))}
            </View>
          )}

          {/* Tab: Conditions */}
          {activeTab === 'Conditions' && (
            <View style={styles.sectionGap}>
              {editable && <TouchableOpacity style={styles.primaryAddBtn} onPress={() => setShowConditionModal(true)}>
                <Text style={styles.primaryAddBtnText}>+ Add Chronic Condition</Text>
              </TouchableOpacity>}
              {conditions.map((c, i) => (
                <ConditionCard key={c.id || i} name={c.name} diagnosedDate={c.diagnosedDate} notes={c.notes} />
              ))}
            </View>
          )}

          {/* Tab: Allergies */}
          {activeTab === 'Allergies' && (
            <View style={styles.sectionGap}>
              {editable && <TouchableOpacity style={styles.primaryAddBtn} onPress={() => setShowAllergyModal(true)}>
                <Text style={styles.primaryAddBtnText}>+ Add Allergy</Text>
              </TouchableOpacity>}
              {allergies.map((a, i) => (
                <AllergyCard key={a.id || i} allergen={a.allergen} severity={a.severity} />
              ))}
            </View>
          )}

          {/* Tab: Medications */}
          {activeTab === 'Medications' && (
            <View style={styles.sectionGap}>
              {editable && <TouchableOpacity style={styles.primaryAddBtn} onPress={() => setShowMedicationModal(true)}>
                <Text style={styles.primaryAddBtnText}>+ Add Medication</Text>
              </TouchableOpacity>}
              {medications.map((m, i) => (
                <MedicationCard key={m.id || i} name={m.name} dosage={m.dosage} frequency={m.frequency} active={m.active} />
              ))}
            </View>
          )}
        </ScrollView>

        {editable && <>
        <AddConditionModal
          visible={showConditionModal}
          onClose={() => setShowConditionModal(false)}
          onSubmit={handleAddCondition}
          isLoading={isAddingCondition}
        />
        <AddAllergyModal
          visible={showAllergyModal}
          onClose={() => setShowAllergyModal(false)}
          onSubmit={handleAddAllergy}
          isLoading={isAddingAllergy}
        />
        <AddMedicationModal
          visible={showMedicationModal}
          onClose={() => setShowMedicationModal(false)}
          onSubmit={handleAddMedication}
          isLoading={isAddingMedication}
        />
        </>}
      </View>}
    </SafeAreaView>
  );
}

const createStyles = (COLORS: ThemeColors) => (StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  container: {
    flex: 1,
    padding: SPACING.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backIcon: {
    color: COLORS.textDark,
    fontSize: 28,
    fontWeight: '300',
  },
  headerTitle: {
    color: COLORS.textDark,
    fontSize: TYPOGRAPHY.sizes.lg,
    fontWeight: '700',
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    padding: 4,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.inputBorder,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: RADIUS.sm,
  },
  tabPillActive: {
    backgroundColor: COLORS.emerald,
  },
  tabText: {
    color: COLORS.textBody,
    fontSize: 11,
    fontWeight: '600',
  },
  tabTextActive: {
    color: COLORS.onAccent,
    fontWeight: '700',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  sectionGap: {
    gap: SPACING.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  sectionTitle: {
    color: COLORS.textDark,
    fontSize: TYPOGRAPHY.sizes.sm,
    fontWeight: '700',
  },
  emptyText: { color: COLORS.textMuted, fontSize: TYPOGRAPHY.sizes.sm },
  addText: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: '700',
  },
  primaryAddBtn: {
    backgroundColor: COLORS.transparent,
    borderWidth: 1.5,
    borderColor: COLORS.emerald,
    borderStyle: 'dashed',
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.md,
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  primaryAddBtnText: {
    color: COLORS.emerald,
    fontSize: TYPOGRAPHY.sizes.sm,
    fontWeight: '700',
  },
}));

