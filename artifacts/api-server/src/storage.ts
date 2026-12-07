import { db, waitlistTable, enterpriseDemosTable } from "@workspace/db";
import { sql, eq } from "drizzle-orm";

const CLOVER_PRODUCTS = [
  { product_id: "trial_access", product_name: "7-Day Trial Access", product_description: null, price_id: "trial_access", unit_amount: 499, currency: "usd", price_type: "one_time", price_active: true },
  { product_id: "three_months", product_name: "3-Month Access", product_description: null, price_id: "three_months", unit_amount: 1999, currency: "usd", price_type: "one_time", price_active: true },
  { product_id: "annual", product_name: "Annual Founding Member", product_description: null, price_id: "annual", unit_amount: 12000, currency: "usd", price_type: "one_time", price_active: true },
];

export class Storage {
  async getProduct(productId: string) {
    return CLOVER_PRODUCTS.find((product) => product.product_id === productId) || null;
  }

  async listProductsWithPrices() {
    return CLOVER_PRODUCTS;
  }

  async addToWaitlist(data: {
    email: string;
    name?: string;
    phone?: string;
    tier: string;
    legacyCheckoutReference?: string;
  }) {
    const [entry] = await db
      .insert(waitlistTable)
      .values({
        email: data.email,
        name: data.name,
        phone: data.phone,
        tier: data.tier,
      })
      .onConflictDoNothing()
      .returning();
    return entry;
  }

  async getWaitlistStats() {
    const result = await db.execute(sql`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN tier = 'one_month' THEN 1 ELSE 0 END) as one_month,
        SUM(CASE WHEN tier = 'early_access' THEN 1 ELSE 0 END) as early_access,
        SUM(CASE WHEN tier = 'two_year' THEN 1 ELSE 0 END) as two_year,
        SUM(CASE WHEN paid = true THEN 1 ELSE 0 END) as paid_total,
        SUM(CASE WHEN paid = true AND tier = 'one_month' THEN 1 ELSE 0 END) as paid_one_month,
        SUM(CASE WHEN paid = true AND tier = 'early_access' THEN 1 ELSE 0 END) as paid_early_access,
        SUM(CASE WHEN paid = true AND tier = 'two_year' THEN 1 ELSE 0 END) as paid_two_year,
        SUM(CASE WHEN paid = true AND tier = 'one_month' THEN 199 ELSE 0 END) as one_month_revenue_cents,
        SUM(CASE WHEN paid = true AND tier = 'early_access' THEN 499 ELSE 0 END) as early_access_revenue_cents,
        SUM(CASE WHEN paid = true AND tier = 'two_year' THEN 4499 ELSE 0 END) as two_year_revenue_cents
      FROM waitlist
    `);
    const row = result.rows[0] as any;

    const p2pResult = await db.execute(sql`
      SELECT
        COUNT(*) as p2p_charged,
        COALESCE(SUM(amount_cents), 0) as p2p_revenue_cents
      FROM p2p_charge_log
      WHERE status = 'charged'
    `);
    const p2pRow = p2pResult.rows[0] as any;
    const p2pCharged = parseInt(p2pRow.p2p_charged) || 0;
    const p2pRevenueCents = parseInt(p2pRow.p2p_revenue_cents) || 0;

    const oldOneMonthRev = parseInt(row.one_month_revenue_cents) || 0;
    const oldEarlyRev = parseInt(row.early_access_revenue_cents) || 0;
    const oldTwoYrRev = parseInt(row.two_year_revenue_cents) || 0;

    return {
      total: parseInt(row.total) || 0,
      one_month: parseInt(row.one_month) || 0,
      early_access: parseInt(row.early_access) || 0,
      two_year: parseInt(row.two_year) || 0,
      paid_total: (parseInt(row.paid_total) || 0) + p2pCharged,
      paid_one_month: (parseInt(row.paid_one_month) || 0) + p2pCharged,
      paid_early_access: parseInt(row.paid_early_access) || 0,
      paid_two_year: parseInt(row.paid_two_year) || 0,
      one_month_revenue_cents: oldOneMonthRev + p2pRevenueCents,
      early_access_revenue_cents: oldEarlyRev,
      two_year_revenue_cents: oldTwoYrRev,
      total_revenue_cents: oldOneMonthRev + oldEarlyRev + oldTwoYrRev + p2pRevenueCents,
    };
  }

  async listWaitlist(limit = 50, offset = 0) {
    const result = await db.execute(sql`
      SELECT
        id, email, name, phone, tier,
        CASE WHEN paid = true THEN 'paid' ELSE 'pending' END as payment_status,
        created_at
      FROM waitlist
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);
    return result.rows;
  }

  async listEnterpriseDemos(limit = 50, offset = 0) {
    const result = await db.execute(sql`
      SELECT id, email, amount_cents, paid, created_at, paid_at
      FROM enterprise_demos
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);
    return result.rows;
  }

  async getEnterpriseDemoStats() {
    const result = await db.execute(sql`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN paid = true THEN 1 ELSE 0 END) as paid_count,
        COALESCE(SUM(CASE WHEN paid = true THEN amount_cents ELSE 0 END), 0) as revenue_cents
      FROM enterprise_demos
    `);
    const row = result.rows[0] as any;
    return {
      total: parseInt(row.total) || 0,
      paid_count: parseInt(row.paid_count) || 0,
      revenue_cents: parseInt(row.revenue_cents) || 0,
      revenue: ((parseInt(row.revenue_cents) || 0) / 100).toFixed(2),
    };
  }
}

export const storage = new Storage();
