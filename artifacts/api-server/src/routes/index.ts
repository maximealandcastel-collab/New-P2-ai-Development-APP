import { Router, type IRouter } from "express";
import healthRouter from "./health";
import analyticsRouter from "./analytics";
import adminRouter from "./admin";
import contactRouter from "./contact";
import p2pRouter from "./p2p";
import p2botRouter from "./p2bot";
import ptRouter from "./ptTrainers";
import portalRouter from "./portal";
import cuRouter from "./cu";
import enterpriseRouter from "./enterprise";
import rehabRouter from "./rehab";
import gymOwnerRouter from "./gymOwner";
import subscribersRouter from "./subscribers";
import freeTrialRouter from "./freeTrial";
import v1Router from "./v1/index";
import blackopsRouter from "./blackops";
import familyFundRouter from "./familyFund";
import promoCodeRouter from "./promoCode";
import affiliatesRouter from "./affiliates";
import smsRouter from "./sms";
import twmRouter from "./twm";
import whopRouter from "./whop";
import trialAccessRouter from "./trialAccess";
import cloverRouter from "./clover";
import repbotsRouter from "./repbots";

const router: IRouter = Router();

// ── V1 API (SwiftUI / Mobile App) ─────────────────────────────────────────────
router.use("/v1", v1Router);

// ── Existing routes ────────────────────────────────────────────────────────────
router.use(healthRouter);
router.use("/analytics", analyticsRouter);
router.use("/admin", adminRouter);
router.use("/p2p", p2pRouter);
router.use("/p2bot", p2botRouter);
router.use("/pt", ptRouter);
router.use("/cu", cuRouter);
router.use("/cu/admin/repbots", repbotsRouter);
router.use(portalRouter);
router.use(contactRouter);
router.use("/enterprise", enterpriseRouter);
router.use("/rehab", rehabRouter);
router.use(gymOwnerRouter);
router.use("/subscribers", subscribersRouter);
router.use("/free-trial", freeTrialRouter);
router.use("/blackops", blackopsRouter);
router.use(familyFundRouter);
router.use(promoCodeRouter);
router.use(affiliatesRouter);
router.use(smsRouter);
router.use("/twm", twmRouter);
router.use(whopRouter);
router.use("/trial-access", trialAccessRouter);
router.use("/clover", cloverRouter);

export default router;
