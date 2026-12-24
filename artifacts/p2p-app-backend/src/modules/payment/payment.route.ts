import { getMockWallet, refillMockWallet } from "./mockWallet.controller";
import { Router } from "express";
import { guardRole } from "../../middlewares/roleGuard";
import { getMyPaymentsController } from "./payment.controller";

const router = Router();

// GET /payments/my — user sees payment history
router.get("/my", guardRole("user"), getMyPaymentsController);

router.get("/mock-wallet", guardRole("user"), getMockWallet);
router.post("/mock-wallet/refills", guardRole("user"), refillMockWallet);

export const PaymentRoutes = router;
