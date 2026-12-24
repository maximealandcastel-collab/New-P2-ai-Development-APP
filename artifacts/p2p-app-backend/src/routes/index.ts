import express from "express";
import { routesConfig } from "./routesConfig";

import { guardRole } from "../middlewares/roleGuard";
import { createMealPair } from "./mealPair";

const router = express.Router();
const apiPath = "/api/v1";

router.post(`${apiPath}/meal-prep/generate`, guardRole(["user", "trainer"]), createMealPair);

routesConfig.forEach(({ path, handler }) =>
  router.use(`${apiPath}/${path}`, handler)
);

export default router;
