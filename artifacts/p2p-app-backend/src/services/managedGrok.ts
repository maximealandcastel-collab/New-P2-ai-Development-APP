export function managedGrokEnabled() {
  return process.env.GROK_PROVIDER === "replit-openrouter" &&
    !!process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL?.trim() &&
    !!process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY?.trim();
}

export async function managedGrok(system: string, input: string, limit: number, timeout: number) {
  if (!managedGrokEnabled()) throw new Error("Managed Grok is disabled");
  const base = process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL!.trim().replace(/\/+$/, "");
  const response = await fetch(base + "/chat/completions", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(timeout),
    headers: {
      Authorization: "Bearer " + process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY!.trim(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "x-ai/grok-4.7",
      messages: [{ role: "system", content: system }, { role: "user", content: input }],
      max_tokens: limit,
      // Lowest effort grok-4.7 supports; reasoning cannot be disabled.
      reasoning: { effort: "low" },
      provider: { data_collection: "deny" },
      store: false,
    }),
  });
  if (!response.ok) throw new Error("Grok request failed: " + response.status);
  const result = await response.json() as {
    choices?: Array<{ finish_reason: string; message?: { content?: string } }>;
  };
  const choice = result.choices?.[0];
  const content = choice?.message?.content;
  if (choice?.finish_reason !== "stop" || typeof content !== "string" || !content.trim()) {
    throw new Error("Incomplete Grok response");
  }
  return content.trim();
}
