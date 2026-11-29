export interface CaseAssignment {
  id: string;
  visitId: string;
  doctorId: string | null;
  riskTier: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  slaDeadline: string;
  acceptedAt: string | null;
  status: 'PENDING' | 'ASSIGNED' | 'IN_REVIEW' | 'PROFESSIONAL_BROADCAST' | 'GENERAL_BROADCAST' | 'ADMIN_ESCALATED' | 'RESOLVED';
  createdAt: string;
  remainingMins?: number;
  visit: {
    request: {
      patient: {
        id: string;
        user: {
          fullName: string;
        };
      };
    };
  };
}

export interface PatientAllergy {
  id: string;
  allergen: string;
  severity: string;
}

export interface CaseDiagnosis {
  id: string;
  code: string;
  description: string;
  notes?: string;
  version: number;
  diagnosedAt: string;
}

export interface CaseReviewPayload {
  case: {
    id: string;
    visitId: string;
    doctorId: string | null;
    riskTier: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    slaDeadline: string;
    status: string;
    visit: {
      notes: string | null;
      request: {
        patient: {
          id: string;
          address?: string;
          latitude?: number;
          longitude?: number;
          user: {
            fullName: string;
            phone: string;
            email: string;
          };
          allergies: PatientAllergy[];
          diagnoses: any[];
        };
      };
    };
    secondOpinions: any[];
  };
  clinicalData: {
    vitals: any[];
    symptoms: any[];
    notes: string | null;
    nurseRemarks?: string;
    nurseConfidence?: number;
  };
  aiInsights: {
    disclaimer: string;
    summary: string;
    recommendations: Array<{ text: string; source: string }>;
  };
}

export interface ConsultationDoctor {
  id: string;
  user: {
    fullName: string;
  };
}

export interface DoctorVerificationCheck {
  id?: string;
  status: 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
  fileUrl?: string;
  rejectionReason?: string | null;
  uploadedAt?: string;
}

export interface DoctorVerificationPayload {
  id: string;
  pmdcNumber: string;
  cnic: string;
  bio: string | null;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REVOKED' | string;
  verificationApprovedAt: string | null;
  rejectionReason: string | null;
  revocationReason: string | null;
  accountStatus: string;
  documents: Array<{
    id: string;
    documentType: string;
    fileUrl: string;
    status: string;
    verified: boolean;
    rejectionReason?: string | null;
    uploadedAt: string;
  }>;
  checks: Record<string, DoctorVerificationCheck>;
}


