import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import sendResponse from "../../utils/sendResponse";
import { getSessionSecret } from "../../config";
import { UserModel } from "../user/user.model";
import { normalizeTenantRole } from "../tenantAccess/tenantAccess.service";
import { normalizeTenantScopeId } from "../../config/tenants";
import { liveConfigurationFor, liveTenantConfigurations } from "./enterprise.service";
import { EnterpriseSessionModel } from "./enterprise-session.model";
import { logger } from "../../utils/logger";

const unauthorized = (res: Response) =>
  sendResponse(res, { statusCode: 401, success: false, message: "Session expired — please sign in again", data: null });

const sessionUser = async (req: Request, res: Response) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    unauthorized(res);
    return null;
  }
  let userId: string;
  try {
    const secret = getSessionSecret();
    if (!secret) throw new Error("SESSION_SECRET is not configured");
    const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] }) as { id?: string };
    if (!decoded.id) throw new Error("Invalid session");
    userId = decoded.id;
  } catch {
    unauthorized(res);
    return null;
  }
  // Database outages are service failures, not evidence that a valid session
  // was revoked. Let the endpoint return 503 rather than a misleading 401.
    const user = await UserModel.findOne({
      _id: userId,
      isDeleted: { $ne: true },
      isVerified: true,
    }).select("_id role tenantId tenantRole gymAdminTenantIds").lean();
    if (!user) {
      unauthorized(res);
      return null;
    }
    return user;
};

export const membershipsFor = async (user: any) => {
  const candidates = new Map<string, string[]>();
  const tenantId = normalizeTenantScopeId(user.tenantId);
  const role =
    normalizeTenantRole(user.tenantRole) ||
    (user.role === "trainer" ? "trainer" : user.role === "user" ? "member" : undefined);
  if (tenantId && role) candidates.set(tenantId, [role]);
  for (const rawId of Array.isArray(user.gymAdminTenantIds) ? user.gymAdminTenantIds : []) {
    const id = normalizeTenantScopeId(rawId);
    if (!id) continue;
    candidates.set(id, Array.from(new Set([...(candidates.get(id) || []), "admin"])));
  }
  const memberships = [];
  for (const [id, roles] of candidates) {
    const tenant = await liveConfigurationFor(id);
    if (tenant) memberships.push({ tenant, roles });
  }
  return memberships;
};

export const bootstrap = async (req: Request, res: Response) => {
  try {
  const user = await sessionUser(req, res);
  if (!user) return;
  const memberships = await membershipsFor(user);
  const selection = await EnterpriseSessionModel.findOne({ userId: user._id }).lean() as any;
  // An explicit personal-mode selection must not silently re-enter a gym.
  // A revoked selection must not silently switch the account into another gym.
  const selected = selection
    ? memberships.find(item => item.tenant.id === selection.tenantId)
    : memberships[0];
  const location = selected && selection?.locationId
    ? selected.tenant.locations.find((item: any) => item.id === selection.locationId)
    : null;
  const context = selected
    ? {
        tenant: selected.tenant,
        roles: selected.roles,
        capabilities: selected.roles.some((role) => ["admin", "owner", "staff"].includes(role))
          ? ["gym_admin"]
          : [],
        locationId: location?.id ?? null,
      }
    : null;
  return sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Enterprise access bootstrapped",
    data: { context, currentTenantId: selected?.tenant.id ?? null,
      locationId: location?.id ?? null,
      choices: memberships.map(item => ({tenantId:item.tenant.id,tenantName:item.tenant.name,roles:item.roles,status:"active"})),
      memberships: { items: memberships, nextCursor: null } },
  });
  } catch {
    logger.warn("[enterprise] Bootstrap temporarily unavailable");
    return sendResponse(res, {statusCode:503,success:false,message:"Gym access could not be refreshed. Please retry.",data:null});
  }
};

export const selectContext = async (req: Request, res: Response) => {
  try {
    const user = await sessionUser(req, res);
    if (!user) return;
    const { tenantId, locationId = null } = req.body ?? {};
    if ((tenantId !== null && (typeof tenantId !== "string" || !tenantId)) ||
        (locationId !== null && (typeof locationId !== "string" || !locationId)) ||
        (tenantId === null && locationId !== null)) {
      return sendResponse(res, {statusCode:400,success:false,message:"Invalid gym or location selection",data:null});
    }
    const memberships = await membershipsFor(user);
    const selected = memberships.find(item => item.tenant.id === tenantId);
    if (tenantId !== null && !selected) {
      return sendResponse(res, {statusCode:403,success:false,message:"Gym membership required",data:null});
    }
    if (locationId !== null && !selected?.tenant.locations.some((item: any) => item.id === locationId)) {
      return sendResponse(res, {statusCode:403,success:false,message:"Location is not available in this gym",data:null});
    }
    await EnterpriseSessionModel.updateOne({userId:user._id},
      {$set:{tenantId,locationId}},{upsert:true,runValidators:true});
    // Re-read current membership before returning context; the selection itself
    // never authorizes subsequent requests.
    return bootstrap(req,res);
  } catch {
    logger.warn("[enterprise] Gym selection temporarily unavailable");
    return sendResponse(res, {statusCode:503,success:false,message:"Gym selection could not be saved. Please retry.",data:null});
  }
};

export const directory = async (req: Request, res: Response) => {
  try {
  return sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Enterprise gyms retrieved",
    data: {
      items: await liveTenantConfigurations(String(req.query.q || ""), String(req.query.tag || "")),
      nextCursor: null,
    },
  });
  } catch {
    return sendResponse(res,{statusCode:503,success:false,message:"Gym directory is temporarily unavailable",data:null});
  }
};

export const memberships = async (req: Request, res: Response) => {
  try {
  const user = await sessionUser(req, res);
  if (!user) return;
  const items = await membershipsFor(user);
  return sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Enterprise memberships retrieved",
    data: { items, nextCursor: null },
  });
  } catch {
    return sendResponse(res,{statusCode:503,success:false,message:"Gym memberships could not be refreshed",data:null});
  }
};