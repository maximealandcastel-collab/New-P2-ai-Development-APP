import express from "express";
import { verifyIAPController, appleEnvironmentController, appleNotificationController } from "./iap.controller";
import { guardRole } from "../../middlewares/roleGuard";

const router = express.Router();

router.get("/apple/environment", appleEnvironmentController);
// Apple has no app-user JWT. Its signed payload is verified cryptographically.
router.post("/apple/notifications", appleNotificationController);
router.post("/verify", guardRole(["user", "trainer"]), verifyIAPController);

export const IAPRoutes = router;
