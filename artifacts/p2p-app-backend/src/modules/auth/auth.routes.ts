import { Router } from "express";
import { register, login, googleLogin } from "./auth.controller";
const registerSchema: any = {
  body: {
    username: "string",
    password: "REDACTED_CONFIGURE_SECURELY",
  },
};
import { validate } from "../../middlewares/validate";

const router = Router();

router.post("/register", validate(registerSchema), register);
router.post("/login", login);
router.post("/google", googleLogin);

export default router;
