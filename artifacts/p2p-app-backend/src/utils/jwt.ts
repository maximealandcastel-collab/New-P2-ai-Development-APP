import * as jwt from "jsonwebtoken";
import { SESSION_SECRET } from "../config";

export const signToken = (
  payload: object,
  expiresIn?: jwt.SignOptions["expiresIn"]
) => {
  if (!SESSION_SECRET) throw new Error("SESSION_SECRET is not configured");
  return jwt.sign(payload, SESSION_SECRET as jwt.Secret, { expiresIn });
};

export const verifyToken = (token: string) => {
  if (!SESSION_SECRET) throw new Error("SESSION_SECRET is not configured");
  return jwt.verify(token, SESSION_SECRET as jwt.Secret);
};
