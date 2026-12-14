import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const gymOwnerAccountsTable = pgTable("gym_owner_accounts", {
  id: serial("id").primaryKey(),
  username: text("username").unique().notNull(),
  passwordHash: text("password_hash").notNull(),
  gymName: text("gym_name"),
  email: text("email"),
  stripeSessionId: text("stripe_session_id"),
  accessExpiresAt: timestamp("access_expires_at").notNull(),
  approvalStatus: text("approval_status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type GymOwnerAccountInsert = typeof gymOwnerAccountsTable.$inferInsert;
export type GymOwnerAccount = typeof gymOwnerAccountsTable.$inferSelect;
