/**
 * Mux Migration Worker — sliding-window concurrency edition
 *
 * Uses a semaphore pool so there are always CONCURRENCY requests in-flight.
 * As soon as one Mux call completes, the next video starts — no batch gaps.
 *
 * Run: MONGO_URI=... MUX_TOKEN_ID=... MUX_TOKEN_SECRET=... node run_migration.js
 * Idempotent: skips any content document that already has muxAssetId set.
 */

const mongoose = require("mongoose");
const Mux = require("@mux/mux-node").default;

const CONCURRENCY  = 150;          // high concurrency to offset Mux URL-probe latency (~16s/call)
const BACKEND_BASE = "https://p2pfitechai.com";

async function run() {
  const { MONGO_URI, MUX_TOKEN_ID, MUX_TOKEN_SECRET } = process.env;
  if (!MONGO_URI || !MUX_TOKEN_ID || !MUX_TOKEN_SECRET)
    throw new Error("MONGO_URI, MUX_TOKEN_ID, MUX_TOKEN_SECRET required");

  console.log("Connecting to Atlas…");
  await mongoose.connect(MONGO_URI);
  const col = mongoose.connection.db.collection("contents");
  const mux  = new Mux({ tokenId: MUX_TOKEN_ID, tokenSecret: MUX_TOKEN_SECRET });

  const total = await col.countDocuments({
    isActive: true,
    videoUrl: { $exists: true, $ne: null, $ne: "" },
    muxAssetId: { $exists: false },
  });
  console.log(`\nFound ${total} unmigrated videos.\n`);
  if (total === 0) {
    console.log("✅ All videos already submitted to Mux.");
    await mongoose.disconnect();
    return;
  }

  const cursor = col.find({
    isActive: true,
    videoUrl: { $exists: true, $ne: null, $ne: "" },
    muxAssetId: { $exists: false },
  }).project({ _id: 1, videoUrl: 1 });

  let done = 0, submitted = 0, failed = 0;
  const failedIds = [];
  const startMs = Date.now();

  // Semaphore: resolve a slot when a worker finishes
  let slots = CONCURRENCY;
  const waiting = [];
  function acquire() {
    if (slots > 0) { slots--; return Promise.resolve(); }
    return new Promise(res => waiting.push(res));
  }
  function release() {
    if (waiting.length) { waiting.shift()(); } else { slots++; }
  }

  async function submitOne(id, videoUrl) {
    await acquire();
    // Use ?redirect=1 so our backend issues a signed GCS URL and Mux
    // fetches the video directly from GCS — no proxy saturation.
    const base = videoUrl.startsWith("http") ? videoUrl : `${BACKEND_BASE}${videoUrl}`;
    const absoluteUrl = base.includes("?") ? `${base}&redirect=1` : `${base}?redirect=1`;
    try {
      const asset = await mux.video.assets.create({
        input: [{ url: absoluteUrl }],
        playback_policy: ["public"],
        passthrough: id.toString(),
      });
      await col.updateOne(
        { _id: id },
        { $set: { muxAssetId: asset.id, processingStatus: "processing" } }
      );
      submitted++;
    } catch (err) {
      failed++;
      failedIds.push(id.toString());
    } finally {
      done++;
      release();
      // Progress every 100
      if (done % 100 === 0 || done === total) {
        const pct  = ((done / total) * 100).toFixed(1);
        const rate = (submitted / ((Date.now() - startMs) / 1000)).toFixed(1);
        console.log(
          `  ${done}/${total} (${pct}%) — ✅ ${submitted} submitted  ❌ ${failed} failed  🚀 ${rate}/s`
        );
      }
    }
  }

  // Kick off all submissions — semaphore keeps CONCURRENCY in-flight
  const promises = [];
  for await (const doc of cursor) {
    promises.push(submitOne(doc._id, doc.videoUrl));
  }
  await Promise.all(promises);

  const elapsed = ((Date.now() - startMs) / 1000).toFixed(0);
  console.log(`\n=== DONE in ${elapsed}s ===`);
  console.log(`  ✅ Submitted : ${submitted}`);
  console.log(`  ❌ Failed    : ${failed}`);
  if (failedIds.length)
    console.log(`  Failed IDs  : ${failedIds.slice(0, 20).join(", ")}${failedIds.length > 20 ? " …" : ""}`);
  console.log(`\nMux is processing all videos asynchronously.`);
  console.log(`Configure webhook → https://p2pfitechai.com/api/v1/mux/webhook`);
  console.log(`to auto-flip processingStatus → 'ready' when each video is live.`);

  await mongoose.disconnect();
}

run().catch(err => { console.error("Fatal:", err.message); process.exit(1); });
