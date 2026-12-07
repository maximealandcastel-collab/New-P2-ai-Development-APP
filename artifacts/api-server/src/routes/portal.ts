import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";

const router = Router();
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

router.post("/portal/gym-branding", async (req, res) => {
  try {
    const { description } = req.body as { description: string };
    if (!description || typeof description !== "string") {
      res.status(400).json({ error: "description is required" });
      return;
    }

    const message = await client.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 256,
      messages: [
        {
          role: "user",
          content: `You are a brand designer. Based on the gym description below, respond ONLY with a valid JSON object (no markdown, no explanation) with exactly these fields:
- primaryColor: a hex color code that represents the gym's main brand color
- accentColor: a complementary hex accent color
- tagline: a 2-line brand tagline (separated by \\n) that captures the gym's identity
- symbol: a single emoji that best represents this gym's identity and energy (e.g. 🏋️ for powerlifting, ⚡ for CrossFit, 🥊 for boxing, 🦁 for elite performance, 🔥 for intensity, 💪 for strength, 🏃 for endurance, 🧘 for wellness, etc.)

Gym description: "${description.slice(0, 500)}"

Respond only with the JSON object, example format:
{"primaryColor":"#2563eb","accentColor":"#f59e0b","tagline":"Push harder.\\nElevate everything.","symbol":"⚡"}`,
        },
      ],
    });

    const raw = (message.content[0] as any).text?.trim() ?? "";
    let parsed: { primaryColor: string; accentColor: string; tagline: string; symbol: string };

    try {
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : raw);
      if (!parsed.symbol) parsed.symbol = "💪";
    } catch {
      parsed = {
        primaryColor: "#ff6b1a",
        accentColor: "#f48c06",
        tagline: "Train harder.\nAchieve more.",
        symbol: "💪",
      };
    }

    res.json(parsed);
  } catch (err: any) {
    console.error("gym-branding error:", err);
    res.status(500).json({ error: err?.message || "Failed to generate branding" });
  }
});

export default router;
