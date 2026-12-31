import { managedGrokEnabled, managedGrok } from "../services/managedGrok";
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
  if (!key && !managedGrokEnabled()) { res.sendStatus(503); return; }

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
    const prompt = "Choose a complementary breakfast and dinner with varied ingredients and easy prep. " +
          "Each list is ranked by target fit, best first. Prefer high ranks. " +
          'Return only JSON {"Breakfast":"exact name","Dinner":"exact name"}. Options: ' +
          JSON.stringify(ranked);
    const text = managedGrokEnabled()
      ? await managedGrok("Return only the requested JSON.", prompt, 512, 7500)
      : await directPair(key!, prompt);
    const pair = JSON.parse(text);
    if (!slots.every(slot => catalog[slot].includes(pair[slot]))) throw new Error();
    res.json({ Breakfast: pair.Breakfast, Dinner: pair.Dinner });
  } catch {
    res.sendStatus(502);
  }
}

async function directPair(key: string, prompt: string) {
    const response = await fetch("https://api.x.ai/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(7500),
      body: JSON.stringify({
        model: "grok-4.7",
        store: false,
        max_output_tokens: 512,
        input: prompt,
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
    return text;
}

let currentMinute = -1;
let total = 0;


// Generate ingredient combinations, not just a choice among fixed recipes.
// Nutrition totals are calculated by the client from the existing serving catalog.
const foods = [
  "Oatmeal (cooked)", "Egg Whites", "Whole Egg", "Protein Powder (Whey)",
  "Almond Milk (Unsweetened)", "Blueberries", "Chicken Breast", "Banana",
  "Greek Yogurt (Plain)", "Brown Rice (cooked)", "Quinoa (cooked)",
  "Ground Turkey (93%)", "Broccoli (steamed)", "Avocado",
  "Sweet Potato (baked)", "Salmon (Atlantic)", "Lean Steak (sirloin)",
  "Whole Grain Pasta", "Whole Wheat Tortilla", "Asparagus", "Olive Oil",
];
const mealSlots = ["Breakfast", "Lunch", "Dinner"] as const;
export async function generateMealPlans(req: Request, res: Response): Promise<void> {
  const id = (req as Request & { user?: { id: string } }).user?.id;
  if (!id) { res.sendStatus(401); return; }
  const key = process.env.XAI_API_KEY?.trim();
  if (!key && !managedGrokEnabled()) { res.sendStatus(503); return; }
  const { calories, protein, carbs } = req.body ?? {};
  if (![calories, protein, carbs].every(n => typeof n === "number" && Number.isFinite(n))
      || calories < 1200 || calories > 5000 || protein < 0 || protein > 350 || carbs < 0 || carbs > 700
      || 4 * (protein + carbs) > calories) { res.sendStatus(400); return; }
  const minute = Math.floor(Date.now() / 60000);
  if (minute !== currentMinute) { requests.clear(); currentMinute = minute; total = 0; }
  const count = requests.get(id) ?? 0;
  if (count >= 4 || total >= 60) { res.sendStatus(429); return; }
  requests.set(id, count + 1); total++;
  try {
    const prompt = "Create exactly three varied full-day meal prep options for a general adult. "
      + "Targets are preferences, not medical prescriptions. Include balanced meals. "
      + "Use only these catalog food names, with portions expressed in multiples of the catalog serving. "
      + "For every meal use 2-5 distinct foods, quantity 0.5 to 3 in half-serving steps. "
      + 'Return JSON only: {"plans":[{"Breakfast":{"name":"meal name","ingredients":[{"food":"exact catalog name","quantity":1}]},"Lunch":{...},"Dinner":{...}}]}. '
      + "No nutrition claims or extra fields. Catalog names: " + JSON.stringify(foods)
      + ". Targets: " + JSON.stringify({calories, protein, carbs});
    const raw = managedGrokEnabled()
      ? await managedGrok("Return only valid JSON.", prompt, 3500, 23000)
      : await directMealPlans(key!, prompt);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.plans) || parsed.plans.length !== 3) throw new Error();
    const plans = parsed.plans.map((p: any) => Object.fromEntries(mealSlots.map(slot => {
      const meal = p?.[slot];
      if (typeof meal?.name !== "string" || !meal.name.trim() || meal.name.length > 100 ||
          !Array.isArray(meal.ingredients) || meal.ingredients.length < 2 || meal.ingredients.length > 5) throw new Error();
      const seen = new Set<string>();
      const ingredients = meal.ingredients.map((i: any) => {
        if (!foods.includes(i?.food) || seen.has(i.food) || typeof i.quantity !== "number"
          || !Number.isFinite(i.quantity) || i.quantity < .5 || i.quantity > 3
          || !Number.isInteger(i.quantity * 2)) throw new Error();
        seen.add(i.food);
        return { food: i.food, quantity: i.quantity };
      });
      return [slot, { name: meal.name.trim(), ingredients }];
    })));
    res.setHeader("Cache-Control", "private, no-store");
    res.json({ plans, source: "ai_catalog" });
  } catch { res.sendStatus(502); }
}
async function directMealPlans(key: string, prompt: string): Promise<string> {
  const response = await fetch("https://api.x.ai/v1/responses", {
    method: "POST", signal: AbortSignal.timeout(23000),
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "grok-4.7", store: false, max_output_tokens: 3500, input: prompt }),
  });
  if (!response.ok) throw new Error();
  const result = await response.json() as { status: string; output?: Array<{type: string; content?: Array<{type: string; text: string}>}> };
  const text = result.output?.find(item => item.type === "message")?.content?.find(part => part.type === "output_text")?.text;
  if (result.status !== "completed" || !text) throw new Error();
  return text;
}
