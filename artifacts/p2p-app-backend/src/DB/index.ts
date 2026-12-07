import { CommissionModel, CommissionType } from "../modules/admin/admin.model";
import { seedAffiliates } from "../modules/affiliate/affiliate.service";
import { AboutModel } from "../modules/settings/About/About.model";
import { PrivacyModel } from "../modules/settings/privacy/Privacy.model";
import { TermsModel } from "../modules/settings/Terms/Terms.model";
import { UserModel } from "../modules/user/user.model";
import { TrainerModel } from "../modules/trainer/trainer.model";
import { hashPassword } from "../modules/user/user.utils";
import {
  PRIVACY_POLICY,
  TERMS_OF_SERVICE,
} from "./seedLegalContent";

const admin2 = {
  firstName: "Admin",
  lastName: "test",
  email: "redacted-7932b2e116b0@example.invalid",
  dateOfBirth: "12/12/1990",
  gender: "not_prefer_to_say",
  passwordEnvKey: "SEED_ADMIN_PASSWORD",
  role: "admin",
  isDeleted: false,
  isVerified: true,
};

// Owner accounts — seeded so app login always works even after a DB reset.
// P Money is an admin-capable owner: the mobile app can switch between the
// trainer workspace and the customer workspace while guardRole authorizes both.
const ownerMaxime = {
  firstName: "Maxime",
  lastName: "Castel",
  email: "redacted-37ebc4f75c4c@example.invalid",
  gender: "not_prefer_to_say",
  passwordEnvKey: "OWNER_MAXIME_PASSWORD",
  role: "trainer",
  isDeleted: false,
  isVerified: true,
  subscriptionTier: "annual",
};

const ownerPMoney = {
  firstName: "P",
  lastName: "Money",
  email: "redacted-623489b09846@example.invalid",
  gender: "not_prefer_to_say",
  passwordEnvKey: "OWNER_PMONEY_PASSWORD",
  role: "admin",
  isDeleted: false,
  isVerified: true,
  subscriptionTier: "annual",
};

const defaultAbout = {
  description:
    "P2P Fit Tech AI connects people with professional trainers and AI-powered fitness tools for personalized coaching, workouts, nutrition guidance, and progress support.",
};

export const seedSuperAdmin = async () => {
  // Passwords are deployment secrets. Existing accounts are never overwritten
  // during boot, so restarting the service cannot silently rotate credentials.
  for (const adminData of [admin2]) {
    const configuredPassword = process.env[adminData.passwordEnvKey];
    const exists = await UserModel.findOne({ email: adminData.email });
    if (!exists && configuredPassword) {
      const hashedPassword = await hashPassword(configuredPassword);
      const { passwordEnvKey: _passwordEnvKey, ...accountData } = adminData;
      await UserModel.create({ ...accountData, password: hashedPassword });
      console.log("Admin account created");
    } else if (!exists) {
      console.warn("Admin account not created because its password secret is missing");
    }
  }

  // Owner accounts are created only when explicitly configured and are not
  // upserted. In particular, never re-apply a password on every boot.
  for (const ownerData of [ownerMaxime, ownerPMoney]) {
    const configuredPassword = process.env[ownerData.passwordEnvKey];
    const existingUser = await UserModel.findOne({ email: ownerData.email });

    if (existingUser) {
      continue;
    }
    if (!configuredPassword) {
      console.warn(
        `Owner account not created because ${ownerData.passwordEnvKey} is missing.`,
      );
      continue;
    }

    const secureOwnerFields: Record<string, unknown> = {
      firstName: ownerData.firstName,
      lastName: ownerData.lastName,
      gender: ownerData.gender,
      role: ownerData.role,
      isDeleted: false,
      isVerified: true,
      subscriptionTier: ownerData.subscriptionTier,
    };

    secureOwnerFields.password = await hashPassword(configuredPassword);
    const user = await UserModel.create({
      ...secureOwnerFields,
      email: ownerData.email,
    });
    console.log("Owner account created");

    // Ensure a TrainerModel profile exists so the video library and trainer UI work
    if (user?._id) {
      const trainerExists = await TrainerModel.findOne({ userId: user._id });
      if (!trainerExists) {
        await TrainerModel.create({
          userId: user._id,
          name: `${ownerData.firstName} ${ownerData.lastName}`,
          bio: "P2P FitTech AI owner & trainer",
          gender: ownerData.gender === "not_prefer_to_say" ? "male" : ownerData.gender,
          isActive: true,
          isVerified: true,
          subscriptionPrice: { free: true },
        });
        console.log("Trainer profile created for owner");
      } else {
        console.log("Trainer profile already exists for owner");
      }
    }
  }
};

export const seedPrivacy = async () => {
  await PrivacyModel.findOneAndUpdate(
    {},
    { description: PRIVACY_POLICY },
    { new: true, upsert: true },
  );
};
export const seedTerms = async () => {
  await TermsModel.findOneAndUpdate(
    {},
    { description: TERMS_OF_SERVICE },
    { new: true, upsert: true },
  );
};
export const seedAbout = async () => {
  const about = await AboutModel.findOne();
  if (!about) {
    await AboutModel.create(defaultAbout);
  }
};
export const seedCommitionRate = async () => {
  const commitionRate = await CommissionModel.findOne();
  if (!commitionRate) {
    await CommissionModel.create({
      commitionType: CommissionType.GLOBAL,
      commitionRate: 10,
    });
  }
};

export { seedBuiltInTrainers } from "./seedBuiltInTrainers";
export { seedAffiliates };
export default seedSuperAdmin;
