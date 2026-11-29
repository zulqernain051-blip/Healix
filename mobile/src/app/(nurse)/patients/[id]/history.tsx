import { useLocalSearchParams } from 'expo-router';
import { MedicalHistory } from '../../../../components/patient/MedicalHistory';

export default function NurseMedicalHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MedicalHistory patientId={id || ''} editable />;
}
