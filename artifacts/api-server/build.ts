import path from "path";
import { fileURLToPath } from "url";
import { build as esbuild } from "esbuild";
import { rm, readFile, cp, mkdir } from "fs/promises";
import { existsSync } from "fs";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Keep all node_modules external — bundling them causes ESM/CJS conflicts
// when deps mix import.meta.url and require() internally.
// We only compile our own TypeScript source files.

async function buildAll() {
  const distDir = path.resolve(__dirname, "dist");
  await rm(distDir, { recursive: true, force: true });

  console.log("building server...");
  const pkgPath = path.resolve(__dirname, "package.json");
  const pkg = JSON.parse(await readFile(pkgPath, "utf-8"));

  // External = all npm packages EXCEPT workspace packages.
  // Workspace packages (workspace:*) are TypeScript source — esbuild must
  // compile them into the bundle. Leaving them external causes Node.js to
  // try loading raw .ts files at runtime, which crashes.
  const allDeps = [
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.devDependencies || {}),
  ];
  const externals = allDeps.filter(
    (dep) => !pkg.dependencies?.[dep]?.startsWith("workspace:"),
  );

  await esbuild({
    entryPoints: [path.resolve(__dirname, "src/index.ts")],
    platform: "node",
    bundle: true,
    format: "cjs",
    outfile: path.resolve(distDir, "index.cjs"),
    define: {
      "process.env.NODE_ENV": '"production"',
    },
    minify: false,
    external: externals,
    logLevel: "info",
  });

  // Copy seed files to dist so they're available at runtime
  const seedsSrc = path.resolve(__dirname, "src/seeds");
  const seedsDst = path.resolve(distDir, "seeds");
  if (existsSync(seedsSrc)) {
    await mkdir(seedsDst, { recursive: true });
    await cp(seedsSrc, seedsDst, { recursive: true });
    console.log("Copied seeds to dist/seeds");
  }

  // Copy data files (affiliate/website code JSONs) to dist
  const dataSrc = path.resolve(__dirname, "src/data");
  const dataDst = path.resolve(distDir, "data");
  if (existsSync(dataSrc)) {
    await mkdir(dataDst, { recursive: true });
    await cp(dataSrc, dataDst, { recursive: true });
    console.log("Copied data to dist/data");
  }
}

buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
