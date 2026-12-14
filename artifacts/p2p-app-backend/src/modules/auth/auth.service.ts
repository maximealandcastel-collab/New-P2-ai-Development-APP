import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { UserModel } from "../user/user.model";
import { signToken } from "../../utils/jwt";
import { redeemPromoCode } from "../promoCode/promoCode.service";
import { SubscriptionModel } from "../subscription/subscription.model";
import { getFirebaseAdmin } from "../notifications/pushNotification/firebaseAdmin";
import ApiError from "../../errors/ApiError";

// ── Auto-claim web subscription ─────────────────────────────────────────────
// After login/register, silently check if the email has a paid web purchase and
// auto-redeem the promo so the user gets instant mobile access without a code.
async function claimWebSubscription(userId: string, email: string): Promise<void> {
  try {
    // Skip if already subscribed
    const activeSub = await SubscriptionModel.findOne({ userId, status: "active" });
    if (activeSub) return;

    // Prefer explicit env var; fall back to localhost (same container in prod)
    const apiServerUrl = process.env.API_SERVER_URL || "http://localhost:8080";
    const adminKey = process.env.ADMIN_BYPASS_CODE;
    if (!adminKey) return;

    const res = await fetch(
      `${apiServerUrl}/api/clover/web-access/${encodeURIComponent(email)}`,
      { headers: { "x-admin-key": adminKey }, signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return;

    const data = await res.json() as { hasAccess: boolean; promoCode?: string | null };
    if (!data.hasAccess || !data.promoCode) return;

    await redeemPromoCode(userId, data.promoCode, {});
  } catch {
    // Non-fatal — user can still redeem manually
  }
}

export const registerService = async (payload: any) => {
  const hashed = await bcrypt.hash(payload.password, 12);

  const user = (await UserModel.create({
    ...payload,
    password: hashed,
  })) as any;

  const token = signToken({ id: user._id, role: user.role }, "7d");

  // Fire-and-forget: auto-grant subscription if this email has a web purchase
  claimWebSubscription(String(user._id), String(payload.email || "").toLowerCase().trim());

  return { user, token };
};

export const loginService = async (email: string, password: string) => {
  const user = await UserModel.findOne({ email: email?.trim().toLowerCase() }).select("+password");
  if (!user) throw new Error("User not found");

  const match = await bcrypt.compare(password, user.password);
  if (!match) throw new Error("Invalid credentials");

  const token = signToken({ id: user._id, role: user.role }, "7d");

  // Fire-and-forget: auto-grant subscription if this email has a web purchase
  claimWebSubscription(String(user._id), email.toLowerCase().trim());

  return { user, token };
};

export const googleLoginService = async (
  idToken: string,
  requestedRole: string = "user",
) => {
  if (!idToken) throw new Error("Google identity token is required");

  const firebase = getFirebaseAdmin();
  if (firebase.apps.length === 0) {
    throw new ApiError(503, "Google sign-in is not configured on the server");
  }

  let identity;
  try {
    identity = await firebase.auth().verifyIdToken(idToken, true);
  } catch {
    throw new ApiError(401, "Google sign-in could not be verified");
  }
  const email = identity.email?.trim().toLowerCase();
  if (!email || identity.email_verified !== true) {
    throw new ApiError(401, "Google account email must be verified");
  }

  const role = requestedRole === "trainer" ? "trainer" : "user";
  let user = await UserModel.findOne({ email });

  if (user?.isDeleted) {
    throw new ApiError(403, "This account is suspended");
  }

  if (!user) {
    const displayName = (identity.name || email.split("@")[0]).trim();
    const nameParts = displayName.split(/\s+/).filter(Boolean);
    const firstName = nameParts.shift() || "P2P";
    const lastName = nameParts.join(" ") || "Member";
    const generatedPassword = await bcrypt.hash(
      `${identity.uid}:${randomUUID()}`,
      12,
    );

    user = await UserModel.create({
      firstName,
      lastName,
      email,
      password: generatedPassword,
      gender: "not_prefer_to_say",
      role,
      profilePicture: identity.picture,
      isVerified: true,
    });
  } else if (!user.isVerified) {
    user.isVerified = true;
    if (!user.profilePicture && identity.picture) {
      user.profilePicture = identity.picture;
    }
    await user.save();
  }

  const token = signToken({ id: user._id, role: user.role }, "7d");
  claimWebSubscription(String(user._id), email);

  return { user, token };
};
