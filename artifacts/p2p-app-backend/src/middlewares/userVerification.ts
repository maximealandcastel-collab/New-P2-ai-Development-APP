import jwt, { JwtPayload } from "jsonwebtoken";
import { Response, NextFunction } from "express";
import { UserModel } from "../modules/user/user.model";
import { getSessionSecret } from "../config";

// extend JwtPayload so TS knows your token has these fields
export interface JwtPayloadWithUser extends JwtPayload {
  id: string;
  email: string;
  role: string;
}

export const userVerification = async (
  req: any,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const token = authHeader.split(" ")[1];
    const sessionSecret = getSessionSecret();
    if (!sessionSecret) {
      throw new Error("SESSION_SECRET is not configured");
    }
    const decoded: any = jwt.verify(
      token,
      sessionSecret
    );

    const user = await UserModel.findById(decoded.id).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    req.user = user;
    next();
  } catch (err) {
    console.error("JWT authentication failed");
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

export default userVerification;
