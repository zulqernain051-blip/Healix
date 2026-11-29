import { NurseRepository } from '../../nurse.repository';
import { NurseVerificationRepository } from '../../repositories/nurse-verification.repository';
import { VerificationPolicy } from '../../policies/verification.policy';
import { AppError } from '../../../../../common/errors/AppError';
import { HTTP_STATUS } from '../../../../../common/constants';

export class GetVerificationStatusUseCase {
  public static async execute(_userId: string, nurseId: string) {
    const nurse = await NurseRepository.findNurseById(nurseId);
    if (!nurse) {
      throw new AppError('Nurse profile not found', HTTP_STATUS.NOT_FOUND);
    }
    const documents = await NurseVerificationRepository.findDocuments(nurse.userId);
    
    const checksMap = VerificationPolicy.buildVerificationStatusMap(documents);
    const allApproved = VerificationPolicy.isEligibleForActivation(documents);
    
    return {
      accountStatus: nurse.user.status,
      verificationStatus: nurse.verificationStatus,
      pncNumber: nurse.pncNumber,
      licenseNumber: nurse.licenseNumber ?? null,
      rejectionReason: nurse.rejectionReason ?? null,
      revocationReason: nurse.revocationReason ?? null,
      isFullyVerified: allApproved,
      checks: checksMap
    };
  }
}
