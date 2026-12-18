// Run from the mobile backend: node scripts/test-booking-db.cjs /path/to/mongod
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const net = require("node:net");
const { MongoClient } = require("mongoose").mongo;
const { once } = require("node:events");
const delay = require("node:timers/promises").setTimeout;

async function run() {
  const binary = process.argv[2];
  if (!binary || !fs.existsSync(binary)) throw Error("Provide a local mongod executable");
  const probe = net.createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fittech-booking-"));
  const host = "127.0.0.1:" + port;
  const server = spawn(binary, ["--dbpath", dir, "--bind_ip", "127.0.0.1", "--port", String(port),
    "--replSet", "fittechTest", "--oplogSize", "50", "--wiredTigerCacheSizeGB", "0.25"],
    { windowsHide: true, stdio: ["ignore", "ignore", "inherit"] });
  const done = once(server, "exit");
  const client = new MongoClient("mongodb://" + host + "/?directConnection=true", {serverSelectionTimeoutMS: 15000});
  try {
    await once(server, "spawn");
    await client.connect();
    const admin = client.db("admin");
    const info = await admin.command({serverStatus: 1});
    if (info.pid !== server.pid) throw Error("Unexpected database process");
    await admin.command({replSetInitiate: {_id: "fittechTest", members: [{_id: 0, host}]}});
    for (let i = 0; i < 80; i++) {
      if ((await admin.command({hello: 1})).isWritablePrimary) break;
      await delay(200);
    }
    console.log("Local MongoDB", info.version, "single-node replica set with synthetic data");
    const result = spawnSync(process.execPath, ["node_modules/jest/bin/jest.js", "--runInBand",
      "--verbose", "--json", "--outputFile=" + path.join(dir, "results.json"), "src/modules/trainerMarketplace"], {stdio: "inherit", windowsHide: true,
      env: {...process.env, RESEND_API_KEY: "re_local_test", FITTECH_TEST_MONGO_PORT: String(port)}});
    if (result.status === 0) {
      const report = JSON.parse(fs.readFileSync(path.join(dir, "results.json"), "utf8"));
      for (const suite of report.testResults) {
        for (const check of suite.assertionResults) console.log(check.status, check.fullName);
      }
    }
    process.exitCode = result.status ?? 1;
  } finally {
    await client.close();
    if (server.exitCode === null) server.kill();
    await done;
    fs.rmSync(dir, {recursive: true, force: true, maxRetries: 3});
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
