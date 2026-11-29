import { Request, Response } from 'express';
import { asyncHandler } from '../../../common/middleware/asyncHandler';
import { sendSuccessResponse } from '../../../common/utils/response';
import { HTTP_STATUS } from '../../../common/constants';
import { prisma } from '../../../common/config/database';
import { logger } from '../../../common/utils/logger';

/**
 * Controller to handle API health check request.
 */
export const getHealth = asyncHandler(async (_req: Request, res: Response) => {
  return sendSuccessResponse(
    res,
    'Healix API is running smoothly',
    {
      uptime: process.uptime(),
      timestamp: new Date()
    },
    HTTP_STATUS.OK
  );
});

export const getReadiness = asyncHandler(async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT d."hospitalId", v."consultingDoctorId", a."latitude", a."longitude"
      FROM doctors d CROSS JOIN visits v CROSS JOIN ambulances a LIMIT 0`;
    return sendSuccessResponse(res, 'Healix API and database are ready.', { ready: true }, HTTP_STATUS.OK);
  } catch (error) {
    logger.error('Database readiness check failed.', { error });
    return res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({ success: false, message: 'Healix database is unavailable or needs its schema update.' });
  }
});
