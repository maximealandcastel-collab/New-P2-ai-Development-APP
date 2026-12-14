import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const p2pWaitlistTable = pgTable("p2p_waitlist", {
  id: serial("id").primaryKey(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name"),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  goal: text("goal"),
  cardLastFour: text("card_last_four"),
  cardExpiryMonth: text("card_expiry_month"),
  cardExpiryYear: text("card_expiry_year"),
  nameOnCard: text("name_on_card"),
  stripeCustomerId: text("stripe_customer_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type P2PWaitlist = typeof p2pWaitlistTable.$inferSelect;
export type InsertP2PWaitlist = typeof p2pWaitlistTable.$inferInsert;
