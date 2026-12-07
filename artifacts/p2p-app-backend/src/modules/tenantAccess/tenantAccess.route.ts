import { Router } from "express";
import { guardRole } from "../../middlewares/roleGuard";
import { TenantAccessController } from "./tenantAccess.controller";

const router = Router();

router.get("/live", TenantAccessController.live);
router.get(
  "/:tenantId/access-codes",
  guardRole(["admin"]),
  TenantAccessController.codeStatus,
);
router.post(
  "/:tenantId/access-codes/:role/rotate",
  guardRole(["admin"]),
  TenantAccessController.rotateCode,
);

export const TenantAccessRoutes = router;