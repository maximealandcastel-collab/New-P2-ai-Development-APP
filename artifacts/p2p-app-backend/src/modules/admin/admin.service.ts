import mongoose, { Types } from "mongoose";
import { UserModel } from "../user/user.model";
import { TrainerModel } from "../trainer/trainer.model";
import { listLiveTenants } from "../tenantAccess/tenantAccess.service";

// admin.service.ts
const updateStatus = async (userId: Types.ObjectId, days: number) => {
  let extendDays = new Date();
  extendDays.setDate(extendDays.getDate() + days);
  const user = await UserModel.findByIdAndUpdate(
    userId,
    {
      lockUntil: days ? extendDays : null,
    },
    { new: true },
  ).select("lockUntil");

  return user;
};
const getUsers = async (query: object) => {
  const clients = await UserModel.find(query).select(
    "frist_name last_name email phone city",
  );
  return clients;
};

// Helper function to calculate the start and end of the current week
function getCurrentWeekDates() {
  const currentDate = new Date();

  // Convert current date to Bangladesh Standard Time (UTC+6)
  const bangladeshTime = new Date(
    currentDate.toLocaleString("en-US", { timeZone: "Asia/Dhaka" }),
  );

  // Set the start of the week (Sunday) at midnight in BST
  const startOfWeek = new Date(bangladeshTime);
  startOfWeek.setDate(bangladeshTime.getDate() - bangladeshTime.getDay()); // Sunday
  startOfWeek.setHours(0, 0, 0, 0); // Set to midnight (start of Sunday)

  // Set the end of the week (Saturday) at 23:59:59.999 in BST
  const endOfWeek = new Date(bangladeshTime);
  endOfWeek.setDate(bangladeshTime.getDate() + (6 - bangladeshTime.getDay())); // Saturday
  endOfWeek.setHours(23, 59, 59, 999); // Set to the end of the day (11:59:59.999 PM)

  return { startOfWeek, endOfWeek };
}

const getMetrics = async () => {
  const now = new Date();

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const startOf30Days = new Date(now);
  startOf30Days.setDate(now.getDate() - 29);
  startOf30Days.setHours(0, 0, 0, 0);

  const [
    totalUsers,
    activeMemberUsers,
    activeTrainerProfiles,
    todaySignups,
    weekSignups,
    monthSignups,
    verifiedUsers,
    subscriptionBreakdown,
    roleBreakdown,
    dailySignups,
    recentUsers,
    adminBypassUsers,
  ] = await Promise.all([
    UserModel.countDocuments({}),
    UserModel.countDocuments({ role: "user", isDeleted: { $ne: true } }),
    TrainerModel.countDocuments({ isActive: { $ne: false } }),
    UserModel.countDocuments({ createdAt: { $gte: startOfToday } }),
    UserModel.countDocuments({ createdAt: { $gte: startOfWeek } }),
    UserModel.countDocuments({ createdAt: { $gte: startOfMonth } }),
    UserModel.countDocuments({ isVerified: true }),
    UserModel.aggregate([
      { $group: { _id: "$subscriptionTier", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    UserModel.aggregate([
      { $group: { _id: "$role", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    UserModel.aggregate([
      { $match: { createdAt: { $gte: startOf30Days } } },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    UserModel.find({})
      .sort({ createdAt: -1 })
      .limit(50)
      .select(
        "email role isVerified subscriptionTier subscriptionEndDate createdAt lockUntil",
      ),
    UserModel.countDocuments({
      subscriptionEndDate: {
        $gt: new Date(now.getTime() + 50 * 365 * 24 * 60 * 60 * 1000),
      },
    }),
  ]);

  const activeSubscriptions = await UserModel.countDocuments({
    subscriptionEndDate: { $gt: now },
    subscriptionTier: { $in: ["monthly", "annual"] },
  });

  return {
    overview: {
      totalUsers,
      activeMemberUsers,
      activeTrainerProfiles,
      liveUserCount: activeMemberUsers + activeTrainerProfiles,
      todaySignups,
      weekSignups,
      monthSignups,
      verifiedUsers,
      unverifiedUsers: totalUsers - verifiedUsers,
      activeSubscriptions,
      adminBypassUsers,
    },
    subscriptionBreakdown: subscriptionBreakdown.map((s) => ({
      tier: s._id || "none",
      count: s.count,
    })),
    roleBreakdown: roleBreakdown.map((r) => ({
      role: r._id || "unknown",
      count: r.count,
    })),
    dailySignups: dailySignups.map((d) => ({
      date: d._id,
      count: d.count,
    })),
    recentUsers,
  };
};

const getOnboardedGyms = async () => {
  const now = new Date();
  const liveTenants = await listLiveTenants();
  const liveTenantIds = liveTenants.map((tenant) => tenant.tenantId);

  if (!liveTenantIds.length) {
    return {
      gyms: [],
      generatedAt: new Date().toISOString(),
    };
  }

  const rows = await UserModel.aggregate<{
    _id: string;
    members: number;
    trainers: number;
    activeSubscriptions: number;
  }>([
    {
      $match: {
        tenantId: { $in: liveTenantIds },
        isDeleted: { $ne: true },
      },
    },
    {
      $group: {
        _id: "$tenantId",
        members: {
          $sum: { $cond: [{ $eq: ["$role", "user"] }, 1, 0] },
        },
        trainers: {
          $sum: { $cond: [{ $eq: ["$role", "trainer"] }, 1, 0] },
        },
        activeSubscriptions: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $in: ["$subscriptionTier", ["monthly", "annual"]] },
                  { $gt: ["$subscriptionEndDate", now] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  const staffCounts = await UserModel.aggregate<{ _id: string; staff: number }>(
    [
      {
        $match: {
          gymAdminTenantIds: { $in: liveTenantIds },
          isDeleted: { $ne: true },
        },
      },
      { $unwind: "$gymAdminTenantIds" },
      { $match: { gymAdminTenantIds: { $in: liveTenantIds } } },
      { $group: { _id: "$gymAdminTenantIds", staff: { $sum: 1 } } },
    ],
  );

  const byTenant = new Map(rows.map((row) => [row._id, row]));
  const staffByTenant = new Map(staffCounts.map((row) => [row._id, row.staff]));

  return {
    gyms: liveTenants.map(({ tenantId, displayName }) => {
      const row = byTenant.get(tenantId);
      return {
        tenantId,
        displayName,
        members: row?.members ?? 0,
        trainers: row?.trainers ?? 0,
        staff: staffByTenant.get(tenantId) ?? 0,
        activeSubscriptions: row?.activeSubscriptions ?? 0,
        classes: null,
      };
    }),
    generatedAt: new Date().toISOString(),
  };
};

export const AdminService = {
  getUsers,
  getMetrics,
  getOnboardedGyms,
  updateStatus,
};
