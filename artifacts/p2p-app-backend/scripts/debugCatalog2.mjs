import dns from "dns/promises";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
dotenv.config({ path: join(dirname(fileURLToPath(import.meta.url)), "../.env") });
dns.setServers(["1.1.1.1","1.0.0.1"]);

const MONGO_URL = process.env.MONGO_URL || process.env.MONGO_URI;
console.log("MONGO_URL starts with:", MONGO_URL?.slice(0,30));
await mongoose.connect(MONGO_URL);

// List all collections
const db = mongoose.connection.db;
const collections = await db.listCollections().toArray();
console.log("Collections:", collections.map(c=>c.name));

// Check each collection for catalog emails
for (const col of collections) {
  const count = await db.collection(col.name).countDocuments({ email: /p2pfitechai-catalog/ });
  if (count > 0) console.log(`  ✅ ${col.name}: ${count} catalog docs`);
}

// Total trainers by isBuiltIn
const trainerCols = collections.filter(c => c.name.toLowerCase().includes("trainer"));
for (const col of trainerCols) {
  const total = await db.collection(col.name).countDocuments({});
  const builtin = await db.collection(col.name).countDocuments({ isBuiltIn: true });
  console.log(`${col.name}: ${total} total, ${builtin} built-in`);
}

await mongoose.disconnect();
