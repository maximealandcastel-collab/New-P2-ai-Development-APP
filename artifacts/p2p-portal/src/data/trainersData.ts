export interface TrainerEntry {
  id: number; name: string; specialty: string; gym: string;
  membersAssigned: number; activeMembers: number;
  workoutsCompleted: number; revenue: number;
  rating: number; status: "Active" | "Inactive";
  joinDate: string; trend: "up" | "down" | "flat";
}

export const TRAINER_SPECIALTIES = [
  "Strength Training","HIIT","Yoga","Cardio","CrossFit",
  "Pilates","Boxing","Functional Fitness","Bodybuilding","Mobility & Flexibility",
];

function seeded(seed: number, min: number, max: number) {
  const x = Math.sin(seed) * 10000;
  return Math.floor((x - Math.floor(x)) * (max - min + 1)) + min;
}

export const TRAINERS: TrainerEntry[] = Array.from({ length: 1000 }, (_, i) => {
  const s = i + 1;
  const gymNum = String(seeded(s * 47, 1, 50)).padStart(3, "0");
  const status: "Active" | "Inactive" = seeded(s * 29, 0, 9) > 1 ? "Active" : "Inactive";
  const yr = 2022 + seeded(s * 31, 0, 2);
  const mo = String(seeded(s * 37, 1, 12)).padStart(2, "0");
  const dy = String(seeded(s * 41, 1, 28)).padStart(2, "0");
  const trends: ("up" | "down" | "flat")[] = ["up","down","flat"];
  return {
    id: s,
    name: `Trainer #${String(s).padStart(3, "0")}`,
    specialty: TRAINER_SPECIALTIES[seeded(s * 43, 0, TRAINER_SPECIALTIES.length - 1)],
    gym: `Gym #${gymNum}`,
    membersAssigned: 0,
    activeMembers: 0,
    workoutsCompleted: 0,
    revenue: 0,
    rating: 0,
    status,
    joinDate: `${yr}-${mo}-${dy}`,
    trend: trends[seeded(s * 53, 0, 2)],
  };
});

export const TRAINER_STATS = {
  total: TRAINERS.length,
  active: TRAINERS.filter(t => t.status === "Active").length,
  totalRevenue: 0,
  avgRating: 0,
  totalMembers: 0,
  totalWorkouts: 0,
};

export const AVATAR_COLORS = [
  "#FF6B00","#3bab6f","#5b8dd9","#c96bce","#e0a439",
  "#e07b39","#16a085","#8e44ad","#2980b9","#e67e22",
];
