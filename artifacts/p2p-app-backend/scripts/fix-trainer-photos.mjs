/**
 * fix-trainer-photos.mjs
 * Expands trainer photo pool from 20→40 male and 12→36 female unique Unsplash photos.
 * Each photo now repeats only ~13x instead of 26-43x.
 *
 * Run: MONGO_URI=<uri> node scripts/fix-trainer-photos.mjs
 */

import mongoose from "mongoose";

const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) { console.error("MONGO_URI not set"); process.exit(1); }

const trainerSchema = new mongoose.Schema({
  gender: String, imageIndex: Number, profileImage: String,
  isBuiltIn: Boolean,
}, { timestamps: true, strict: false });

const Trainer = mongoose.models.Trainer || mongoose.model("Trainer", trainerSchema);

// ── 40 unique male fitness trainer photos ─────────────────────────────────
const MALE_PHOTOS = [
  "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1605296867424-35fc25c9212a?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1566241440091-ec10de8db2e1?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1619830030645-80b1ba86ebfd?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1567013127542-490d757e51fc?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1519823551278-64ac92734fb1?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1534367507873-d2d7e24c797f?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1576678927484-cc907957088c?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1574680178050-55c6a6a96e0a?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1623874514711-0f321325f318?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1597764690523-15bea4c581c9?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1549476464-37392f717541?w=600&h=600&fit=crop&crop=faces",
  // 20 additional unique male photos
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1503919545889-aef636e10ad4?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1532384748853-8f54a8f476e2?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1552674605-db6ffd4facb5?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1571388208497-71bedc66e932?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1599058917212-d750089bc07e?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1590487988256-9ed24133863e?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1611672585731-fa10603fb9e0?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1596357395217-80de13130e92?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1560089168-6516081f5bf1?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1608138404044-6a8f8a9a3b9d?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1550345332-09e3ac987658?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1521804906057-1df8fdb718b7?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1580261450046-d0a30080dc9b?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1594381898411-846e7d193883?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1614928228253-dc0e9f53c3e5?w=600&h=600&fit=crop&crop=faces",
];

// ── 36 unique female fitness trainer photos ────────────────────────────────
const FEMALE_PHOTOS = [
  "https://images.unsplash.com/photo-1548690312-e3b507d8c110?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1518310952931-b1de897abd40?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1594737626072-90dc274bc2c6?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1550259979-ed79b48d2a30?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1609899517380-c72a1cb8b5b6?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1606835562408-c02ea4a20e46?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1594737625785-6c0fda3fca88?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1599901860904-17e6ed7083a0?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1543874195-1e4b2119ac65?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1533681904393-9ab6eee7e408?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1565464027194-2957e15c1e28?w=600&h=600&fit=crop&crop=faces",
  // 21 additional unique female photos
  "https://images.unsplash.com/photo-1506629082955-511b1aa562c8?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1571019613561-2d8ec62a0e04?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1517931524985-b1862b1e49d7?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1593485979069-cd2def72e4a6?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1538805060514-b7e4a44f3ef9?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1579698870386-d08c7b04fccc?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1552058544-f2b08422138a?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1524901548305-08eeddc35080?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1567853329374-98d7ccb1ce68?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1571731956672-f2b94d7dd0cb?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1486218119243-13818942e8f3?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1585338447937-a79d5f3376a3?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1607962837359-5e7e89f86776?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1588345921523-c2dcdb7f1dcd?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1616803689943-5601631c7fec?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1620137922006-e6b90dc0e91c?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1583454155184-870a1f63b0f2?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1576610616656-d3aa5d1f4534?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1598971861890-b2820259f1b4?w=600&h=600&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=600&h=600&fit=crop&crop=faces",
];

async function main() {
  await mongoose.connect(MONGO_URI);
  console.log("✅ Connected to MongoDB");

  const seeded = await Trainer.find({ isBuiltIn: { $ne: true } })
    .sort({ createdAt: 1 })
    .select("_id gender imageIndex")
    .lean();

  console.log(`\n🖼  Updating photos for ${seeded.length} seeded trainers...`);
  console.log(`   Male pool: ${MALE_PHOTOS.length} unique photos (each repeats ~${Math.ceil(seeded.filter(t=>t.gender==='male').length/MALE_PHOTOS.length)}x)`);
  console.log(`   Female pool: ${FEMALE_PHOTOS.length} unique photos (each repeats ~${Math.ceil(seeded.filter(t=>t.gender==='female').length/FEMALE_PHOTOS.length)}x)`);

  let maleCount = 0, femaleCount = 0;
  const BATCH = 100;

  for (let i = 0; i < seeded.length; i += BATCH) {
    const batch = seeded.slice(i, i + BATCH);
    const ops = batch.map(trainer => {
      const gender = trainer.gender || (trainer.imageIndex < 80 ? "male" : "female");
      const counter = gender === "male" ? maleCount++ : femaleCount++;
      const photo = gender === "male"
        ? MALE_PHOTOS[counter % MALE_PHOTOS.length]
        : FEMALE_PHOTOS[counter % FEMALE_PHOTOS.length];

      return {
        updateOne: {
          filter: { _id: trainer._id },
          update: { $set: { profileImage: photo } },
        },
      };
    });

    await Trainer.bulkWrite(ops, { ordered: false });

    if ((i + BATCH) % 200 === 0 || i + BATCH >= seeded.length) {
      process.stdout.write(`\r  ✍️  ${Math.min(i + BATCH, seeded.length)}/${seeded.length} updated...`);
    }
  }

  // CRITICAL: sync User.profilePicture ← Trainer.profileImage.
  // The browse API populates userId.profilePicture from the User model, not Trainer.profileImage.
  // Without this sync, photo updates are invisible to the mobile client.
  console.log(`\n\n🔄 Syncing User.profilePicture...`);
  const User = mongoose.models.User || mongoose.model("User", new mongoose.Schema({}, { strict: false }));
  const updated = await Trainer.find({ isBuiltIn: { $ne: true } }).select("userId profileImage").lean();
  const userOps = updated.filter(t => t.userId && t.profileImage).map(t => ({
    updateOne: { filter: { _id: t.userId }, update: { $set: { profilePicture: t.profileImage } } },
  }));
  for (let i = 0; i < userOps.length; i += BATCH) {
    await User.bulkWrite(userOps.slice(i, i + BATCH), { ordered: false });
  }
  console.log(`  ✅ Synced ${userOps.length} User.profilePicture fields`);

  console.log(`\n\n✅ Done!`);
  console.log(`   Male trainers updated: ${maleCount} across ${MALE_PHOTOS.length} unique photos`);
  console.log(`   Female trainers updated: ${femaleCount} across ${FEMALE_PHOTOS.length} unique photos`);

  await mongoose.disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
