// ─── Clippers University Onboarding Email ────────────────────────────────────

export function buildCUAcceptanceEmail(name: string, email: string): string {
  const loginUrl = "https://fit-tech-ai.replit.app/p2c-university/login";
  const firstName = name?.split(" ")[0] || "Creator";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>You're In — Clippers University</title>
</head>
<body style="margin:0;padding:0;background:#060e1c;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#060e1c;padding:40px 20px;">
  <tr><td align="center">
    <table width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;background:#0D1F3C;border-radius:20px;overflow:hidden;border:1px solid rgba(201,162,39,0.25);">

      <!-- Header -->
      <tr>
        <td style="background:linear-gradient(135deg,#0D1F3C 0%,#162840 100%);padding:40px 36px 32px;text-align:center;border-bottom:2px solid #C9A227;">
          <div style="display:inline-block;background:#C9A227;border-radius:14px;padding:10px 18px;margin-bottom:20px;">
            <span style="font-size:11px;font-weight:900;letter-spacing:3px;color:#0D1F3C;text-transform:uppercase;">Clippers University</span>
          </div>
          <h1 style="margin:0 0 8px 0;font-size:32px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">You're In, ${firstName}. 🎉</h1>
          <p style="margin:0;font-size:15px;color:rgba(255,255,255,0.65);line-height:1.5;">Your application has been <strong style="color:#C9A227;">officially accepted</strong>.<br/>Welcome to the creator network.</p>
        </td>
      </tr>

      <!-- Login Credentials -->
      <tr>
        <td style="padding:36px 36px 20px;">
          <p style="margin:0 0 6px 0;font-size:11px;font-weight:700;letter-spacing:2px;color:#C9A227;text-transform:uppercase;">Your Login Credentials</p>
          <div style="background:#060e1c;border:1px solid rgba(201,162,39,0.3);border-radius:14px;padding:24px;margin-top:10px;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="padding-bottom:14px;">
                  <div style="font-size:11px;font-weight:700;color:rgba(255,255,255,0.4);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:5px;">Username</div>
                  <div style="font-size:15px;font-weight:700;color:#fff;background:rgba(201,162,39,0.08);border:1px solid rgba(201,162,39,0.2);border-radius:8px;padding:10px 14px;font-family:monospace;">${email}</div>
                </td>
              </tr>
              <tr>
                <td>
                  <div style="font-size:11px;font-weight:700;color:rgba(255,255,255,0.4);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:5px;">Password</div>
                  <div style="font-size:14px;color:rgba(255,255,255,0.7);background:rgba(201,162,39,0.05);border:1px solid rgba(201,162,39,0.15);border-radius:8px;padding:10px 14px;line-height:1.5;">The same password you used when you created your account.<br/><span style="font-size:12px;color:#C9A227;">💡 If you forgot it, use the "Forgot Password" link on the login page.</span></div>
                </td>
              </tr>
            </table>
          </div>
        </td>
      </tr>

      <!-- CTA Button -->
      <tr>
        <td style="padding:4px 36px 32px;text-align:center;">
          <a href="${loginUrl}" style="display:inline-block;background:linear-gradient(135deg,#C9A227,#e6b82a);color:#0D1F3C;font-weight:900;font-size:16px;padding:16px 44px;border-radius:12px;text-decoration:none;letter-spacing:0.3px;">Log In & Get Started →</a>
        </td>
      </tr>

      <!-- Steps -->
      <tr>
        <td style="padding:0 36px 36px;">
          <div style="background:#060e1c;border:1px solid rgba(255,255,255,0.06);border-radius:14px;padding:24px;">
            <p style="margin:0 0 16px 0;font-size:13px;font-weight:800;color:#C9A227;letter-spacing:0.5px;text-transform:uppercase;">How to Start Getting Paid</p>
            <table cellpadding="0" cellspacing="0" width="100%">
              ${[
                ["01", "Log in", `Use your email (<strong style="color:#C9A227;">${email}</strong>) and your account password at the link above.`],
                ["02", "Set up Clover payouts", "Go to your Dashboard and follow the payout setup instructions — it only takes 2 minutes."],
                ["03", "Pick a Campaign", "Once payouts are set up, head to Campaigns and select the brand you want to create content for."],
                ["04", "Submit & Get Paid", "Post your content, submit the link, and earnings are processed through Clover."],
              ].map(([num, title, body]) => `
              <tr>
                <td style="vertical-align:top;padding-bottom:16px;">
                  <table cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="vertical-align:top;padding-right:14px;padding-top:2px;">
                        <div style="width:28px;height:28px;background:#C9A227;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:900;color:#0D1F3C;text-align:center;line-height:28px;">${num}</div>
                      </td>
                      <td>
                        <div style="font-size:13px;font-weight:800;color:#fff;margin-bottom:3px;">${title}</div>
                        <div style="font-size:12px;color:rgba(255,255,255,0.55);line-height:1.6;">${body}</div>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>`).join("")}
            </table>
          </div>
        </td>
      </tr>

      <!-- Footer -->
      <tr>
        <td style="background:#060e1c;border-top:1px solid rgba(201,162,39,0.15);padding:20px 36px;text-align:center;">
          <p style="margin:0 0 4px 0;font-size:11px;font-weight:700;letter-spacing:2px;color:#C9A227;text-transform:uppercase;">Built for Creators. Powered by the Network.</p>
          <p style="margin:4px 0 0 0;font-size:11px;color:rgba(255,255,255,0.3);">© ${new Date().getFullYear()} Clippers University · <a href="https://fit-tech-ai.replit.app/p2c-university" style="color:#C9A227;text-decoration:none;">P2CUniversity.com</a></p>
        </td>
      </tr>

    </table>
  </td></tr>
</table>
</body>
</html>`;
}

export async function sendCUOnboardingEmail(creator: { id: number; full_name: string; email: string }, pool: any): Promise<boolean> {
  // Emails temporarily disabled
  return false;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) { console.warn("RESEND_API_KEY not set — skipping CU onboarding email"); return false; }

  const html = buildCUAcceptanceEmail(creator.full_name, creator.email);
  const subject = `🎉 You've been accepted — Clippers University`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Clippers University <redacted-4365098e03f5@example.invalid>",
        to: creator.email,
        subject,
        html,
      }),
    });

    if (res.ok) {
      console.log(`CU onboarding email sent → ${creator.email}`);
      await pool.query(
        "UPDATE cu_creators SET last_onboarding_email_at = NOW(), onboarding_email_count = COALESCE(onboarding_email_count,0) + 1 WHERE id = $1",
        [creator.id]
      );
      return true;
    } else {
      const body = await res.text();
      console.error(`CU email failed for ${creator.email}: ${res.status} ${body}`);
      // Fallback — notify owner
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "Clippers University <redacted-4365098e03f5@example.invalid>",
          to: "redacted-37ebc4f75c4c@example.invalid",
          subject: `⚠️ CU Email Failed — Send manually to ${creator.email}`,
          html: `<div style="font-family:sans-serif;padding:24px;background:#0D1F3C;color:#fff;">
            <h2 style="color:#C9A227;">CU Onboarding Email Failed to Deliver</h2>
            <p>Domain may not be verified in Resend yet. Please send manually:</p>
            <p><strong>To:</strong> ${creator.email}</p>
            <p><strong>Name:</strong> ${creator.full_name}</p>
            <p><strong>Message:</strong> They've been accepted into Clippers University. Login = their email. Password = what they signed up with. Set up Clover payouts to get paid.</p>
            <p><strong>Login link:</strong> <a href="https://fit-tech-ai.replit.app/p2c-university/login" style="color:#C9A227;">https://fit-tech-ai.replit.app/p2c-university/login</a></p>
          </div>`,
        }),
      });
      return false;
    }
  } catch (err) {
    console.error("CU email send error:", err);
    return false;
  }
}

export async function runCUOnboardingBlast(pool: any): Promise<{ sent: number; failed: number; skipped: number }> {
  // Emails temporarily disabled
  return { sent: 0, failed: 0, skipped: 0 };
  let sent = 0, failed = 0, skipped = 0;
  try {
    const { rows } = await pool.query(`
      SELECT id, full_name, email FROM cu_creators
      WHERE email NOT LIKE '%test%'
        AND email NOT LIKE '%jane@%'
        AND (last_onboarding_email_at IS NULL OR last_onboarding_email_at < NOW() - INTERVAL '8 hours')
      ORDER BY created_at ASC
    `);
    console.log(`CU Onboarding Blast: ${rows.length} creators to email`);
    for (const creator of rows) {
      const ok = await sendCUOnboardingEmail(creator, pool);
      if (ok) sent++; else failed++;
      await new Promise(r => setTimeout(r, 500)); // rate limit
    }
  } catch (err) {
    console.error("CU onboarding blast error:", err);
  }
  return { sent, failed, skipped };
}

function generateUniqueCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let part1 = "";
  let part2 = "";
  for (let i = 0; i < 4; i++) part1 += chars[Math.floor(Math.random() * chars.length)];
  for (let i = 0; i < 4; i++) part2 += chars[Math.floor(Math.random() * chars.length)];
  return `P2P-${part1}-${part2}`;
}

function buildEmailHtml(tier: string, code: string): string {
  const tierLabel =
    tier === "two_year" ? "2 Years Access" :
    tier === "three_months" ? "3 Months Personal AI Trainer" :
    "2 Months Early Access";
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Order Confirmed — P2P FitTech AI</title>
</head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#111111;border:1px solid #222;border-radius:16px;overflow:hidden;max-width:560px;width:100%;">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#FF6B00,#FF4500);padding:32px;text-align:center;">
              <p style="margin:0 0 4px 0;font-size:11px;font-weight:700;letter-spacing:3px;color:rgba(255,255,255,0.7);text-transform:uppercase;">P2P FitTech AI</p>
              <h1 style="margin:0;font-size:26px;font-weight:900;color:#fff;letter-spacing:-0.5px;">Order Confirmed</h1>
              <p style="margin:8px 0 0 0;font-size:14px;color:rgba(255,255,255,0.8);">${tierLabel} — your spot is locked in.</p>
            </td>
          </tr>

          <!-- Code block -->
          <tr>
            <td style="padding:36px 32px 24px;">
              <p style="margin:0 0 16px 0;font-size:13px;color:#888;text-align:center;letter-spacing:1px;text-transform:uppercase;">Your app redemption code</p>
              <div style="background:#0a0a0a;border:2px solid #FF6B00;border-radius:12px;padding:24px;text-align:center;">
                <span style="font-size:36px;font-weight:900;color:#ffffff;letter-spacing:6px;">${code}</span>
              </div>
              <p style="margin:16px 0 0 0;font-size:12px;color:#666;text-align:center;">Save this — you will need it when the app launches.</p>
            </td>
          </tr>

          <!-- Instructions -->
          <tr>
            <td style="padding:0 32px 32px;">
              <div style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:12px;padding:20px;">
                <p style="margin:0 0 12px 0;font-size:13px;font-weight:700;color:#fff;">How to redeem</p>
                <p style="margin:0 0 8px 0;font-size:13px;color:#aaa;line-height:1.6;">
                  1. Download P2P FitTech AI from the App Store or Google Play when it launches.<br/>
                  2. On the sign-up screen, enter code <strong style="color:#FF6B00;">${code}</strong>.<br/>
                  3. Your ${tierLabel} unlocks instantly — no extra charge.
                </p>
              </div>
            </td>
          </tr>

          <!-- SMS CTA -->
          <tr>
            <td style="padding:0 32px 28px;">
              <div style="background:linear-gradient(135deg,#1a0f00,#2a1500);border:1px solid #FF6B00;border-radius:12px;padding:20px;text-align:center;">
                <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#FF6B00;text-transform:uppercase;letter-spacing:1px;">Get SMS Launch Alerts</p>
                <p style="margin:0 0 14px 0;font-size:13px;color:#ccc;line-height:1.6;">We will text you the moment the app goes live. Reply to this email with your phone number and we will add you to the list.</p>
                <a href="mailto:redacted-49f3b3747c5e@example.invalid?subject=SMS Alerts&body=Hi, please add my number: " style="display:inline-block;background:#FF6B00;color:#fff;font-weight:800;font-size:13px;padding:12px 28px;border-radius:8px;text-decoration:none;letter-spacing:0.5px;">Send My Number</a>
              </div>
            </td>
          </tr>

          <!-- Tagline -->
          <tr>
            <td style="padding:0 32px 24px;text-align:center;">
              <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:2px;color:#FF6B00;text-transform:uppercase;">Stop Managing. Start Coaching.</p>
            </td>
          </tr>

          <!-- Footer — physical address required by CAN-SPAM -->
          <tr>
            <td style="background:#0d0d0d;border-top:1px solid #1e1e1e;padding:20px 32px;text-align:center;">
              <p style="margin:0 0 6px 0;font-size:11px;color:#555;">© ${year} P2P FitTech AI · <a href="https://p2pfitechai.com" style="color:#FF6B00;text-decoration:none;">p2pfitechai.com</a></p>
              <p style="margin:0 0 6px 0;font-size:10px;color:#444;">P2P FitTech AI · Los Angeles, CA 90001 · United States</p>
              <p style="margin:0;font-size:10px;color:#444;">You received this because you purchased a plan at p2pfitechai.com. Questions? Email <a href="mailto:redacted-49f3b3747c5e@example.invalid" style="color:#666;text-decoration:none;">redacted-49f3b3747c5e@example.invalid</a></p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildReEngagementHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your Spot is Still Available</title>
</head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#111111;border:1px solid #222;border-radius:16px;overflow:hidden;max-width:560px;width:100%;">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#FF6B00,#FF4500);padding:32px;text-align:center;">
              <p style="margin:0 0 4px 0;font-size:11px;font-weight:700;letter-spacing:3px;color:rgba(255,255,255,0.7);text-transform:uppercase;">P2P FitTech AI</p>
              <h1 style="margin:0;font-size:26px;font-weight:900;color:#fff;letter-spacing:-0.5px;">Your Spot is Still Open</h1>
              <p style="margin:8px 0 0 0;font-size:14px;color:rgba(255,255,255,0.8);">But it won't be for long.</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:36px 32px 24px;">
              <p style="margin:0 0 16px 0;font-size:15px;color:#ccc;line-height:1.7;">
                You showed interest in P2P FitTech AI — the AI-powered coaching platform that puts 30+ elite trainer personas in your pocket.
              </p>
              <p style="margin:0 0 24px 0;font-size:15px;color:#ccc;line-height:1.7;">
                We're officially <strong style="color:#fff;">LIVE</strong>. Early access spots are filling up. Lock yours in right now for as little as <strong style="color:#FF6B00;">$1.99</strong>.
              </p>
              <div style="text-align:center;">
                <a href="https://p2pfitechai.com/p2p-website" style="display:inline-block;background:#FF6B00;color:#fff;font-weight:900;font-size:15px;letter-spacing:0.5px;padding:16px 40px;border-radius:12px;text-decoration:none;">Reserve My Spot Now →</a>
              </div>
            </td>
          </tr>

          <!-- Perks -->
          <tr>
            <td style="padding:0 32px 32px;">
              <div style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:12px;padding:20px;">
                <p style="margin:0 0 12px 0;font-size:13px;font-weight:700;color:#fff;">What you get with early access:</p>
                <p style="margin:0;font-size:13px;color:#aaa;line-height:2;">
                  ✅ Full AI coaching platform<br/>
                  ✅ 30+ AI trainer personas<br/>
                  ✅ Personalized workout plans<br/>
                  ✅ Personal trainer fees waived<br/>
                  ✅ Promo code <strong style="color:#FF6B00;">MAXP210</strong> delivered instantly
                </p>
              </div>
            </td>
          </tr>

          <!-- Tagline -->
          <tr>
            <td style="padding:0 32px 32px;text-align:center;">
              <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:2px;color:#FF6B00;text-transform:uppercase;">Stop Managing. Start Coaching.</p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#0d0d0d;border-top:1px solid #1e1e1e;padding:20px 32px;text-align:center;">
              <p style="margin:0;font-size:11px;color:#555;">© ${new Date().getFullYear()} P2P FitTech AI · <a href="https://p2pfitechai.com" style="color:#FF6B00;text-decoration:none;">p2pfitechai.com</a></p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendReEngagementBlast(emails: string[]): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) { console.warn("RESEND_API_KEY not set"); return; }

  for (const email of emails) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "P2P FitTech AI <redacted-c42f0f180f17@example.invalid>",
          to: email,
          subject: "⚡ Your spot is still open — P2P FitTech AI is LIVE",
          html: buildReEngagementHtml(),
        }),
      });
      if (res.ok) console.log(`Re-engagement email sent → ${email}`);
      else console.error(`Failed to send to ${email}:`, await res.text());
    } catch (err) {
      console.error(`Error sending to ${email}:`, err);
    }
  }
}

export async function sendFounderPurchaseNotification(opts: {
  customerEmail: string;
  customerName?: string;
  amountCents: number;
  source: string;
  transactionId?: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;

  const OWNER_EMAIL = "redacted-37ebc4f75c4c@example.invalid";
  const amount = `$${(opts.amountCents / 100).toFixed(2)}`;
  const now = new Date().toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" });

  const html = `<div style="font-family:sans-serif;padding:32px;background:#0a0a0a;color:#fff;max-width:500px;">
    <h2 style="color:#FF6B00;margin:0 0 8px;">💰 New Purchase — ${amount}</h2>
    <p style="color:#aaa;margin:0 0 24px;font-size:14px;">${now} ET</p>
    <table style="width:100%;border-collapse:collapse;">
      <tr><td style="color:#888;padding:8px 0;font-size:13px;border-bottom:1px solid #222;">Customer</td><td style="color:#fff;font-weight:700;padding:8px 0;border-bottom:1px solid #222;">${opts.customerName || "—"} &lt;${opts.customerEmail}&gt;</td></tr>
      <tr><td style="color:#888;padding:8px 0;font-size:13px;border-bottom:1px solid #222;">Amount</td><td style="color:#22c55e;font-weight:900;font-size:20px;padding:8px 0;border-bottom:1px solid #222;">${amount}</td></tr>
      <tr><td style="color:#888;padding:8px 0;font-size:13px;border-bottom:1px solid #222;">Source</td><td style="color:#fff;padding:8px 0;border-bottom:1px solid #222;">${opts.source}</td></tr>
      ${opts.transactionId ? `<tr><td style="color:#888;padding:8px 0;font-size:13px;">Clover Ref</td><td style="color:#888;font-size:11px;font-family:monospace;padding:8px 0;">${opts.transactionId}</td></tr>` : ""}
    </table>
    <div style="margin-top:24px;padding:16px;background:#111;border-radius:8px;border-left:4px solid #FF6B00;">
      <p style="margin:0;color:#FF6B00;font-weight:700;font-size:13px;">💳 Payment confirmed — revenue is yours.</p>
    </div>
  </div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "P2P FitTech AI <redacted-c42f0f180f17@example.invalid>",
        to: OWNER_EMAIL,
        subject: `💰 New ${amount} purchase — ${opts.customerEmail}`,
        html,
      }),
    });
    if (res.ok) {
      console.log(`✅ Founder notified of purchase from ${opts.customerEmail}`);
    } else {
      console.warn("Founder notification email failed:", res.status);
    }
  } catch (err) {
    console.error("Founder notification error:", err);
  }
}

export { generateUniqueCode };

export async function sendRedemptionEmail(
  email: string,
  tier: string,
  code?: string,
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn("RESEND_API_KEY not set — skipping redemption email");
    return;
  }

  const tierLabel =
    tier === "two_year" ? "2 Years Access" :
    tier === "three_months" ? "3 Months Personal AI Trainer" :
    "2 Months Early Access";

  const OWNER_EMAIL = "redacted-37ebc4f75c4c@example.invalid";

  async function trySend(to: string, subject: string, html: string, text: string): Promise<boolean> {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "P2P FitTech AI <redacted-49f3b3747c5e@example.invalid>",
        reply_to: "redacted-49f3b3747c5e@example.invalid",
        to,
        subject,
        html,
        text,
        headers: {
          "List-Unsubscribe": "<mailto:redacted-49f3b3747c5e@example.invalid?subject=Unsubscribe>",
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      console.error(`Resend failed to ${to}:`, res.status, body);
      return false;
    }
    console.log(`Email sent → ${to}`);
    return true;
  }

  const redemptionCode = code || generateUniqueCode();

  try {
    const subject = `Your P2P FitTech AI order is confirmed`;
    const html = buildEmailHtml(tier, redemptionCode);
    const text = [
      `P2P FitTech AI — Order Confirmed`,
      ``,
      `Hi there,`,
      ``,
      `Your purchase of ${tierLabel} is confirmed. Here is your redemption code:`,
      ``,
      `  ${redemptionCode}`,
      ``,
      `How to use it:`,
      `1. Download P2P FitTech AI from the App Store or Google Play when it launches.`,
      `2. On the sign-up screen, enter the code above.`,
      `3. Your ${tierLabel} unlocks instantly — no extra charge.`,
      ``,
      `Want SMS launch alerts? Reply to this email with your phone number.`,
      ``,
      `Questions? Email redacted-49f3b3747c5e@example.invalid`,
      ``,
      `— The P2P FitTech AI Team`,
      `P2P FitTech AI · Los Angeles, CA 90001`,
      `https://p2pfitechai.com`,
    ].join("\n");

    const sent = await trySend(email, subject, html, text);

    if (!sent && email !== OWNER_EMAIL) {
      const ownerText = `New purchase from ${email} — Plan: ${tierLabel} — Code: ${redemptionCode}`;
      await trySend(OWNER_EMAIL, `New purchase from ${email} — send code manually`, `<p>${ownerText}</p>`, ownerText);
    }
  } catch (err) {
    console.error("Email send error:", err);
  }
}

// ─── Standard Creator Campaign Blast Template ────────────────────────────────
// THIS is the approved format for all creator outreach emails going forward.
// Use buildCreatorBlastEmail() for any blast — campaign invites, payment alerts, reminders.

export interface CreatorBlastStep {
  num: string;
  title: string;
  body: string;
}

export interface CreatorBlastOptions {
  firstName: string;
  headline: string;
  subheadline: string;
  intro: string;
  loginUrl: string;
  ctaLabel: string;
  steps: CreatorBlastStep[];
  alertBanner?: string;
}

export function buildCreatorBlastEmail(opts: CreatorBlastOptions): string {
  const { firstName, headline, subheadline, intro, loginUrl, ctaLabel, steps, alertBanner } = opts;
  const year = new Date().getFullYear();

  const stepsHtml = steps.map(({ num, title, body }) => `
    <tr><td style="vertical-align:top;padding-bottom:14px;">
      <table cellpadding="0" cellspacing="0"><tr>
        <td style="vertical-align:top;width:40px;padding-top:2px;">
          <div style="width:28px;height:28px;background:#FF6B00;border-radius:7px;font-size:10px;font-weight:900;color:#fff;text-align:center;line-height:28px;">${num}</div>
        </td>
        <td>
          <div style="font-size:13px;font-weight:800;color:#fff;margin-bottom:3px;">${title}</div>
          <div style="font-size:12px;color:#999;line-height:1.6;">${body}</div>
        </td>
      </tr></table>
    </td></tr>`).join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${headline}</title>
</head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;padding:40px 20px;">
  <tr><td align="center">
    <table width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;background:#111;border-radius:20px;overflow:hidden;border:1px solid #333;">

      ${alertBanner ? `
      <!-- Alert Banner -->
      <tr>
        <td style="background:#1a1a00;border-bottom:2px solid #FF6B00;padding:14px 28px;text-align:center;">
          <p style="margin:0;font-size:13px;font-weight:700;color:#FF6B00;letter-spacing:0.5px;">⚠️ ${alertBanner}</p>
        </td>
      </tr>` : ""}

      <!-- Header -->
      <tr>
        <td style="background:linear-gradient(135deg,#FF6B00,#FF4500);padding:36px 36px 28px;text-align:center;">
          <p style="margin:0 0 6px 0;font-size:11px;font-weight:700;letter-spacing:3px;color:rgba(255,255,255,0.75);text-transform:uppercase;">P2P FitTech AI × Clippers University</p>
          <h1 style="margin:0 0 10px 0;font-size:30px;font-weight:900;color:#fff;letter-spacing:-0.5px;">${headline}</h1>
          <p style="margin:0;font-size:15px;color:rgba(255,255,255,0.9);line-height:1.6;">${subheadline}</p>
        </td>
      </tr>

      <!-- Intro -->
      <tr>
        <td style="padding:28px 36px 16px;">
          <p style="margin:0;font-size:15px;color:#ccc;line-height:1.75;">${intro}</p>
        </td>
      </tr>

      <!-- Copy-paste URL box -->
      <tr>
        <td style="padding:0 36px 24px;">
          <div style="background:#1a1a1a;border:2px dashed #FF6B00;border-radius:12px;padding:16px 20px;text-align:center;">
            <p style="margin:0 0 6px 0;font-size:11px;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:1px;">If the button doesn't work, copy &amp; paste this URL:</p>
            <p style="margin:0;font-size:13px;font-weight:700;color:#FF6B00;word-break:break-all;font-family:monospace;">${loginUrl}</p>
          </div>
        </td>
      </tr>

      <!-- Steps -->
      <tr>
        <td style="padding:0 36px 28px;">
          <div style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:16px;padding:24px;">
            <p style="margin:0 0 18px 0;font-size:12px;font-weight:800;color:#FF6B00;letter-spacing:2px;text-transform:uppercase;">Step by Step</p>
            <table cellpadding="0" cellspacing="0" width="100%">${stepsHtml}</table>
          </div>
        </td>
      </tr>

      <!-- CTA -->
      <tr>
        <td style="padding:0 36px 36px;text-align:center;">
          <a href="${loginUrl}" style="display:inline-block;background:linear-gradient(135deg,#FF6B00,#FF4500);color:#fff;font-weight:900;font-size:17px;padding:20px 52px;border-radius:14px;text-decoration:none;letter-spacing:0.3px;">${ctaLabel}</a>
          <p style="margin:12px 0 0 0;font-size:12px;color:#555;">Questions? Just reply to this email.</p>
        </td>
      </tr>

      <!-- Footer -->
      <tr>
        <td style="background:#0d0d0d;border-top:1px solid #1e1e1e;padding:20px 36px;text-align:center;">
          <p style="margin:0 0 4px 0;font-size:11px;font-weight:700;letter-spacing:2px;color:#FF6B00;text-transform:uppercase;">Stop Scrolling. Start Earning.</p>
          <p style="margin:6px 0 0 0;font-size:11px;color:#444;">© ${year} P2P FitTech AI · Clippers University</p>
        </td>
      </tr>

    </table>
  </td></tr>
</table>
</body>
</html>`;
}

export async function sendCreatorBlast(
  creators: Array<{ name: string; email: string }>,
  opts: Omit<CreatorBlastOptions, "firstName">,
  subject: (firstName: string) => string
): Promise<{ sent: number; failed: number }> {
  // Emails temporarily disabled
  return { sent: 0, failed: 0 };
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) { console.warn("RESEND_API_KEY not set"); return { sent: 0, failed: creators.length }; }

  let sent = 0, failed = 0;

  for (const creator of creators) {
    const firstName = creator.name.split(" ")[0] || "Creator";
    const html = buildCreatorBlastEmail({ ...opts, firstName });

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "P2P FitTech AI <redacted-c42f0f180f17@example.invalid>",
          to: creator.email,
          subject: subject(firstName),
          html,
        }),
      });

      if (res.ok) {
        console.log(`✅ Blast sent → ${creator.email}`);
        sent++;
      } else {
        console.error(`❌ Blast failed → ${creator.email}:`, res.status, await res.text());
        failed++;
      }
    } catch (err) {
      console.error(`💥 Blast error → ${creator.email}:`, err);
      failed++;
    }

    await new Promise(r => setTimeout(r, 500));
  }

  console.log(`📊 Blast complete: ${sent} sent, ${failed} failed`);
  return { sent, failed };
}

// ─── CU Custom Blast Email (admin-authored, AI-assisted) ─────────────────────

export function buildCUCustomEmail(subject: string, bodyText: string, recipientName: string, imageUrl?: string): string {
  const firstName = recipientName?.split(" ")[0] || "Creator";
  const loginUrl = "https://fit-tech-ai.replit.app/p2c-university/login";

  const paragraphs = bodyText
    .split(/\n+/)
    .filter(l => l.trim())
    .map(l => `<p style="margin:0 0 16px 0;font-size:15px;color:rgba(255,255,255,0.85);line-height:1.75;">${l.trim()}</p>`)
    .join("");

  const imageBlock = imageUrl ? `
      <!-- AI Image -->
      <tr>
        <td style="padding:0 0 0 0;">
          <img src="${imageUrl}" alt="" width="580" style="width:100%;max-width:580px;display:block;border:0;" />
          <div style="height:2px;background:linear-gradient(90deg,#C9A227,#e6b82a,#C9A227);"></div>
        </td>
      </tr>` : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:#060e1c;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#060e1c;padding:40px 20px;">
  <tr><td align="center">
    <table width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;background:#0D1F3C;border-radius:20px;overflow:hidden;border:1px solid rgba(201,162,39,0.25);">

      <!-- Header -->
      <tr>
        <td style="background:linear-gradient(135deg,#0D1F3C 0%,#162840 100%);padding:36px 36px 28px;text-align:center;border-bottom:2px solid #C9A227;">
          <div style="display:inline-block;background:#C9A227;border-radius:12px;padding:8px 16px;margin-bottom:18px;">
            <span style="font-size:10px;font-weight:900;letter-spacing:3px;color:#0D1F3C;text-transform:uppercase;">Clippers University</span>
          </div>
          <h1 style="margin:0 0 6px 0;font-size:26px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">${subject}</h1>
          <p style="margin:0;font-size:13px;color:rgba(255,255,255,0.45);">For: <strong style="color:#C9A227;">${firstName}</strong></p>
        </td>
      </tr>
${imageBlock}
      <!-- Body -->
      <tr>
        <td style="padding:36px 36px 28px;">
          ${paragraphs}
        </td>
      </tr>

      <!-- CTA -->
      <tr>
        <td style="padding:0 36px 36px;text-align:center;">
          <a href="${loginUrl}" style="display:inline-block;background:linear-gradient(135deg,#C9A227,#e6b82a);color:#0D1F3C;font-weight:900;font-size:15px;padding:14px 40px;border-radius:12px;text-decoration:none;letter-spacing:0.3px;">
            Open My Dashboard →
          </a>
        </td>
      </tr>

      <!-- Footer -->
      <tr>
        <td style="padding:20px 36px 28px;text-align:center;border-top:1px solid rgba(255,255,255,0.06);">
          <p style="margin:0 0 6px 0;font-size:12px;color:rgba(255,255,255,0.35);">
            Clippers University · <a href="https://fit-tech-ai.replit.app/p2c-university" style="color:#C9A227;text-decoration:none;">P2CUniversity.com</a>
          </p>
          <p style="margin:0;font-size:11px;color:rgba(255,255,255,0.2);">
            You're receiving this because you're a verified member of the network.<br/>
            <a href="#" style="color:rgba(201,162,39,0.5);text-decoration:none;">Unsubscribe</a>
          </p>
        </td>
      </tr>

    </table>
  </td></tr>
</table>
</body>
</html>`;
}

// ─── TrainWithMax Welcome Email ───────────────────────────────────────────────

function buildTWMEmailHtml(opts: {
  firstName: string;
  tier: string;
  bodyType: string;
}): string {
  const { firstName, tier, bodyType } = opts;

  const ORANGE = "#FF6A00";

  // Visit schedule
  const scheduleMap: Record<string, { visits: number; cadence: string }> = {
    twm_consult:  { visits: 1,  cadence: "1 × 30-min call with Coach Max" },
    twm_3month:   { visits: 6,  cadence: "6 sessions — bi-weekly over 3 months" },
    twm_6month:   { visits: 24, cadence: "24 sessions — weekly over 6 months" },
  };
  const schedule = scheduleMap[tier] ?? { visits: 1, cadence: "Your session with Coach Max" };

  // Meal prep rows based on tier + body type
  const mealPrepRows: Array<{ icon: string; label: string; desc: string }> = [];

  if (tier === "twm_3month") {
    if (bodyType === "obese") {
      mealPrepRows.push(
        { icon: "🥗", label: "GP2 Gut-Healing Meal Plan", desc: "Tier-based gut reset & fat loss meals (220–350+ lbs)" },
        { icon: "🔥", label: "Fat Loss + Muscle Retention Prep", desc: "High-protein, controlled-carb 3-meal precision plan" },
      );
    } else {
      mealPrepRows.push(
        { icon: "💪", label: "M2X Muscle Building Protocol", desc: "Tier-based lean gains plan (140–250+ lbs)" },
        { icon: "⚡", label: "Metabolic Reset Plan", desc: "6-meal rebuild system to restore your metabolism" },
      );
    }
    mealPrepRows.push(
      { icon: "💧", label: "Liquid 2.0 eBook", desc: "Daily drink & smoothie system — fat burning, hydration, recovery" },
    );
  } else if (tier === "twm_6month") {
    mealPrepRows.push(
      { icon: "🥗", label: "GP2 Gut-Healing Meal Plan", desc: "Tier-based gut reset & fat loss meals" },
      { icon: "🔥", label: "Fat Loss + Muscle Retention Prep", desc: "High-protein precision cutting plan" },
      { icon: "💪", label: "M2X Muscle Building Protocol", desc: "Tier-based lean gains plan" },
      { icon: "⚡", label: "Metabolic Reset Plan", desc: "6-meal rebuild system for metabolism repair" },
      { icon: "💧", label: "Liquid 2.0 eBook", desc: "Daily drink & smoothie system" },
    );
  }

  const materialsSection = mealPrepRows.length > 0 ? `
    <tr>
      <td style="padding:0 32px 28px;">
        <div style="background:#1a1a1a;border-radius:12px;border:1px solid #2a2a2a;overflow:hidden;">
          <div style="background:${ORANGE};padding:12px 20px;">
            <p style="margin:0;font-family:Arial Black,sans-serif;font-size:13px;font-weight:900;color:#fff;letter-spacing:2px;text-transform:uppercase;">
              📦 Your Materials — What You're Getting
            </p>
          </div>
          ${mealPrepRows.map(r => `
          <div style="padding:14px 20px;border-bottom:1px solid #2a2a2a;display:flex;align-items:flex-start;gap:12px;">
            <span style="font-size:20px;line-height:1;flex-shrink:0;">${r.icon}</span>
            <div>
              <p style="margin:0 0 3px;font-size:14px;font-weight:700;color:#fff;">${r.label}</p>
              <p style="margin:0;font-size:12px;color:#888;">${r.desc}</p>
            </div>
          </div>`).join("")}
          <div style="padding:12px 20px;">
            <p style="margin:0;font-size:11px;color:#555;font-style:italic;">
              ✦ Your materials will be delivered via email within 24 hours of your intake call.
            </p>
          </div>
        </div>
      </td>
    </tr>` : "";

  const scheduleSection = `
    <tr>
      <td style="padding:0 32px 28px;">
        <div style="background:#111;border-radius:12px;border:1px solid #222;padding:20px;">
          <p style="margin:0 0 10px;font-family:Arial Black,sans-serif;font-size:12px;font-weight:900;color:${ORANGE};letter-spacing:2px;text-transform:uppercase;">
            📅 Your Training Schedule
          </p>
          <p style="margin:0 0 6px;font-size:22px;font-weight:900;color:#fff;">${schedule.visits} Session${schedule.visits > 1 ? "s" : ""}</p>
          <p style="margin:0;font-size:13px;color:#888;">${schedule.cadence}</p>
        </div>
      </td>
    </tr>`;

  const ctaLabel = tier === "twm_consult" ? "Book Your Consulting Call" : "Book Your Intake Appointment";
  const bookingUrl = "https://trainwithmax.com/#booking";

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>It's Time To Get After It</title></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;padding:24px 0;">
  <tr><td align="center">
  <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#111;border-radius:16px;overflow:hidden;border:1px solid #222;">

    <!-- Top bar -->
    <tr>
      <td style="background:#0a0a0a;padding:12px;text-align:center;border-bottom:1px solid #222;">
        <p style="margin:0;font-size:10px;font-weight:700;letter-spacing:4px;color:#555;text-transform:uppercase;">TRAIN · WITH · MAD · MAX</p>
      </td>
    </tr>

    <!-- Hero -->
    <tr>
      <td style="background:linear-gradient(180deg,#1a0900 0%,#0a0a0a 100%);padding:36px 32px 28px;text-align:center;">
        <div style="display:inline-block;background:#0a0a0a;border:2px solid ${ORANGE};border-radius:50%;width:72px;height:72px;line-height:72px;font-size:32px;margin-bottom:16px;">💀</div>
        <p style="margin:0 0 4px;font-family:Arial Black,sans-serif;font-size:11px;font-weight:900;letter-spacing:5px;color:#555;text-transform:uppercase;">TWMM</p>
        <h1 style="margin:0 0 6px;font-family:Arial Black,sans-serif;font-size:36px;font-weight:900;color:#fff;line-height:1.1;text-transform:uppercase;">IT'S TIME TO</h1>
        <h1 style="margin:0 0 20px;font-family:Arial Black,sans-serif;font-size:36px;font-weight:900;color:${ORANGE};line-height:1.1;text-transform:uppercase;">GET AFTER IT.</h1>
        <p style="margin:0;font-size:14px;color:#888;font-style:italic;">Discipline today. Freedom tomorrow.</p>
      </td>
    </tr>

    <!-- Greeting -->
    <tr>
      <td style="padding:28px 32px 20px;text-align:center;">
        <p style="margin:0 0 10px;font-family:Arial Black,sans-serif;font-size:24px;font-weight:900;color:#fff;">
          HEY <span style="color:${ORANGE};">${firstName.toUpperCase()}</span>,
        </p>
        <p style="margin:0;font-size:15px;color:#aaa;line-height:1.6;max-width:460px;margin:0 auto;">
          You took the first step. Now it's time to lock in and let Coach Max build the <strong style="color:#fff;">strongest version of you.</strong>
        </p>
      </td>
    </tr>

    <!-- Divider -->
    <tr><td style="padding:16px 32px;"><div style="height:1px;background:linear-gradient(90deg,transparent,${ORANGE},transparent);"></div></td></tr>

    <!-- Schedule -->
    ${scheduleSection}

    <!-- Materials (if any) -->
    ${materialsSection}

    <!-- Focus / Discipline / Results -->
    <tr>
      <td style="padding:0 32px 28px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            ${[
              { icon: "🎯", label: "FOCUS", desc: "Set the target.<br/>Stay locked in." },
              { icon: "💀", label: "DISCIPLINE", desc: "Do the work.<br/>No excuses." },
              { icon: "⛓", label: "RESULTS", desc: "Get stronger.<br/>Live better." },
            ].map(col => `
            <td width="33%" style="text-align:center;padding:16px 8px;background:#0f0f0f;border:1px solid #1e1e1e;border-radius:8px;margin:0 4px;">
              <div style="font-size:28px;margin-bottom:8px;">${col.icon}</div>
              <p style="margin:0 0 6px;font-family:Arial Black,sans-serif;font-size:11px;font-weight:900;color:${ORANGE};letter-spacing:3px;text-transform:uppercase;">${col.label}</p>
              <p style="margin:0;font-size:11px;color:#666;line-height:1.5;">${col.desc}</p>
            </td>`).join('<td width="8px"></td>')}
          </tr>
        </table>
      </td>
    </tr>

    <!-- CTA -->
    <tr>
      <td style="padding:0 32px 32px;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background:#1a1a1a;border-radius:12px;border:1px solid #2a2a2a;overflow:hidden;">
          <tr>
            <td style="padding:20px 24px;">
              <p style="margin:0 0 4px;font-family:Arial Black,sans-serif;font-size:18px;font-weight:900;color:#fff;text-transform:uppercase;">⚡ READY TO TRANSFORM?</p>
              <p style="margin:0;font-family:Arial Black,sans-serif;font-size:14px;font-weight:900;color:${ORANGE};text-transform:uppercase;">LET'S GET TO WORK.</p>
            </td>
            <td style="padding:20px 24px;text-align:right;">
              <a href="${bookingUrl}" style="display:inline-block;background:${ORANGE};color:#fff;text-decoration:none;font-family:Arial Black,sans-serif;font-size:12px;font-weight:900;letter-spacing:2px;text-transform:uppercase;padding:14px 24px;border-radius:8px;">${ctaLabel}</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Sign off -->
    <tr>
      <td style="padding:0 32px 32px;text-align:center;">
        <p style="margin:0 0 8px;font-size:14px;color:#666;">Remember, nobody is coming to save you.</p>
        <p style="margin:0 0 8px;font-family:Arial Black,sans-serif;font-size:16px;font-weight:900;color:${ORANGE};letter-spacing:3px;text-transform:uppercase;">TRAIN. WITH. MAD. MAX.</p>
        <p style="margin:0;font-size:13px;color:#555;">See you on the other side.</p>
      </td>
    </tr>

    <!-- Footer -->
    <tr>
      <td style="background:#0a0a0a;padding:20px 32px;text-align:center;border-top:1px solid #1e1e1e;">
        <p style="margin:0 0 8px;font-family:Arial Black,sans-serif;font-size:11px;font-weight:900;color:${ORANGE};letter-spacing:3px;text-transform:uppercase;">TWMM</p>
        <p style="margin:0 0 8px;font-size:11px;color:#444;">
          <a href="https://instagram.com" style="color:${ORANGE};text-decoration:none;margin:0 8px;">Instagram</a>
          <a href="https://youtube.com" style="color:${ORANGE};text-decoration:none;margin:0 8px;">YouTube</a>
          <a href="https://facebook.com" style="color:${ORANGE};text-decoration:none;margin:0 8px;">Facebook</a>
        </p>
        <p style="margin:0 0 4px;font-size:11px;color:#333;">© 2025 Train With Mad Max. All rights reserved.</p>
        <p style="margin:0;font-size:10px;color:#2a2a2a;">You received this email because you're ready to transform.</p>
      </td>
    </tr>

  </table>
  </td></tr>
</table>
</body>
</html>`;
}

// ─── Trial Promo Code Email ───────────────────────────────────────────────────

export async function sendTrialPromoEmail(opts: {
  email: string;
  name: string;
  code: string;
  durationLabel?: string; // e.g. "7-day", "3-month", "1-year"
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) { console.warn("RESEND_API_KEY not set — skipping trial promo email"); return; }

  const firstName = opts.name?.split(" ")[0] || "there";
  const durationLabel = opts.durationLabel ?? "7-day";
  const headline = `Your ${durationLabel} access code`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>${headline} — P2P FitTech AI</title>
</head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#111111;border:1px solid #222;border-radius:16px;overflow:hidden;max-width:560px;width:100%;">
        <tr>
          <td style="background:linear-gradient(135deg,#FF6B00,#FF4500);padding:32px;text-align:center;">
            <p style="margin:0 0 4px 0;font-size:11px;font-weight:700;letter-spacing:3px;color:rgba(255,255,255,0.7);text-transform:uppercase;">P2P FitTech AI</p>
            <h1 style="margin:0;font-size:26px;font-weight:900;color:#fff;letter-spacing:-0.5px;text-transform:capitalize;">${headline}</h1>
            <p style="margin:8px 0 0 0;font-size:14px;color:rgba(255,255,255,0.8);">Payment confirmed — here's how to unlock the app.</p>
          </td>
        </tr>
        <tr>
          <td style="padding:36px 32px 24px;">
            <p style="margin:0 0 16px 0;font-size:13px;color:#888;text-align:center;letter-spacing:1px;text-transform:uppercase;">Your app promo code</p>
            <div style="background:#0a0a0a;border:2px solid #FF6B00;border-radius:12px;padding:24px;text-align:center;">
              <span style="font-size:30px;font-weight:900;color:#ffffff;letter-spacing:5px;">${opts.code}</span>
            </div>
          </td>
        </tr>
        <tr>
          <td style="padding:0 32px 32px;">
            <div style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:12px;padding:20px;">
              <p style="margin:0 0 12px 0;font-size:13px;font-weight:700;color:#fff;">How to unlock the app</p>
              <p style="margin:0;font-size:13px;color:#aaa;line-height:1.9;">
                1. Download <strong style="color:#fff;">P2P FitTech AI</strong> from the App Store.<br/>
                2. Sign in with <strong style="color:#FF6B00;">${opts.email}</strong>.<br/>
                3. On the paywall, tap <strong style="color:#fff;">"Have a promo code?"</strong><br/>
                4. Enter <strong style="color:#FF6B00;">${opts.code}</strong> — your ${durationLabel} access unlocks instantly.
              </p>
            </div>
          </td>
        </tr>
        <tr>
          <td style="padding:0 32px 28px;text-align:center;">
            <p style="margin:0;font-size:11px;color:#555;">Questions? <a href="mailto:redacted-49f3b3747c5e@example.invalid" style="color:#FF6B00;">redacted-49f3b3747c5e@example.invalid</a></p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "P2P FitTech AI <redacted-c42f0f180f17@example.invalid>",
        to: opts.email,
        subject: `${firstName}, here's your 7-day app access code 🔥`,
        html,
      }),
    });
    if (res.ok) {
      console.log(`✅ Trial promo email sent → ${opts.email} (${opts.code}, ${durationLabel})`);
    } else {
      const body = await res.text();
      console.error(`Trial promo email failed for ${opts.email}: ${res.status} ${body}`);
    }
  } catch (err) {
    console.error("Trial promo email send error:", err);
  }
}

export async function sendTWMWelcomeEmail(opts: {
  email: string;
  firstName: string;
  tier: string;
  bodyType: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) { console.warn("RESEND_API_KEY not set — skipping TWM welcome email"); return; }

  const tierLabels: Record<string, string> = {
    twm_consult: "Consulting Meeting",
    twm_3month:  "3 Month Transformation",
    twm_6month:  "6 Month Transformation",
  };
  const subject = `You're in, ${opts.firstName} — It's Time To Get After It 💀`;

  const html = buildTWMEmailHtml({ firstName: opts.firstName, tier: opts.tier, bodyType: opts.bodyType });

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Coach Max <redacted-c42f0f180f17@example.invalid>",
        to: opts.email,
        subject,
        html,
      }),
    });
    if (res.ok) {
      console.log(`✅ TWM welcome email sent → ${opts.email} (${tierLabels[opts.tier] ?? opts.tier})`);
    } else {
      const body = await res.text();
      console.error(`TWM email failed for ${opts.email}: ${res.status} ${body}`);
    }
  } catch (err) {
    console.error("TWM email send error:", err);
  }
}
