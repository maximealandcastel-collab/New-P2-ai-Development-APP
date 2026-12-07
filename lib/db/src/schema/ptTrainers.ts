import { pgTable, serial, text, timestamp, boolean } from "drizzle-orm/pg-core";

export const ptTrainersTable = pgTable("pt_trainers", {
  id: serial("id").primaryKey(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  mobilePlatform: text("mobile_platform"),
  mobileAppInfo: text("mobile_app_info"),
  bio: text("bio"),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type PTTrainer = typeof ptTrainersTable.$inferSelect;
export type InsertPTTrainer = typeof ptTrainersTable.$inferInsert;
