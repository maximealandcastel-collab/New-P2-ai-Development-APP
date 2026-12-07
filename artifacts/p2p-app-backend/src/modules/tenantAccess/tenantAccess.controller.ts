import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import ApiError from "../../errors/ApiError";
import {
  getTenantRoleCodeStatus,
  listLiveTenants,
  normalizeTenantRole,
  normalizeTenantSlug,
  rotateTenantRoleCode,
} from "./tenantAccess.service";

const live = catchAsync(async (_req: Request, res: Response) => {
  const tenants = await listLiveTenants();
  return sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Live Gyms retrieved.",
    data: tenants,
  });
});

const codeStatus = catchAsync(async (req: Request, res: Response) => {
  const tenantId = normalizeTenantSlug(req.params.tenantId);
  if (!tenantId) throw new ApiError(400, "Invalid Gym identifier.");
  const data = await getTenantRoleCodeStatus(tenantId);
  return sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Gym role-code status retrieved.",
    data,
  });
});

const rotateCode = catchAsync(async (req: Request, res: Response) => {
  const tenantId = normalizeTenantSlug(req.params.tenantId);
  const tenantRole = normalizeTenantRole(req.params.role);
  if (!tenantId || !tenantRole) {
    throw new ApiError(400, "Invalid Gym or role.");
  }
  const actorId = (req as any).user?._id || (req as any).user?.id;
  const data = await rotateTenantRoleCode({
    tenantId,
    tenantRole,
    displayName: req.body.displayName,
    actorId,
  });
  return sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message:
      "Professional access code rotated. Save it now; it will not be shown again.",
    data,
  });
});

export const TenantAccessController = { live, codeStatus, rotateCode };