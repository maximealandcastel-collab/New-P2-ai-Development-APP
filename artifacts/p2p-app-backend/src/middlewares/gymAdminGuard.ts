import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import sendResponse from "../utils/sendResponse";
import { UserModel } from "../modules/user/user.model";
import { getSessionSecret } from "../config";
import { normalizeTenantScopeId } from "../config/tenants";
import { findLiveTenant } from "../modules/tenantAccess/tenantAccess.service";
import { IUserPayload } from "./roleGuard";

/** Authorizes current DB membership; global admin is intentionally not a bypass. */
export const requireGymAdminTenant = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const token = req.headers.authorization?.split(" ")[1];
  const tenantId = normalizeTenantScopeId(req.params.tenantId);
  if (!token)
    return sendResponse(res, {
      statusCode: 401,
      success: false,
      message: "No token provided",
      data: null,
    });
  if (!tenantId)
    return sendResponse(res, {
      statusCode: 400,
      success: false,
      message: "Unsupported tenant",
      data: null,
    });
  try {
    const secret = getSessionSecret();
    if (!secret) throw new Error("SESSION_SECRET is not configured");
    const decoded = jwt.verify(token, secret) as IUserPayload;
    const liveTenant = await findLiveTenant(tenantId);
    if (!liveTenant)
      return sendResponse(res, {
        statusCode: 400,
        success: false,
        message: "Unsupported tenant",
        data: null,
      });
    const user = await UserModel.findOne({
      _id: decoded.id,
      isDeleted: { $ne: true },
      isVerified: true,
      gymAdminTenantIds: tenantId,
    }).select("_id firstName lastName role tenantId gymAdminTenantIds");
    if (!user)
      return sendResponse(res, {
        statusCode: 403,
        success: false,
        message: "Gym administrator access is required for this tenant",
        data: null,
      });
    (req as any).user = decoded;
    (req as any).gymAdminTenantId = tenantId;
    (req as any).gymAdminUser = user;
    return next();
  } catch {
    return sendResponse(res, {
      statusCode: 401,
      success: false,
      message: "Session expired — please sign in again",
      data: null,
    });
  }
};
