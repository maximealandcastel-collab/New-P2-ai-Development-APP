import express from "express";
import { routesConfig } from "./routesConfig";

import { guardRole } from "../middlewares/roleGuard";
import { createMealPair, generateMealPlans } from "./mealPair";

const router = express.Router();
const apiPath = "/api/v1";

router.post(`${apiPath}/meal-prep/generate`, guardRole(["user", "trainer"]), createMealPair);

router.post(`${apiPath}/meal-prep/plans`, guardRole(["user", "trainer"]), generateMealPlans);

routesConfig.forEach(({ path, handler }) =>
  router.use(`${apiPath}/${path}`, handler)
);

export default router;
