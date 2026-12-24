import type { Request, Response } from "express";

const catalog = {
  Breakfast: ["Protein Oats", "Egg White Omelet", "Greek Yogurt Bowl", "Protein Smoothie"],
  Dinner: ["Salmon & Sweet Potato", "Steak & Rice", "Chicken Pasta"],
};
const slots = ["Breakfast", "Dinner"] as const;
const requests = new Map<string, number>();

export async function createMealPair(req: Request, res: Response): Promise<void> {
  const key = process.env.XAI_API_KEY?.trim();
  const id = (req as Request & { user?: { id: string } }).user?.id;
  if (!id) { res.sendStatus(401); return; }
  if (!key) { res.sendStatus(503); return; }

  // Only forward permutations of known names, never the raw client payload.
  const ranked = { Breakfast: req.body?.Breakfast, Dinner: req.body?.Dinner };
  for (const slot of slots) {
    const names = ranked[slot];
    if (!Array.isArray(names) || names.length !== catalog[slot].length ||
        !catalog[slot].every(name => names.includes(name))) {
      res.sendStatus(400);
      return;
    }
  }

  // Per-process budget, including unsuccessful upstream requests.
  const minute = Math.floor(Date.now() / 60000);
  if (minute !== currentMinute) {
    requests.clear();
    currentMinute = minute;
    total = 0;
  }
  const count = requests.get(id) ?? 0;
  if (count >= 4 || total >= 60) { res.sendStatus(429); return; }
  requests.set(id, count + 1);
  total++;

  try {
    const response = await fetch("https://api.x.ai/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(7500),
      body: JSON.stringify({
        model: "grok-4.7",
        store: false,
        max_output_tokens: 512,
        input: "Choose a complementary breakfast and dinner with varied ingredients and easy prep. " +
          "Each list is ranked by target fit, best first. Prefer high ranks. " +
          'Return only JSON {"Breakfast":"exact name","Dinner":"exact name"}. Options: ' +
          JSON.stringify(ranked),
      }),
    });
    if (!response.ok) throw new Error();
    const result = await response.json() as {
      status: string;
      output: Array<{ type: string; content?: Array<{ type: string; text: string }> }>;
    };
    const text = result.output.find(item => item.type === "message")
      ?.content?.find(part => part.type === "output_text")?.text;
    if (result.status !== "completed" || !text) throw new Error();
    const pair = JSON.parse(text);
    if (!slots.every(slot => catalog[slot].includes(pair[slot]))) throw new Error();
    res.json({ Breakfast: pair.Breakfast, Dinner: pair.Dinner });
  } catch {
    res.sendStatus(502);
  }
}

let currentMinute = -1;
let total = 0;
