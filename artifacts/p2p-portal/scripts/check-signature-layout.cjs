const fs = require("node:fs");
const path = require("node:path");

const overview = fs.readFileSync(
  path.resolve(__dirname, "../src/pages/superadmin/Overview.tsx"),
  "utf8",
);
const shell = fs.readFileSync(
  path.resolve(__dirname, "../src/components/layout/AppShell.tsx"),
  "utf8",
);

const requiredOverviewMarkers = [
  'label: "All-Time Revenue"',
  'label: "Paying Customers"',
  '"Clover Live"',
  "App Users",
  "Manage customer accounts and subscription access",
  'aria-label="Live Views and Users ticker"',
  '"Live Users"',
  'activeTab === "users"',
];

const requiredShellMarkers = [
  '"p2p:viewSwitch"',
  'useState<"admin" | "user">',
  "User | Admin view toggle",
];

const missing = [
  ...requiredOverviewMarkers
    .filter((marker) => !overview.includes(marker))
    .map((marker) => `Overview: ${marker}`),
  ...requiredShellMarkers
    .filter((marker) => !shell.includes(marker))
    .map((marker) => `AppShell: ${marker}`),
];

if (missing.length > 0) {
  console.error(
    `P2P signature dashboard check failed. Restore the approved layout:\n- ${missing.join("\n- ")}`,
  );
  process.exit(1);
}

console.log("P2P signature dashboard layout verified.");