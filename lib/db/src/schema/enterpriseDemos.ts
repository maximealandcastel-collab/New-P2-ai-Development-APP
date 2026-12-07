import { pgTable, serial, text, timestamp, boolean, integer } from "drizzle-orm/pg-core";

export const enterpriseDemosTable = pgTable("enterprise_demos", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  stripeSessionId: text("stripe_session_id").unique(),
  stripeCustomerId: text("stripe_customer_id"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  amountCents: integer("amount_cents").notNull().default(4999),
  paid: boolean("paid").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  paidAt: timestamp("paid_at"),
});

export type EnterpriseDemoInsert = typeof enterpriseDemosTable.$inferInsert;
export type EnterpriseDemo = typeof enterpriseDemosTable.$inferSelect;
