import { MedicalHistory } from '../../../components/patient/MedicalHistory';
import { useAuthStore } from '../../../store/auth';

export default function MedicalHistoryScreen() {
  const patientId = useAuthStore(state => state.user?.patientId) || '';
  return <MedicalHistory patientId={patientId} />;
}
