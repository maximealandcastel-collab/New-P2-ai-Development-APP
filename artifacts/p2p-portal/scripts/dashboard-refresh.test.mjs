import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const overview = readFileSync(new URL("../src/pages/superadmin/Overview.tsx", import.meta.url), "utf8");
const enterprise = readFileSync(new URL("../../api-server/src/routes/enterprise.ts", import.meta.url), "utf8");

function statements(source, fileName) {
  return ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true).statements;
}

// Execute the real request helper without mounting the entire dashboard.
const helper = statements(overview, "Overview.tsx").find(
  node => ts.isFunctionDeclaration(node) && node.name?.text === "portalGet",
).getText();

test("enterprise dashboard requests include the signed-in admin token", async () => {
  const calls = [];
  const context = vm.createContext({
    getToken: async () => "test-founder-token",
    fetch: async (path, options) => {
      calls.push({ path, options });
      return { ok: true, json: async () => ({ campaigns: [] }) };
    },
  });
  vm.runInContext(ts.transpile(helper), context);
  for (const path of ["/api/enterprise/signup-kpis", "/api/enterprise/kpi", "/api/enterprise/campaigns"]) {
    await context.portalGet(path);
  }
  assert.equal(calls.length, 3);
  for (const call of calls) {
    assert.equal(call.options.headers.Authorization, "Bearer test-founder-token");
  }
});

test("failed requests stay failures rather than becoming empty dashboard data", async () => {
  const context = vm.createContext({
    getToken: async () => "test-founder-token",
    fetch: async () => ({ ok: false, status: 401 }),
  });
  vm.runInContext(ts.transpile(helper), context);
  await assert.rejects(context.portalGet("/api/enterprise/kpi"), /401/);
});

test("signup metrics match the mounted enterprise route and report database failures", async () => {
  const node = statements(enterprise, "enterprise.ts").find(node =>
    node.getText().startsWith('router.get(["/signup-kpis"'),
  );
  assert.ok(node, "canonical signup route must exist");
  assert.match(enterprise, /router\.use\(requireFounderAdmin\)/);
  let handler;
  const context = vm.createContext({
    router: { get: (paths, callback) => {
      assert.ok(paths.includes("/signup-kpis"));
      assert.ok(paths.includes("/enterprise/signup-kpis"), "keep legacy callers working");
      handler = callback;
    } },
    pool: { query: async () => { throw new Error("database unavailable"); } },
    console: { error() {} },
  });
  vm.runInContext(ts.transpile(node.getText()), context);
  let status = 200;
  let body;
  const response = {
    status(code) { status = code; return this; },
    json(value) { body = value; },
  };
  await handler({}, response);
  assert.equal(status, 500);
  assert.ok(body.error);
  assert.equal(body.total, undefined, "never fabricate a zero signup count");
});
