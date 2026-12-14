import { Router } from "express";
import { guardRole } from "../../middlewares/roleGuard";
import { getMyPaymentsController } from "./payment.controller";

const router = Router();

// GET /payments/my — user sees payment history
router.get("/my", guardRole("user"), getMyPaymentsController);

export const PaymentRoutes = router;
