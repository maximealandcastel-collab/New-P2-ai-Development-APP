import dns from "dns/promises";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
dotenv.config({ path: join(dirname(fileURLToPath(import.meta.url)), "../.env") });
dns.setServers(["1.1.1.1","1.0.0.1"]);

const MONGO_URL = process.env.MONGO_URL || process.env.MONGO_URI;
await mongoose.connect(MONGO_URL);

const User    = mongoose.model("User",    new mongoose.Schema({},{strict:false}), "users");
const Trainer = mongoose.model("Trainer", new mongoose.Schema({},{strict:false}), "trainers");

const catalogUsers = await User.find({ email: /p2pfitechai-catalog\.com/ }).limit(5).select("email _id").lean();
console.log("Catalog user count:", await User.countDocuments({ email: /p2pfitechai-catalog\.com/ }));
console.log("Sample emails:", catalogUsers.map(u=>u.email).slice(0,3));

const catalogUserIds = (await User.find({ email: /p2pfitechai-catalog\.com/ }).select("_id").lean()).map(u=>u._id);
console.log("Catalog user IDs:", catalogUserIds.length);

const matchedTrainers = await Trainer.countDocuments({ userId: { $in: catalogUserIds }, isBuiltIn: { $ne: true } });
console.log("Trainers matched to catalog users:", matchedTrainers);

const sample = await Trainer.findOne({ isBuiltIn: { $ne: true } }).select("name userId gender profileImage").lean();
console.log("Sample trainer:", sample?.name, "| userId:", sample?.userId, "| gender:", sample?.gender, "| profileImage:", sample?.profileImage?.slice(0,60));

await mongoose.disconnect();
