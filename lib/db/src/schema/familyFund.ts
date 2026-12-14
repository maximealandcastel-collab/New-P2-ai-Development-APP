import { pgTable, serial, text, numeric, timestamp, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const familyFundTransactions = pgTable("family_fund_transactions", {
  id: serial("id").primaryKey(),
  type: varchar("type", { length: 20 }).notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  member_name: text("member_name").notNull(),
  note: text("note"),
  stripe_session_id: text("stripe_session_id"),
  created_at: timestamp("created_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});

export const insertFamilyFundTransactionSchema = createInsertSchema(familyFundTransactions).omit({
  id: true,
  created_at: true,
  updated_at: true,
});
export type InsertFamilyFundTransaction = (typeof insertFamilyFundTransactionSchema)["_output"];
export type FamilyFundTransaction = typeof familyFundTransactions.$inferSelect;
