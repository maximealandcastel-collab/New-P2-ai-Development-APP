type EnvironmentVariables = Record<string, string | undefined>;

/** Sandbox billing is a separate deployment AND a separate database. */
export function appleBillingEnvironment(env: EnvironmentVariables = process.env) {
  const value = (env.APPLE_IAP_ENVIRONMENT || "production").toLowerCase();
  if (value !== "production" && value !== "sandbox") {
    throw new Error("APPLE_IAP_ENVIRONMENT must be production or sandbox");
  }
  if (value === "sandbox") {
    if (env.APPLE_IAP_DEPLOYMENT_ROLE !== "isolated-sandbox") {
      throw new Error("Sandbox billing requires an isolated-sandbox deployment");
    }
    const uri = env.APPLE_IAP_SANDBOX_MONGO_URI;
    if (!uri) throw new Error("Sandbox billing requires its own MongoDB URI");
    let parsed: URL;
    try {
      parsed = new URL(uri);
    } catch {
      throw new Error("APPLE_IAP_SANDBOX_MONGO_URI must be a valid URL");
    }
    if (!["mongodb:", "mongodb+srv:"].includes(parsed.protocol) ||
        !/^\/[a-zA-Z0-9_-]+_iap_sandbox$/.test(parsed.pathname)) {
      throw new Error("Sandbox database name must end in _iap_sandbox");
    }
    // Even different credentials must not allow the same database to be reused.
    for (const key of ["MONGO_URI", "MONGO_URL", "DATABASE_URL"] as const) {
      const primary = env[key];
      if (!primary?.startsWith("mongodb")) continue;
      let other: URL;
      try {
        other = new URL(primary);
      } catch {
        throw new Error(`${key} must be a valid MongoDB URL`);
      }
      if (other.host === parsed.host && other.pathname === parsed.pathname) {
        throw new Error("Sandbox database must differ from the primary database");
      }
    }
  } else if (env.APPLE_IAP_DEPLOYMENT_ROLE === "isolated-sandbox") {
    throw new Error("An isolated sandbox deployment cannot verify live purchases");
  }
  return value;
}

export function iapDatabaseUrl(primary: string | undefined) {
  return appleBillingEnvironment() === "sandbox"
    ? process.env.APPLE_IAP_SANDBOX_MONGO_URI
    : primary;
}
