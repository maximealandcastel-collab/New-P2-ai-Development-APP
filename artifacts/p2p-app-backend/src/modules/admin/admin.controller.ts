// admin.controller.ts

import { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync";
import ApiError from "../../errors/ApiError";
import httpStatus from "http-status";
import { Types } from "mongoose";
import sendResponse from "../../utils/sendResponse";
import { AdminService } from "./admin.service";
import { UserModel } from "../user/user.model";
import { UserService } from "../user/user.service";
import {
  normalizeTenantSlug,
  requireLiveTenant,
} from "../tenantAccess/tenantAccess.service";
import { hashPassword } from "../user/user.utils";

// type UserPayload = {
//   id: string;
//   role: string;
//   email: string;
//   iat: number;
//   exp: number;
// };

const changeUserStatus = catchAsync(async (req: Request, res: Response) => {
  const { days } = req.query;
  if (!days)
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Days is required if you want to suspend anyone!",
    );

  const updateStatus = await AdminService.updateStatus(
    new Types.ObjectId(req.params?.userId),
    Number(days),
  );

  return sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "User suspention action perform.",
    data: updateStatus,
  });
});

// const addCommitionRate = catchAsync(async (req: Request, res: Response) => {
//   const user = req.user as unknown as UserPayload;
//   const { commissionType, commissionRate } = req.body;

//   if (!user?.id || user.role !== "admin") {
//     throw new ApiError(httpStatus.UNAUTHORIZED, "Unauthorized user");
//   }

//   const updatedRate = await CommissionModel.findOneAndUpdate(
//     { commissionType, commissionRate },
//     { new: true, upsert: true }
//   );

//   return sendResponse(res, {
//     statusCode: httpStatus.OK,
//     success: true,
//     message: "Commission rate updated successfully",
//     data: updatedRate,
//   });
// });

const getMetrics = catchAsync(async (_req: Request, res: Response) => {
  const data = await AdminService.getMetrics();
  return sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Metrics fetched",
    data,
  });
});

const getOnboardedGyms = catchAsync(async (_req: Request, res: Response) => {
  const data = await AdminService.getOnboardedGyms();
  return sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Onboarded gyms fetched",
    data,
  });
});

// GET /api/v1/admin/users?filter=all|verified|unverified|active_subs|admin_bypass|today|week|month|trainer|user
const getUsersByFilter = catchAsync(async (req: Request, res: Response) => {
  const filter = (req.query.filter as string) || "all";
  const requestedTenantId = req.query.tenantId;
  const tenantId = normalizeTenantSlug(requestedTenantId);
  if (requestedTenantId !== undefined && !tenantId) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid tenant");
  }
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, parseInt(req.query.limit as string) || 50);
  const skip = (page - 1) * limit;

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const farFuture = new Date(now.getTime() + 50 * 365 * 24 * 60 * 60 * 1000);

  let query: any = {};
  switch (filter) {
    case "verified":
      query = { isVerified: true };
      break;
    case "unverified":
      query = { isVerified: { $ne: true } };
      break;
    case "active_subs":
      query = {
        subscriptionEndDate: { $gt: now },
        subscriptionTier: { $in: ["monthly", "annual"] },
      };
      break;
    case "admin_bypass":
      query = { subscriptionEndDate: { $gt: farFuture } };
      break;
    case "today":
      query = { createdAt: { $gte: startOfToday } };
      break;
    case "week":
      query = { createdAt: { $gte: startOfWeek } };
      break;
    case "month":
      query = { createdAt: { $gte: startOfMonth } };
      break;
    case "trainer":
      query = { role: "trainer" };
      break;
    case "user":
      query = { role: "user" };
      break;
    default:
      query = {};
      break;
  }
  if (tenantId) query = { ...query, tenantId };

  const [users, total] = await Promise.all([
    UserModel.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select(
        "firstName lastName email role isVerified isDeleted subscriptionTier subscriptionEndDate createdAt referredByCode profilePicture phoneNumber",
      ),
    UserModel.countDocuments(query),
  ]);

  return sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Users fetched",
    data: { users, total, page, limit, pages: Math.ceil(total / limit) },
  });
});

// PATCH /api/v1/admin/users/:userId/verify  — toggle isVerified
const setVerified = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { isVerified } = req.body;
  const updated = await UserModel.findByIdAndUpdate(
    userId,
    { $set: { isVerified: !!isVerified } },
    { new: true, select: "email isVerified role" },
  );
  if (!updated) throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  return sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Updated",
    data: updated,
  });
});

// PATCH /api/v1/admin/users/:userId/role  — change role
const setRole = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { role } = req.body;
  if (!["user", "trainer", "admin"].includes(role))
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid role");
  const updated = await UserModel.findByIdAndUpdate(
    userId,
    { $set: { role } },
    { new: true, select: "email role isVerified" },
  );
  if (!updated) throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  return sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Role updated",
    data: updated,
  });
});

// PATCH /api/v1/admin/users/:userId/suspend — suspend or reactivate
const suspendUser = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { suspend, reason } = req.body;
  const updated = await UserModel.findByIdAndUpdate(
    userId,
    { $set: { isDeleted: !!suspend } },
    { new: true, select: "email role isDeleted isVerified" },
  );
  if (!updated) throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  return sendResponse(res, {
    statusCode: 200,
    success: true,
    message: suspend
      ? `Account suspended: ${reason || ""}`
      : "Account reactivated",
    data: updated,
  });
});

// PATCH /api/v1/admin/users/:userId/grant-access — grant free subscription access
const grantAccess = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { tier, days } = req.body; // tier: "annual"|"monthly", days: number
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + (days || 365));
  const updated = await UserModel.findByIdAndUpdate(
    userId,
    {
      $set: {
        subscriptionTier: tier || "annual",
        subscriptionEndDate: expiresAt,
      },
    },
    { new: true, select: "email role subscriptionTier subscriptionEndDate" },
  );
  if (!updated) throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  return sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Access granted",
    data: updated,
  });
});

// PATCH /api/v1/admin/fix-role — fix a user's role by email (one-shot utility)
const fixRoleByEmail = catchAsync(async (req: Request, res: Response) => {
  const { email, role } = req.body;
  if (!email || !role)
    throw new ApiError(httpStatus.BAD_REQUEST, "email and role required");
  if (!["user", "trainer", "admin"].includes(role))
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid role");
  const updated = await UserModel.findOneAndUpdate(
    { email: email.toLowerCase().trim() },
    { $set: { role } },
    { new: true, select: "email role isVerified" },
  );
  if (!updated) throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  return sendResponse(res, {
    statusCode: 200,
    success: true,
    message: `Role set to ${role}`,
    data: updated,
  });
});

// This is deliberately separate from global role administration.
const setGymAdminMembership = catchAsync(
  async (req: Request, res: Response) => {
    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const tenantId = normalizeTenantSlug(req.body.tenantId);
    const enabled = req.body.enabled;
    if (!email || !tenantId || typeof enabled !== "boolean") {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        "email, valid tenantId, and boolean enabled are required",
      );
    }
    if (enabled) await requireLiveTenant(tenantId);
    const update = enabled
      ? { $addToSet: { gymAdminTenantIds: tenantId } }
      : { $pull: { gymAdminTenantIds: tenantId } };
    const user = await UserModel.findOneAndUpdate({ email }, update, {
      new: true,
      select: "email role gymAdminTenantIds",
    });
    if (!user) throw new ApiError(httpStatus.NOT_FOUND, "User not found");
    return sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: enabled
        ? "Gym administrator membership granted"
        : "Gym administrator membership revoked",
      data: user,
    });
  },
);

// Tenant membership is independent from gym-administrator authority. This
// endpoint is intentionally global-admin-only at the route layer and accepts
// only normalized tenant IDs. Assignments additionally require a live
// TenantAccess record; historical IDs can still be removed.
const setUserTenantMembership = catchAsync(
  async (req: Request, res: Response) => {
    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const tenantId = normalizeTenantSlug(req.body.tenantId);
    const enabled = req.body.enabled === undefined ? true : req.body.enabled;
    if (!email || !tenantId || typeof enabled !== "boolean") {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        "email, valid tenantId, and boolean enabled are required",
      );
    }
    if (enabled) await requireLiveTenant(tenantId);
    const user = await UserModel.findOneAndUpdate(
      enabled ? { email } : { email, tenantId },
      enabled
        ? { $set: { tenantId } }
        : { $unset: { tenantId: "", tenantRole: "" } },
      {
        new: true,
        select: "email role tenantId gymAdminTenantIds isVerified",
      },
    );
    if (!user) throw new ApiError(httpStatus.NOT_FOUND, "User not found");
    return sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: enabled
        ? "User tenant membership assigned"
        : "User tenant membership revoked",
      data: user,
    });
  },
);

const setUserPassword = catchAsync(async (req: Request, res: Response) => {
  const email =
    typeof req.body.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  const password =
    typeof req.body.password === "string" ? req.body.password : "";
  if (!email || password.length < 8) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "email and a password of at least 8 characters are required",
    );
  }
  const user = await UserModel.findOneAndUpdate(
    { email },
    {
      $set: {
        password: await hashPassword(password),
        failedLoginAttempts: 0,
        loginLockUntil: null,
      },
    },
    { new: true, select: "email role isVerified" },
  );
  if (!user) throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  return sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "User password updated",
    data: user,
  });
});

// DELETE /api/v1/admin/users/:userId — anonymize and disable an account.
// This frees the original email for an intentionally fresh registration while
// retaining the old user ID for audit integrity and orphan-safe references.
const deleteUser = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.params;
  const adminId = (req.user as any)?.id;
  if (adminId && adminId !== "admin" && adminId === userId) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Administrators cannot delete their own account",
    );
  }
  const user = await UserModel.findById(userId).select("email isDeleted");
  if (!user) throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  if (user.isDeleted) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Account is already deleted");
  }
  await UserService.userDelete(userId, user.email);
  return sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "User account deleted",
    data: null,
  });
});

export const AdminController = {
  changeUserStatus,
  getMetrics,
  getOnboardedGyms,
  getUsersByFilter,
  setVerified,
  setRole,
  suspendUser,
  grantAccess,
  fixRoleByEmail,
  setGymAdminMembership,
  setUserTenantMembership,
  setUserPassword,
  deleteUser,
};
