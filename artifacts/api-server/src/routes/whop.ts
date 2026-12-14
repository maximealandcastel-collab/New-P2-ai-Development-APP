import express, { Router } from "express";
import { getWhopClient, getWhopApiKey } from "../whopClient";
import pool from "../lib/db";

const router = Router();

const WHOP_COMPANY_ID = process.env.WHOP_COMPANY_ID || "";
const WHOP_PLAN_ID = process.env.WHOP_PLAN_ID || "";
const WHOP_PRODUCT_ID = process.env.WHOP_PRODUCT_ID || "";
const BASE_URL = process.env.REPLIT_DOMAINS
  ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}`
  : "http://localhost:8080";

async function ensureWhopTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS whop_purchases (
      id            SERIAL PRIMARY KEY,
      email         TEXT NOT NULL,
      plan_id       TEXT NOT NULL,
      product_id    TEXT NOT NULL,
      membership_id TEXT,
      payment_id    TEXT UNIQUE,
      amount_usd    NUMERIC(10,2),
      status        TEXT NOT NULL DEFAULT 'pending',
      whop_user_id  TEXT,
      created_at    TIMESTAMPTZ DEFAULT NOW(),
      updated_at    TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_whop_purchases_email ON whop_purchases(email);
  `);
}

// Create a hosted checkout link for a Whop plan
router.post("/whop/checkout", async (req, res) => {
  try {
    await ensureWhopTable();
    const { email, planId = WHOP_PLAN_ID, redirectUrl } = req.body;
    if (!email) return res.status(400).json({ error: "email is required" });
    if (!planId) return res.status(400).json({ error: "planId is required" });

    const client = await getWhopClient() as any;
    const successUrl = redirectUrl || `${BASE_URL}/p2p-website?whop=success&plan_id=${planId}`;
    const cancelUrl = `${BASE_URL}/p2p-website?whop=cancelled`;

    const checkout = await client.checkoutConfigurations.create({
      plan_id: planId,
      redirect_url: successUrl,
      cancel_url: cancelUrl,
      metadata: { source: "p2p_app", email },
    });

    res.json({
      purchaseUrl: checkout.purchase_url || checkout.url,
      checkoutConfigurationId: checkout.id,
      planId,
    });
  } catch (err: any) {
    console.error("[Whop checkout] error:", err);
    res.status(500).json({ error: err?.message || "Failed to create Whop checkout" });
  }
});

// Verify a user's paid access by email (returns their most recent active payment)
router.get("/whop/verify", async (req, res) => {
  try {
    const { email } = req.query as { email?: string };
    if (!email) return res.status(400).json({ error: "email is required" });

    // First check local database for webhook-stored payments
    await ensureWhopTable();
    const localResult = await pool.query(
      `SELECT * FROM whop_purchases WHERE email = $1 AND status = 'paid' ORDER BY created_at DESC LIMIT 1`,
      [email]
    );
    const localPurchase = localResult.rows[0];
    if (localPurchase) {
      return res.json({
        hasAccess: true,
        source: "local",
        purchase: {
          id: localPurchase.id,
          paymentId: localPurchase.payment_id,
          planId: localPurchase.plan_id,
          productId: localPurchase.product_id,
          amountUsd: localPurchase.amount_usd,
          createdAt: localPurchase.created_at,
        },
      });
    }

    const client = await getWhopClient() as any;
    const payments = await client.payments.list({
      company_id: WHOP_COMPANY_ID,
      user_email: email,
      first: 10,
    });

    const paid = (payments as any).data?.find(
      (p: any) => p.status === "succeeded" || p.status === "paid"
    );

    if (paid) {
      await ensureWhopTable();
      await pool.query(
        `INSERT INTO whop_purchases (email, plan_id, product_id, membership_id, payment_id, amount_usd, status, whop_user_id, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, 'paid', $7, NOW(), NOW())
         ON CONFLICT (payment_id) DO UPDATE SET status = 'paid', updated_at = NOW()`,
        [
          email,
          paid.plan?.id || WHOP_PLAN_ID,
          paid.product?.id || WHOP_PRODUCT_ID,
          paid.membership?.id || null,
          paid.id,
          paid.amount?.dollars || null,
          paid.user?.id || null,
        ]
      );
    }

    res.json({
      hasAccess: Boolean(paid),
      payment: paid
        ? {
            id: paid.id,
            status: paid.status,
            amount: paid.amount,
            plan: paid.plan,
            product: paid.product,
            membership: paid.membership,
            createdAt: paid.created_at,
          }
        : null,
    });
  } catch (err: any) {
    console.error("[Whop verify] error:", err);
    res.status(500).json({ error: err?.message || "Failed to verify Whop access" });
  }
});

// List Whop plans for this company (useful for the app to show options)
router.get("/whop/plans", async (_req, res) => {
  try {
    const apiKey = await getWhopApiKey();
    const searchParams = new URLSearchParams();
    searchParams.set("company_id", WHOP_COMPANY_ID);
    if (WHOP_PRODUCT_ID) searchParams.set("product_id", WHOP_PRODUCT_ID);
    const resp = await fetch(`https://api.whop.com/api/v1/plans?${searchParams.toString()}`, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
    });
    if (!resp.ok) throw new Error(`Whop API error: ${resp.status} ${resp.statusText}`);
    const data = (await resp.json()) as any;
    res.json({ plans: data.data || [] });
  } catch (err: any) {
    console.error("[Whop plans] error:", err);
    res.status(500).json({ error: err?.message || "Failed to list Whop plans" });
  }
});

// Shared webhook handler — also called directly from app.ts before express.json()
export async function handleWhopWebhook(req: express.Request, res: express.Response) {
  try {
    await ensureWhopTable();
    const payload = JSON.parse(req.body?.toString?.() || "{}");
    const eventType = payload.type || payload.event;
    const payment = payload.data?.payment || payload.data;

    console.log("[Whop webhook] received:", eventType, payment?.id);

    if (
      eventType === "payment.succeeded" ||
      eventType === "payment.created" ||
      (payment && payment.status === "succeeded")
    ) {
      const email = payment?.user?.email || payment?.metadata?.email;
      if (email && payment?.id) {
        await pool.query(
          `INSERT INTO whop_purchases (email, plan_id, product_id, membership_id, payment_id, amount_usd, status, whop_user_id, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'paid', $7, NOW(), NOW())
           ON CONFLICT (payment_id) DO UPDATE SET status = 'paid', updated_at = NOW()`,
          [
            email,
            payment.plan?.id || WHOP_PLAN_ID,
            payment.product?.id || WHOP_PRODUCT_ID,
            payment.membership?.id || null,
            payment.id,
            payment.amount?.dollars || null,
            payment.user?.id || null,
          ]
        );
        console.log("[Whop webhook] recorded payment for:", email, payment.id);
      } else {
        console.log("[Whop webhook] missing email or payment id", payment);
      }
    }

    res.status(200).json({ received: true });
  } catch (err: any) {
    console.error("[Whop webhook] error:", err?.message || err);
    res.status(200).json({ received: true }); // always 200 to avoid retries
  }
}

// Router-mounted webhook (receives parsed JSON after express.json() — mainly for testing)
router.post("/whop/webhook", async (req, res) => {
  await handleWhopWebhook(req, res);
});

export default router;
