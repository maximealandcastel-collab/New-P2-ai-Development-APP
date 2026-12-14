/**
 * exercises.ts
 * 175-exercise library tagged by equipment, muscle group, location,
 * intensity, and warmup flag — ported from the uploaded exercise dataset.
 *
 * location values: "Bodyweight Only" | "Home Gym" | "Minimal Equipment" | "Full Gym"
 * intensity values: "Easy" | "Medium" | "Hard"
 * is_warmup: true  →  used only in the warm-up pool
 */

export interface Exercise {
  name:         string;
  muscle_group: string;
  equipment:    string;
  location:     string[];
  intensity:    string[];
  is_warmup?:   boolean;
}

const ALL_LOC  = ["Bodyweight Only", "Home Gym", "Minimal Equipment", "Full Gym"];
const HOME_GYM = ["Home Gym", "Minimal Equipment", "Full Gym"];
const GYM_ONLY = ["Full Gym"];
const HOME_FULL= ["Home Gym", "Full Gym"];
const ALL_INT  = ["Easy", "Medium", "Hard"];
const MED_HARD = ["Medium", "Hard"];
const EASY_MED = ["Easy", "Medium"];

export const EXERCISES: Exercise[] = [

  // ── CHEST (20) ────────────────────────────────────────────────────────────
  { name: "Push-Up",                      muscle_group: "Chest",     equipment: "Bodyweight",      location: ALL_LOC,  intensity: ALL_INT },
  { name: "Incline Push-Up",              muscle_group: "Chest",     equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },
  { name: "Decline Push-Up",             muscle_group: "Chest",     equipment: "Bodyweight",      location: ALL_LOC,  intensity: MED_HARD },
  { name: "Barbell Bench Press",          muscle_group: "Chest",     equipment: "Barbell",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Incline Barbell Bench Press",  muscle_group: "Chest",     equipment: "Barbell",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Decline Barbell Bench Press",  muscle_group: "Chest",     equipment: "Barbell",         location: GYM_ONLY, intensity: MED_HARD },
  { name: "Dumbbell Bench Press",         muscle_group: "Chest",     equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Incline Dumbbell Press",       muscle_group: "Chest",     equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Dumbbell Fly",                 muscle_group: "Chest",     equipment: "Dumbbells",       location: HOME_GYM, intensity: EASY_MED },
  { name: "Incline Dumbbell Fly",         muscle_group: "Chest",     equipment: "Dumbbells",       location: HOME_GYM, intensity: EASY_MED },
  { name: "Cable Chest Fly",              muscle_group: "Chest",     equipment: "Cable Machine",   location: GYM_ONLY, intensity: ALL_INT },
  { name: "Low-to-High Cable Fly",        muscle_group: "Chest",     equipment: "Cable Machine",   location: GYM_ONLY, intensity: ALL_INT },
  { name: "Cable Crossover",              muscle_group: "Chest",     equipment: "Cable Machine",   location: GYM_ONLY, intensity: MED_HARD },
  { name: "Chest Press Machine",          muscle_group: "Chest",     equipment: "Machine",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Pec Deck Machine",             muscle_group: "Chest",     equipment: "Machine",         location: GYM_ONLY, intensity: EASY_MED },
  { name: "Resistance Band Chest Press",  muscle_group: "Chest",     equipment: "Resistance Band", location: ALL_LOC,  intensity: EASY_MED },
  { name: "Resistance Band Fly",          muscle_group: "Chest",     equipment: "Resistance Band", location: ALL_LOC,  intensity: EASY_MED },
  { name: "Diamond Push-Up",              muscle_group: "Chest",     equipment: "Bodyweight",      location: ALL_LOC,  intensity: MED_HARD },
  { name: "Wide-Grip Push-Up",            muscle_group: "Chest",     equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },
  { name: "Kettlebell Floor Press",       muscle_group: "Chest",     equipment: "Kettlebell",      location: HOME_GYM, intensity: ALL_INT },

  // ── BACK (20) ────────────────────────────────────────────────────────────
  { name: "Pull-Up",                      muscle_group: "Back",      equipment: "Bodyweight",      location: HOME_FULL, intensity: MED_HARD },
  { name: "Chin-Up",                      muscle_group: "Back",      equipment: "Bodyweight",      location: HOME_FULL, intensity: MED_HARD },
  { name: "Inverted Row",                 muscle_group: "Back",      equipment: "Bodyweight",      location: HOME_FULL, intensity: EASY_MED },
  { name: "Barbell Bent-Over Row",        muscle_group: "Back",      equipment: "Barbell",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Barbell Deadlift",             muscle_group: "Back",      equipment: "Barbell",         location: GYM_ONLY, intensity: MED_HARD },
  { name: "Romanian Deadlift",            muscle_group: "Back",      equipment: "Barbell",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Dumbbell Row",                 muscle_group: "Back",      equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Dumbbell Deadlift",            muscle_group: "Back",      equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Renegade Row",                 muscle_group: "Back",      equipment: "Dumbbells",       location: HOME_GYM, intensity: MED_HARD },
  { name: "Lat Pulldown",                 muscle_group: "Back",      equipment: "Cable Machine",   location: GYM_ONLY, intensity: ALL_INT },
  { name: "Seated Cable Row",             muscle_group: "Back",      equipment: "Cable Machine",   location: GYM_ONLY, intensity: ALL_INT },
  { name: "Straight-Arm Pulldown",        muscle_group: "Back",      equipment: "Cable Machine",   location: GYM_ONLY, intensity: EASY_MED },
  { name: "Single-Arm Cable Row",         muscle_group: "Back",      equipment: "Cable Machine",   location: GYM_ONLY, intensity: ALL_INT },
  { name: "Assisted Pull-Up Machine",     muscle_group: "Back",      equipment: "Machine",         location: GYM_ONLY, intensity: EASY_MED },
  { name: "Row Machine",                  muscle_group: "Back",      equipment: "Machine",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Resistance Band Row",          muscle_group: "Back",      equipment: "Resistance Band", location: ALL_LOC,  intensity: EASY_MED },
  { name: "Resistance Band Lat Pulldown", muscle_group: "Back",      equipment: "Resistance Band", location: ALL_LOC,  intensity: EASY_MED },
  { name: "Superman Hold",               muscle_group: "Back",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },
  { name: "Kettlebell Swing",             muscle_group: "Back",      equipment: "Kettlebell",      location: HOME_GYM, intensity: MED_HARD },
  { name: "Kettlebell Single-Arm Row",    muscle_group: "Back",      equipment: "Kettlebell",      location: HOME_GYM, intensity: ALL_INT },

  // ── SHOULDERS (20) ───────────────────────────────────────────────────────
  { name: "Barbell Overhead Press",       muscle_group: "Shoulders", equipment: "Barbell",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Push Press",                   muscle_group: "Shoulders", equipment: "Barbell",         location: GYM_ONLY, intensity: MED_HARD },
  { name: "Dumbbell Shoulder Press",      muscle_group: "Shoulders", equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Arnold Press",                 muscle_group: "Shoulders", equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Lateral Raise",                muscle_group: "Shoulders", equipment: "Dumbbells",       location: HOME_GYM, intensity: EASY_MED },
  { name: "Front Raise",                  muscle_group: "Shoulders", equipment: "Dumbbells",       location: HOME_GYM, intensity: EASY_MED },
  { name: "Rear Delt Fly",               muscle_group: "Shoulders", equipment: "Dumbbells",       location: HOME_GYM, intensity: EASY_MED },
  { name: "Cable Lateral Raise",          muscle_group: "Shoulders", equipment: "Cable Machine",   location: GYM_ONLY, intensity: EASY_MED },
  { name: "Cable Face Pull",              muscle_group: "Shoulders", equipment: "Cable Machine",   location: GYM_ONLY, intensity: EASY_MED },
  { name: "Cable Front Raise",            muscle_group: "Shoulders", equipment: "Cable Machine",   location: GYM_ONLY, intensity: EASY_MED },
  { name: "Shoulder Press Machine",       muscle_group: "Shoulders", equipment: "Machine",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Rear Delt Machine",            muscle_group: "Shoulders", equipment: "Machine",         location: GYM_ONLY, intensity: EASY_MED },
  { name: "Pike Push-Up",                 muscle_group: "Shoulders", equipment: "Bodyweight",      location: ALL_LOC,  intensity: MED_HARD },
  { name: "Handstand Hold",               muscle_group: "Shoulders", equipment: "Bodyweight",      location: ALL_LOC,  intensity: ["Hard"] },
  { name: "Resistance Band Lateral Raise",muscle_group: "Shoulders", equipment: "Resistance Band", location: ALL_LOC,  intensity: EASY_MED },
  { name: "Resistance Band Face Pull",    muscle_group: "Shoulders", equipment: "Resistance Band", location: ALL_LOC,  intensity: EASY_MED },
  { name: "Kettlebell Overhead Press",    muscle_group: "Shoulders", equipment: "Kettlebell",      location: HOME_GYM, intensity: ALL_INT },
  { name: "Kettlebell Halo",              muscle_group: "Shoulders", equipment: "Kettlebell",      location: HOME_GYM, intensity: EASY_MED },
  { name: "Bench Shoulder Taps",          muscle_group: "Shoulders", equipment: "Bench",           location: HOME_FULL, intensity: EASY_MED },
  { name: "Upright Row",                  muscle_group: "Shoulders", equipment: "Barbell",         location: GYM_ONLY, intensity: ALL_INT },

  // ── ARMS (25) ────────────────────────────────────────────────────────────
  { name: "Barbell Curl",                 muscle_group: "Arms",      equipment: "Barbell",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Close-Grip Bench Press",       muscle_group: "Arms",      equipment: "Barbell",         location: GYM_ONLY, intensity: MED_HARD },
  { name: "Skull Crusher",                muscle_group: "Arms",      equipment: "Barbell",         location: GYM_ONLY, intensity: MED_HARD },
  { name: "Dumbbell Bicep Curl",          muscle_group: "Arms",      equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Hammer Curl",                  muscle_group: "Arms",      equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Concentration Curl",           muscle_group: "Arms",      equipment: "Dumbbells",       location: HOME_GYM, intensity: EASY_MED },
  { name: "Overhead Tricep Extension",    muscle_group: "Arms",      equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Dumbbell Kickback",            muscle_group: "Arms",      equipment: "Dumbbells",       location: HOME_GYM, intensity: EASY_MED },
  { name: "Cable Bicep Curl",             muscle_group: "Arms",      equipment: "Cable Machine",   location: GYM_ONLY, intensity: ALL_INT },
  { name: "Cable Tricep Pushdown",        muscle_group: "Arms",      equipment: "Cable Machine",   location: GYM_ONLY, intensity: ALL_INT },
  { name: "Cable Overhead Tricep Extension", muscle_group: "Arms",   equipment: "Cable Machine",   location: GYM_ONLY, intensity: ALL_INT },
  { name: "Preacher Curl Machine",        muscle_group: "Arms",      equipment: "Machine",         location: GYM_ONLY, intensity: EASY_MED },
  { name: "Tricep Dip Machine",           muscle_group: "Arms",      equipment: "Machine",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Bench Dip",                    muscle_group: "Arms",      equipment: "Bench",           location: HOME_FULL, intensity: EASY_MED },
  { name: "Tricep Dip",                   muscle_group: "Arms",      equipment: "Bodyweight",      location: HOME_FULL, intensity: MED_HARD },
  { name: "Chair Dip",                    muscle_group: "Arms",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },
  { name: "Resistance Band Curl",         muscle_group: "Arms",      equipment: "Resistance Band", location: ALL_LOC,  intensity: EASY_MED },
  { name: "Resistance Band Tricep Extension", muscle_group: "Arms",  equipment: "Resistance Band", location: ALL_LOC,  intensity: EASY_MED },
  { name: "Kettlebell Curl",              muscle_group: "Arms",      equipment: "Kettlebell",      location: HOME_GYM, intensity: ALL_INT },
  { name: "Kettlebell Tricep Extension",  muscle_group: "Arms",      equipment: "Kettlebell",      location: HOME_GYM, intensity: ALL_INT },
  { name: "Zottman Curl",                 muscle_group: "Arms",      equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Diamond Push-Up Tricep Focus", muscle_group: "Arms",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: MED_HARD },
  { name: "Incline Dumbbell Curl",        muscle_group: "Arms",      equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "EZ Bar Curl",                  muscle_group: "Arms",      equipment: "Barbell",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Cable Rope Hammer Curl",       muscle_group: "Arms",      equipment: "Cable Machine",   location: GYM_ONLY, intensity: ALL_INT },

  // ── LEGS (30) ────────────────────────────────────────────────────────────
  { name: "Barbell Back Squat",           muscle_group: "Legs",      equipment: "Barbell",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Barbell Front Squat",          muscle_group: "Legs",      equipment: "Barbell",         location: GYM_ONLY, intensity: MED_HARD },
  { name: "Barbell Lunge",                muscle_group: "Legs",      equipment: "Barbell",         location: GYM_ONLY, intensity: MED_HARD },
  { name: "Romanian Deadlift (Legs)",     muscle_group: "Legs",      equipment: "Barbell",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Barbell Hip Thrust",           muscle_group: "Legs",      equipment: "Barbell",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Goblet Squat",                 muscle_group: "Legs",      equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Dumbbell Lunge",               muscle_group: "Legs",      equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Dumbbell Step-Up",             muscle_group: "Legs",      equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Dumbbell Bulgarian Split Squat",muscle_group: "Legs",     equipment: "Dumbbells",       location: HOME_GYM, intensity: MED_HARD },
  { name: "Dumbbell Romanian Deadlift",   muscle_group: "Legs",      equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Leg Press",                    muscle_group: "Legs",      equipment: "Machine",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Leg Extension",                muscle_group: "Legs",      equipment: "Machine",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Leg Curl Machine",             muscle_group: "Legs",      equipment: "Machine",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Hack Squat Machine",           muscle_group: "Legs",      equipment: "Machine",         location: GYM_ONLY, intensity: MED_HARD },
  { name: "Calf Raise Machine",           muscle_group: "Legs",      equipment: "Machine",         location: GYM_ONLY, intensity: EASY_MED },
  { name: "Cable Kickback",               muscle_group: "Legs",      equipment: "Cable Machine",   location: GYM_ONLY, intensity: EASY_MED },
  { name: "Cable Pull-Through",           muscle_group: "Legs",      equipment: "Cable Machine",   location: GYM_ONLY, intensity: EASY_MED },
  { name: "Bodyweight Squat",             muscle_group: "Legs",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },
  { name: "Walking Lunge",                muscle_group: "Legs",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: ALL_INT },
  { name: "Jump Squat",                   muscle_group: "Legs",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: MED_HARD },
  { name: "Single-Leg Glute Bridge",      muscle_group: "Legs",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },
  { name: "Wall Sit",                     muscle_group: "Legs",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },
  { name: "Pistol Squat",                 muscle_group: "Legs",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: ["Hard"] },
  { name: "Resistance Band Squat",        muscle_group: "Legs",      equipment: "Resistance Band", location: ALL_LOC,  intensity: ALL_INT },
  { name: "Resistance Band Lateral Walk", muscle_group: "Legs",      equipment: "Resistance Band", location: ALL_LOC,  intensity: EASY_MED },
  { name: "Kettlebell Goblet Squat",      muscle_group: "Legs",      equipment: "Kettlebell",      location: HOME_GYM, intensity: ALL_INT },
  { name: "Kettlebell Swing (Legs)",      muscle_group: "Legs",      equipment: "Kettlebell",      location: HOME_GYM, intensity: MED_HARD },
  { name: "Kettlebell Lunge",             muscle_group: "Legs",      equipment: "Kettlebell",      location: HOME_GYM, intensity: ALL_INT },
  { name: "Bench Step-Up",                muscle_group: "Legs",      equipment: "Bench",           location: HOME_FULL, intensity: ALL_INT },
  { name: "Bulgarian Split Squat (Bench)",muscle_group: "Legs",      equipment: "Bench",           location: HOME_FULL, intensity: MED_HARD },

  // ── GLUTES (15) ──────────────────────────────────────────────────────────
  { name: "Hip Thrust",                   muscle_group: "Glutes",    equipment: "Barbell",         location: GYM_ONLY, intensity: ALL_INT },
  { name: "Glute Bridge",                 muscle_group: "Glutes",    equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },
  { name: "Cable Glute Kickback",         muscle_group: "Glutes",    equipment: "Cable Machine",   location: GYM_ONLY, intensity: EASY_MED },
  { name: "Dumbbell Hip Thrust",          muscle_group: "Glutes",    equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Glute Kickback Machine",       muscle_group: "Glutes",    equipment: "Machine",         location: GYM_ONLY, intensity: EASY_MED },
  { name: "Resistance Band Glute Bridge", muscle_group: "Glutes",    equipment: "Resistance Band", location: ALL_LOC,  intensity: EASY_MED },
  { name: "Resistance Band Clamshell",    muscle_group: "Glutes",    equipment: "Resistance Band", location: ALL_LOC,  intensity: EASY_MED },
  { name: "Fire Hydrant",                 muscle_group: "Glutes",    equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },
  { name: "Donkey Kick",                  muscle_group: "Glutes",    equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },
  { name: "Single-Leg Deadlift",          muscle_group: "Glutes",    equipment: "Dumbbells",       location: HOME_GYM, intensity: MED_HARD },
  { name: "Kettlebell Hip Thrust",        muscle_group: "Glutes",    equipment: "Kettlebell",      location: HOME_GYM, intensity: ALL_INT },
  { name: "Sumo Squat",                   muscle_group: "Glutes",    equipment: "Dumbbells",       location: HOME_GYM, intensity: ALL_INT },
  { name: "Curtsy Lunge",                 muscle_group: "Glutes",    equipment: "Bodyweight",      location: ALL_LOC,  intensity: ALL_INT },
  { name: "Step-Up with Knee Drive",      muscle_group: "Glutes",    equipment: "Bench",           location: HOME_FULL, intensity: ALL_INT },
  { name: "Banded Hip Thrust",            muscle_group: "Glutes",    equipment: "Resistance Band", location: ALL_LOC,  intensity: ALL_INT },

  // ── CORE (25) ────────────────────────────────────────────────────────────
  { name: "Plank",                        muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: ALL_INT },
  { name: "Side Plank",                   muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: ALL_INT },
  { name: "Crunch",                       muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },
  { name: "Bicycle Crunch",               muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: ALL_INT },
  { name: "Leg Raise",                    muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: MED_HARD },
  { name: "Hanging Leg Raise",            muscle_group: "Core",      equipment: "Bodyweight",      location: HOME_FULL, intensity: MED_HARD },
  { name: "Mountain Climber",             muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: MED_HARD },
  { name: "Russian Twist",                muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: ALL_INT },
  { name: "Dead Bug",                     muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },
  { name: "Bird Dog",                     muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },
  { name: "V-Up",                         muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: MED_HARD },
  { name: "Flutter Kick",                 muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: MED_HARD },
  { name: "Hollow Body Hold",             muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: MED_HARD },
  { name: "Cable Woodchopper",            muscle_group: "Core",      equipment: "Cable Machine",   location: GYM_ONLY, intensity: ALL_INT },
  { name: "Cable Crunch",                 muscle_group: "Core",      equipment: "Cable Machine",   location: GYM_ONLY, intensity: ALL_INT },
  { name: "Ab Rollout Machine",           muscle_group: "Core",      equipment: "Machine",         location: GYM_ONLY, intensity: MED_HARD },
  { name: "Captain's Chair Leg Raise",    muscle_group: "Core",      equipment: "Machine",         location: GYM_ONLY, intensity: MED_HARD },
  { name: "Resistance Band Woodchopper",  muscle_group: "Core",      equipment: "Resistance Band", location: ALL_LOC,  intensity: ALL_INT },
  { name: "Resistance Band Pallof Press", muscle_group: "Core",      equipment: "Resistance Band", location: ALL_LOC,  intensity: ALL_INT },
  { name: "Kettlebell Windmill",          muscle_group: "Core",      equipment: "Kettlebell",      location: HOME_GYM, intensity: MED_HARD },
  { name: "Kettlebell Russian Twist",     muscle_group: "Core",      equipment: "Kettlebell",      location: HOME_GYM, intensity: ALL_INT },
  { name: "Bench Sit-Up",                 muscle_group: "Core",      equipment: "Bench",           location: HOME_FULL, intensity: EASY_MED },
  { name: "Decline Bench Sit-Up",         muscle_group: "Core",      equipment: "Bench",           location: HOME_FULL, intensity: MED_HARD },
  { name: "Plank Shoulder Tap",           muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: ALL_INT },
  { name: "Toe Touch Crunch",             muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED },

  // ── WARM-UP / CARDIO / MOBILITY (20) — is_warmup: true ───────────────────
  { name: "Light Jog in Place",           muscle_group: "Cardio",    equipment: "Bodyweight",      location: ALL_LOC,  intensity: ALL_INT,  is_warmup: true },
  { name: "Jumping Jacks",                muscle_group: "Cardio",    equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED, is_warmup: true },
  { name: "Arm Circles",                  muscle_group: "Shoulders", equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED, is_warmup: true },
  { name: "Leg Swings",                   muscle_group: "Legs",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED, is_warmup: true },
  { name: "Hip Circles",                  muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: ["Easy"], is_warmup: true },
  { name: "Dynamic Stretching Flow",      muscle_group: "Full Body", equipment: "Bodyweight",      location: ALL_LOC,  intensity: ALL_INT,  is_warmup: true },
  { name: "High Knees",                   muscle_group: "Cardio",    equipment: "Bodyweight",      location: ALL_LOC,  intensity: ALL_INT,  is_warmup: true },
  { name: "Butt Kicks",                   muscle_group: "Cardio",    equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED, is_warmup: true },
  { name: "World's Greatest Stretch",     muscle_group: "Full Body", equipment: "Bodyweight",      location: ALL_LOC,  intensity: ALL_INT,  is_warmup: true },
  { name: "Cat-Cow Stretch",              muscle_group: "Back",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: ["Easy"], is_warmup: true },
  { name: "Cossack Squat Stretch",        muscle_group: "Legs",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED, is_warmup: true },
  { name: "Jump Rope",                    muscle_group: "Cardio",    equipment: "Bodyweight",      location: ALL_LOC,  intensity: MED_HARD, is_warmup: true },
  { name: "Band Pull-Apart",              muscle_group: "Shoulders", equipment: "Resistance Band", location: ALL_LOC,  intensity: EASY_MED, is_warmup: true },
  { name: "Scapular Push-Up",             muscle_group: "Shoulders", equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED, is_warmup: true },
  { name: "Inchworm",                     muscle_group: "Full Body", equipment: "Bodyweight",      location: ALL_LOC,  intensity: EASY_MED, is_warmup: true },
  { name: "Torso Twists",                 muscle_group: "Core",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: ["Easy"], is_warmup: true },
  { name: "Ankle Circles",                muscle_group: "Legs",      equipment: "Bodyweight",      location: ALL_LOC,  intensity: ["Easy"], is_warmup: true },
  { name: "Neck Rolls",                   muscle_group: "Full Body", equipment: "Bodyweight",      location: ALL_LOC,  intensity: ["Easy"], is_warmup: true },
  { name: "Stationary Bike Easy Spin",    muscle_group: "Cardio",    equipment: "Machine",         location: GYM_ONLY, intensity: EASY_MED, is_warmup: true },
  { name: "Treadmill Brisk Walk",         muscle_group: "Cardio",    equipment: "Machine",         location: GYM_ONLY, intensity: EASY_MED, is_warmup: true },
];

// ── Focus-area → muscle group mapping ────────────────────────────────────────
export const FOCUS_TO_MUSCLE_GROUPS: Record<string, string[]> = {
  "Upper Body": ["Chest", "Back", "Shoulders", "Arms"],
  "Chest":      ["Chest"],
  "Back":       ["Back"],
  "Shoulders":  ["Shoulders"],
  "Arms":       ["Arms"],
  "Lower Body": ["Legs", "Glutes"],
  "Legs":       ["Legs"],
  "Glutes":     ["Glutes"],
  "Core":       ["Core"],
};

// ── Intensity param tables ────────────────────────────────────────────────────
export const INTENSITY_TO_REPS:  Record<string, [number, number]> = {
  Easy:   [12, 15],
  Medium: [10, 12],
  Hard:   [6,  8],
};
export const INTENSITY_TO_REST:  Record<string, [number, number]> = {
  Easy:   [60, 90],
  Medium: [45, 60],
  Hard:   [30, 45],
};
export const INTENSITY_TO_RPE:   Record<string, [number, number]> = {
  Easy:   [5, 6],
  Medium: [6, 8],
  Hard:   [8, 10],
};

// ── Equipment string → canonical list ────────────────────────────────────────
const EQUIPMENT_KEYWORDS: Record<string, string> = {
  barbell:    "Barbell",
  dumbbell:   "Dumbbells",
  cable:      "Cable Machine",
  machine:    "Machine",
  kettlebell: "Kettlebell",
  band:       "Resistance Band",
  resistance: "Resistance Band",
  bench:      "Bench",
  bodyweight: "Bodyweight",
};

export function parseEquipment(raw?: string): string[] {
  if (!raw) return ["Bodyweight"];
  const lower = raw.toLowerCase();
  const found = new Set<string>(["Bodyweight"]); // always include
  for (const [kw, canonical] of Object.entries(EQUIPMENT_KEYWORDS)) {
    if (lower.includes(kw)) found.add(canonical);
  }
  return [...found];
}

export function parseLocation(equipmentList: string[]): string {
  if (equipmentList.some(e => ["Barbell", "Cable Machine", "Machine"].includes(e))) {
    return "Full Gym";
  }
  if (equipmentList.some(e => ["Dumbbells", "Kettlebell", "Bench"].includes(e))) {
    return "Home Gym";
  }
  if (equipmentList.includes("Resistance Band")) return "Minimal Equipment";
  return "Bodyweight Only";
}

export function fitnessLevelToIntensity(level?: string): string {
  if (level === "advanced")     return "Hard";
  if (level === "intermediate") return "Medium";
  return "Easy";
}

// ── Exercise filter (mirrors the Python logic) ────────────────────────────────
export function filterExercises(opts: {
  equipment:    string[];
  location:     string;
  muscleGroups: string[];
  intensity:    string;
  warmup:       boolean;
}): Exercise[] {
  const { equipment, location, muscleGroups, intensity, warmup } = opts;
  const results: Exercise[] = [];

  for (const ex of EXERCISES) {
    if (!!ex.is_warmup !== warmup) continue;
    if (!ex.location.includes(location)) continue;
    if (warmup) {
      if (!ex.intensity.includes(intensity)) continue;
    } else {
      if (!equipment.includes(ex.equipment) && ex.equipment !== "Bodyweight") continue;
      if (!muscleGroups.includes(ex.muscle_group)) continue;
      if (!ex.intensity.includes(intensity)) continue;
    }
    results.push(ex);
  }
  return results;
}
