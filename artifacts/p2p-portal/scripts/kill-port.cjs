#!/usr/bin/env node
// Kills whatever process holds the target port, then waits until the port
// is actually free before returning — so Vite always binds on the right port.
const fs = require("fs");

const port = parseInt(process.env.PORT || process.argv[2] || "8081");

function portHex(p) {
  return p.toString(16).toUpperCase().padStart(4, "0");
}

function isPortInUse(p) {
  const hex = portHex(p);
  for (const file of ["/proc/net/tcp", "/proc/net/tcp6"]) {
    try {
      const lines = fs.readFileSync(file, "utf8").split("\n").slice(1);
      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        if (parts[1] && parts[1].split(":")[1] === hex) return true;
      }
    } catch (_) {}
  }
  return false;
}

function killOnPort(p) {
  const hex = portHex(p);
  for (const file of ["/proc/net/tcp", "/proc/net/tcp6"]) {
    try {
      const lines = fs.readFileSync(file, "utf8").split("\n").slice(1);
      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        if (!parts[1] || parts[1].split(":")[1] !== hex) continue;
        const inode = parts[9];
        if (!inode || inode === "0") continue;
        const ref = `socket:[${inode}]`;
        for (const pid of fs.readdirSync("/proc").filter(d => /^\d+$/.test(d))) {
          try {
            for (const fd of fs.readdirSync(`/proc/${pid}/fd`)) {
              try {
                if (fs.readlinkSync(`/proc/${pid}/fd/${fd}`) === ref)
                  process.kill(parseInt(pid), "SIGTERM");
              } catch (_) {}
            }
          } catch (_) {}
        }
      }
    } catch (_) {}
  }
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function main() {
  if (!isPortInUse(port)) return;       // already free — nothing to do
  killOnPort(port);                      // send SIGTERM
  const deadline = Date.now() + 4000;   // wait up to 4 s
  while (Date.now() < deadline) {
    await sleep(100);
    if (!isPortInUse(port)) return;     // port cleared — safe to start Vite
  }
  // timed out — Vite's strictPort:false will handle the fallback
}

main().catch(() => {});
