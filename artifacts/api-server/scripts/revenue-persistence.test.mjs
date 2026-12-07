import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/routes/admin.ts", import.meta.url), "utf8");
const startup = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
const file = ts.createSourceFile("admin.ts", source, ts.ScriptTarget.Latest, true);
const functions = new Set([
  "ensureHistoricalRevenueRecords", "initializeHistoricalRevenue",
  "unavailableCloverRevenueReport",
]);
const variables = new Set([
  "PRE_CLOVER_REVENUE_CENTS", "HISTORICAL_CONNECTED_ACCOUNT_DEPOSIT_CENTS",
  "OWNER_REPORTED_HISTORICAL_ADJUSTMENT_CENTS", "historicalRevenueSetup",
  "cloverRevenueCache", "CLOVER_API_KEY",
]);
const statements = file.statements.filter(node =>
  ts.isFunctionDeclaration(node) && functions.has(node.name?.text) ||
  ts.isVariableStatement(node) && node.declarationList.declarations.some(d => variables.has(d.name.getText())) ||
  node.getText().startsWith('router.get("/clover-revenue"'),
).map(node => node.getText().replace("export async function", "async function")).join("\n");

function boot(records, state = { down: false }) {
  let route;
  const context = vm.createContext({
    process: { env: {} }, // Deliberately no Clover credentials.
    console: { error() {} },
    requireAdmin() {},
    getCloverRevenueReport: async () => { throw new Error("Clover offline"); },
    router: { get(_path, _auth, handler) { route = handler; } },
    pool: {
      async query(sql, params) {
        if (state.down) throw new Error("database offline");
        if (sql.includes("CREATE TABLE")) return { rows: [] };
        if (sql.includes("INSERT INTO")) {
          assert.match(sql, /ON CONFLICT \(migration_key\) DO NOTHING/);
          for (let i = 0; i < params.length; i += 4) {
            if (!records.has(params[i])) records.set(params[i], params[i + 2]);
          }
          return { rows: [] };
        }
        if (sql.includes("adjustment_count")) {
          return { rows: [{
            gross_cents: [...records.values()].reduce((a, b) => a + b, 0),
            recorded_at: "2026-10-25T00:00:00Z",
            adjustment_count: Number(records.get(params[0]) === params[1]),
          }] };
        }
        throw new Error(`Unexpected query: ${sql}`);
      },
    },
  });
  vm.runInContext(ts.transpile(statements), context);
  return { context, route };
}

test("adjustment survives fresh processes and is never added twice", async () => {
  const records = new Map();
  for (let i = 0; i < 3; i++) {
    const { context } = boot(records);
    const historical = await context.initializeHistoricalRevenue();
    assert.equal(historical.gross_cents, 6_071_993);
    assert.equal(historical.gross_cents + 499, 6_072_492);
  }
  assert.equal(records.size, 3);
});

test("no Clover key still persists and reads actual database revenue", async () => {
  const records = new Map();
  const { route, context } = boot(records);
  let response;
  await route({}, { json(value) { response = value; } });
  assert.equal(records.size, 3);
  assert.equal(response.live, false);
  assert.equal(response.total_revenue_cents, 6_071_993);
  records.set("additional-owner-record", 100);
  const updated = await context.unavailableCloverRevenueReport();
  assert.equal(updated.total_revenue_cents, 6_072_093, "must use database, not constants");
});

test("database outage reports unavailable and retries after recovery", async () => {
  const state = { down: true };
  const { route, context } = boot(new Map(), state);
  let status = 200;
  let response;
  await route({}, {
    status(value) { status = value; return this; },
    json(value) { response = value; },
  });
  assert.equal(status, 503);
  assert.ok(response.error);
  assert.equal(response.total_revenue_cents, undefined);
  state.down = false;
  assert.equal((await context.initializeHistoricalRevenue()).gross_cents, 6_071_993);
});

test("existing adjustment with an incorrect amount is not silently accepted", async () => {
  const records = new Map([["owner-reported-historical-adjustment-2026-10-25", 1]]);
  const { context } = boot(records);
  await assert.rejects(context.initializeHistoricalRevenue(), /could not be verified/);
});

test("server initializes persistence at startup without waiting for a Clover request", () => {
  assert.match(startup, /app\.listen[\s\S]*void initializeHistoricalRevenue\(\)/);
});
