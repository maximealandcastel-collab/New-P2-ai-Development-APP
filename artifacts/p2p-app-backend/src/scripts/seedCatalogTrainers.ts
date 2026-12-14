/**
 * Runner: seed 350 catalog trainers into Atlas.
 *
 * Usage (from artifacts/p2p-app-backend/):
 *   MONGO_URL="mongodb+srv://..." \
 *   TRAINERS_JSON="/home/runner/workspace/attached_assets/trainers_1786738927958.json" \
 *   npx tsx src/scripts/seedCatalogTrainers.ts
 */

import dns from "dns";
import mongoose from "mongoose";
import { DATABASE_URL } from "../config";
import { seedCatalogTrainers } from "../DB/seedCatalogTrainers";

dns.setServers(["1.1.1.1", "1.0.0.1"]);

const JSON_PATH =
  process.env.TRAINERS_JSON ||
  "/home/runner/workspace/attached_assets/trainers_1786738927958.json";

async function main() {
  const url = DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL / MONGO_URL is not set");

  console.log("🔗 Connecting to MongoDB...");
  await mongoose.connect(url);
  console.log("✅ Connected\n");

  const result = await seedCatalogTrainers(JSON_PATH);

  await mongoose.disconnect();
  console.log("\n✅ Done.");
  return result;
}

main().catch(err => {
  console.error("❌ Seed failed:", err.message);
  process.exit(1);
});
