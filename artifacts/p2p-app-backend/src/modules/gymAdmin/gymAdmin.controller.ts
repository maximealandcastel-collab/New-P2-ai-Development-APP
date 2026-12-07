import { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { UserModel } from "../user/user.model";
import { TrainerModel } from "../trainer/trainer.model";
import { SubscriptionModel } from "../subscription/subscription.model";
import { getEnterpriseFitnessKnowledge } from "../../knowledge/enterpriseFitnessKnowledge";

const tenant = (req: Request) => (req as any).gymAdminTenantId as string;
const userFields = "firstName lastName email role isVerified subscriptionTier subscriptionEndDate createdAt profilePicture";
const tenantUserMatch = (tenantId: string) => ({ tenantId, isDeleted: { $ne: true } });
const tenantLookup = (tenantId: string) => [
  { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "tenantUser" } },
  { $unwind: "$tenantUser" },
  { $match: { "tenantUser.tenantId": tenantId, "tenantUser.isDeleted": { $ne: true } } },
];

export const getDashboard = catchAsync(async (req: Request, res: Response) => {
  const tenantId = tenant(req);
  const administrator = (req as any).gymAdminUser;
  const now = new Date();
  const match = tenantUserMatch(tenantId);
  const [signups, members, activeSubscriptions, trainers, recentUsers, recentTrainers, recentSubscriptions] = await Promise.all([
    UserModel.countDocuments(match),
    UserModel.countDocuments({ ...match, role: "user" }),
    SubscriptionModel.aggregate([
      ...tenantLookup(tenantId), { $match: { status: "active", endDate: { $gt: now } } }, { $sort: { createdAt: -1 } },
      { $facet: { count: [{ $count: "value" }], subscriptions: [{ $limit: 10 }, { $project: { userId: 1, trainerId: 1, status: 1, startDate: 1, endDate: 1, createdAt: 1, "tenantUser.firstName": 1, "tenantUser.lastName": 1 } }] } },
    ]),
    TrainerModel.aggregate([...tenantLookup(tenantId), { $count: "count" }]),
    UserModel.find(match).sort({ createdAt: -1 }).limit(10).select(userFields).lean(),
    TrainerModel.aggregate([...tenantLookup(tenantId), { $sort: { createdAt: -1 } }, { $limit: 10 }, { $project: { name: 1, specialty: 1, profileImage: 1, isActive: 1, isVerified: 1, createdAt: 1 } }]),
    SubscriptionModel.aggregate([...tenantLookup(tenantId), { $sort: { createdAt: -1 } }, { $limit: 10 }, { $project: { userId: 1, trainerId: 1, status: 1, startDate: 1, endDate: 1, createdAt: 1, "tenantUser.firstName": 1, "tenantUser.lastName": 1 } }]),
  ]);
  return sendResponse(res, { statusCode: 200, success: true, message: "Gym dashboard fetched", data: {
    tenantId,
    administrator: {
      firstName: administrator?.firstName || "",
      lastName: administrator?.lastName || "",
    },
    counts: { signups, members, activeSubscriptions: activeSubscriptions[0]?.count?.[0]?.value || 0, trainers: trainers[0]?.count || 0 },
    recentSignups: recentUsers, activeSubscriptions: activeSubscriptions[0]?.subscriptions || [], recentTrainers, recentActivity: recentSubscriptions,
  } });
});

export const listTenantUsers = catchAsync(async (req: Request, res: Response) => {
  const tenantId = tenant(req);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const match = tenantUserMatch(tenantId);
  const [users, total] = await Promise.all([
    UserModel.find(match).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).select(userFields).lean(),
    UserModel.countDocuments(match),
  ]);
  return sendResponse(res, { statusCode: 200, success: true, message: "Tenant users fetched", data: { tenantId, users, total, page, limit } });
});

export const listTenantTrainers = catchAsync(async (req: Request, res: Response) => {
  const tenantId = tenant(req);
  const trainers = await TrainerModel.aggregate([...tenantLookup(tenantId), { $project: { name: 1, specialty: 1, profileImage: 1, isActive: 1, isVerified: 1, createdAt: 1 } }, { $sort: { createdAt: -1 } }]);
  return sendResponse(res, { statusCode: 200, success: true, message: "Tenant trainers fetched", data: { tenantId, trainers } });
});

export const getTenantKnowledge = catchAsync(async (req: Request, res: Response) => {
  const tenantId = tenant(req);
  return sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Enterprise fitness knowledge fetched",
    data: getEnterpriseFitnessKnowledge(tenantId),
  });
});