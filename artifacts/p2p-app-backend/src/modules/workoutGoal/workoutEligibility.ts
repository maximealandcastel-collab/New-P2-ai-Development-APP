/** The request cannot be met with the approved library. The message is safe to show. */
export class WorkoutEligibilityError extends Error {}

const BODYWEIGHT = new Set([
  "bodyweight", "bodyweight_only", "body_weight", "body_only", "none", "no_equipment",
]);

const singular = (value: string) => value.replace(/s(?=_|$)/g, "");
const token = (value: string) =>
  singular(value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));

/**
 * Bodyweight needs no gear, so it is always available. "a or b" needs either
 * alternative; "a + b" needs both. Nothing unselected is ever granted.
 */
export function equipmentAvailable(required: unknown, selected: string[]): boolean {
  const owned = selected.map(token);
  if (owned.includes("other") || owned.includes("full_gym")) return true;
  const text = String(required ?? "").trim();
  if (!text) return true;
  return text.split(/\bor\b/i).some((alternative) =>
    alternative
      .split(/[+&,]|\band\b/i)
      .map(token)
      .filter(Boolean)
      .every((part) => BODYWEIGHT.has(part) || owned.includes(part)),
  );
}
