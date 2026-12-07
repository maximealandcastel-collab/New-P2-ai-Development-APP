/** Explicit style metadata and names constrain the approved exercise pool. */
const patterns: Record<string, RegExp> = {
  boxing: /\b(boxing|combat|kickboxing|muay thai|mma|shadowboxing|jab|cross punch|hook punch)\b/i,
  calisthenics: /\b(calisthenics|bodyweight|push[ -]?up|pull[ -]?up|chin[ -]?up)\b/i,
  weight_lifting: /\b(weight lifting|weightlifting|strength|hypertrophy|powerlifting|barbell|dumbbell|kettlebell|cable)\b/i,
  wrestling: /\b(wrestling|takedown|sprawl)\b/i,
  hiit: /\b(hiit|high intensity interval|burpee|mountain climber)\b/i,
  yoga: /\b(yoga|asana|downward dog|warrior pose|sun salutation)\b/i,
  pilates: /\b(pilates)\b/i,
  mobility: /\b(mobility|stretch|stretching|joint rotation)\b/i,
  functional_training: /\b(functional|farmer.?s? carry|loaded carry|turkish get[ -]?up)\b/i,
  cardio: /\b(cardio|running|jogging|cycling|rowing|walking|jump rope|treadmill)\b/i,
  sports_performance: /\b(sports performance|agility|sprint|plyometric|box jump)\b/i,
  rehabilitation: /\b(rehabilitation|rehab)\b/i,
};

export function normalizeTrainingStyles(value: unknown): string[] {
  if (value === undefined || value === null || value === "" || value === "balanced") return [];
  const values = Array.isArray(value) ? value : [value];
  const aliases: Record<string, string> = {
    boxing_combat: "boxing",
    weightlifting: "weight_lifting",
    strength: "weight_lifting",
    functional: "functional_training",
    rehab: "rehabilitation",
  };
  return [...new Set(values.map((item) => {
    if (typeof item !== "string") throw new Error("Training styles must be text");
    const key = item.trim().toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "");
    const style = aliases[key] || key;
    if (!patterns[style]) throw new Error(`Unsupported training style: ${item}`);
    return style;
  }))];
}

export function exerciseMatchesStyle(
  exercise: { name: string; tags?: string[]; trainingStyles?: string[] },
  style: string,
): boolean {
  if (exercise.trainingStyles) return exercise.trainingStyles.includes(style);
  return !!patterns[style]?.test(
    [exercise.name, ...(exercise.tags || [])].join(" ").replace(/_/g, " "),
  );
}

export function buildStyleSchedules(styles: string[], days: number) {
  if (!styles.length || !Number.isInteger(days) || days < 2 || days > 6) {
    throw new Error("Style schedules require selected styles and 2–6 days");
  }
  const labels = styles.map((style) => style.replace(/_/g, " "));
  return ["Practice", "Technique", "Consistency"].map((emphasis, variant) => ({
    name: `${labels.join(" + ")} — ${emphasis}`,
    schedule: Array.from({ length: days }, (_, day) => {
      const assigned = labels.filter((_, index) => (index + variant) % days === day);
      return `${(assigned.length ? assigned : [labels[(day + variant) % labels.length]]).join(" + ")} — ${emphasis} ${day + 1}`;
    }),
  }));
}

export function selectStyleDayExercises<T extends {
  _id: unknown;
  name: string;
  tags?: string[];
  trainingStyles?: string[];
  sets?: number;
  reps?: string;
  restTime?: string;
  steps?: unknown[];
}>(
  library: T[],
  styles: string[],
  title: string,
  day: number,
  count: number,
): T[] {
  const dayStyles = styles.filter((style) => exerciseMatchesStyle({ name: title }, style));
  if (!dayStyles.length) throw new Error("Split day does not identify a selected training style");
  const eligible = library.filter((exercise) =>
    dayStyles.some((style) => exerciseMatchesStyle(exercise, style)) &&
    Number.isInteger(exercise.sets) && (exercise.sets as number) >= 1 &&
    (exercise.sets as number) <= 6 && !!exercise.reps?.trim() &&
    !!exercise.restTime?.trim() && !!exercise.steps?.length,
  );
  requireStyleCoverage(eligible, dayStyles);
  if (eligible.length < 2) throw new Error("Add at least two matching approved exercises with complete prescriptions");
  const offset = day % eligible.length;
  const rotated = [...eligible.slice(offset), ...eligible.slice(0, offset)];
  const selected: T[] = [];
  for (const style of dayStyles) {
    const match = rotated.find((exercise) => exerciseMatchesStyle(exercise, style));
    if (match && !selected.includes(match)) selected.push(match);
  }
  for (const exercise of rotated) {
    if (selected.length >= Math.max(2, count)) break;
    if (!selected.includes(exercise)) selected.push(exercise);
  }
  return selected.slice(0, 8);
}

export function requireStyleCoverage(
  exercises: { name: string; tags?: string[] }[],
  styles: string[],
): void {
  for (const style of styles) {
    if (!exercises.some((exercise) => exerciseMatchesStyle(exercise, style))) {
      throw new Error(
        `No approved ${style.replace(/_/g, " ")} exercises match these filters. Add suitable exercises to the trainer library or change the filters.`,
      );
    }
  }
}