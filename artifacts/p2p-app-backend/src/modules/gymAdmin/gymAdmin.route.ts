import { Router } from "express";
import { requireGymAdminTenant } from "../../middlewares/gymAdminGuard";
import { getDashboard, getTenantKnowledge, listTenantTrainers, listTenantUsers } from "./gymAdmin.controller";

const router = Router();
router.get("/:tenantId/dashboard", requireGymAdminTenant, getDashboard);
router.get("/:tenantId/users", requireGymAdminTenant, listTenantUsers);
router.get("/:tenantId/trainers", requireGymAdminTenant, listTenantTrainers);
router.get("/:tenantId/knowledge", requireGymAdminTenant, getTenantKnowledge);
export const GymAdminRoutes = router;