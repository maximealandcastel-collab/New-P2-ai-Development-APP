import { Router } from "express";
import { guardRole } from "../../middlewares/roleGuard";
import { AdminController } from "./admin.controller";

const router = Router();

// All admin routes require a verified JWT whose identity is currently an admin
// in the database. Shared headers never grant platform-admin authority.
router
  .route("/change-user/status/:userId")
  .get(guardRole(["admin"]), AdminController.changeUserStatus);

router.get("/metrics",  guardRole(["admin"]), AdminController.getMetrics);
router.get("/onboarded-gyms", guardRole(["admin"]), AdminController.getOnboardedGyms);
router.get("/users",    guardRole(["admin"]), AdminController.getUsersByFilter);
router.patch("/users/:userId/verify",   guardRole(["admin"]), AdminController.setVerified);
router.patch("/users/:userId/role",     guardRole(["admin"]), AdminController.setRole);
router.patch("/users/:userId/suspend",  guardRole(["admin"]), AdminController.suspendUser);
router.patch("/users/:userId/grant-access", guardRole(["admin"]), AdminController.grantAccess);
router.patch("/fix-role",               guardRole(["admin"]), AdminController.fixRoleByEmail);
router.patch("/gym-admin-memberships", guardRole(["admin"]), AdminController.setGymAdminMembership);
router.patch("/user-tenant-memberships", guardRole(["admin"]), AdminController.setUserTenantMembership);
router.patch("/users/password", guardRole(["admin"]), AdminController.setUserPassword);
router.delete("/users/:userId", guardRole(["admin"]), AdminController.deleteUser);

export const AdminRoutes = router;
