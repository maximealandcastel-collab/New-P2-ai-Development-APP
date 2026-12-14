# P2P FitTech AI - developer source handoff

## Scope and authority
This is a sanitized snapshot of the current development WORKSPACE, not a tested
release, production backup, or export of the live database. It contains the four
P2P backend/web projects, their shared workspace packages, configuration and tests.
The Flutter release source is separately maintained on elijah-stabilization in
maximealandcastel-collab/New-P2-ai-Development-APP. Do not replace that branch with
the older Flutter files from the workspace. No Flutter source is in this ZIP.

## Included folders
- artifacts/p2p-app-backend: Express/TypeScript mobile backend; MongoDB.
- artifacts/api-server: additional web API; includes PostgreSQL-backed services.
- artifacts/p2p-portal: React/Vite enterprise portal.
- artifacts/p2p-website: React/Vite marketing/enrollment website.
- lib: required shared TypeScript workspace packages (not Flutter lib).
- scripts: workspace support and selected validation/release-preparation scripts.

## First steps
1. Preserve your current developer work and record its commit before comparing.
2. Extract into a separate directory; review the manifest and sanitation report.
3. Use Node.js 24 and pnpm. Preserve the root catalog and lockfile.
4. Run pnpm install --frozen-lockfile from the extracted root. If the subset
   triggers lockfile-importer checks for omitted unrelated apps, review that
   mismatch and regenerate a subset lockfile in your working copy. Do not
   overwrite the original without review.
5. Inspect handoff/environment.variables.example and environment-reference.json.
   These list variable names, NOT complete production configuration. Configure
   each service securely; no real secrets or login credentials are supplied.
6. Use separate development MongoDB and PostgreSQL databases. Booking writes need
   a transaction-capable MongoDB replica set. Do not point seed/test scripts at
   production or automatically run seed scripts before reviewing startup hooks.
7. Build shared project references from the root, then the selected services:
   pnpm exec tsc --build --emitDeclarationOnly
   pnpm --filter @workspace/p2p-app-backend run build
   pnpm --filter @workspace/api-server run build
   pnpm --filter @workspace/p2p-portal run build
   pnpm --filter @workspace/p2p-website run build
   These are handoff commands to validate; see handoff/validation-summary.json.
   The extracted mobile backend and shared libraries passed typechecking.
   Web API/portal typecheck failures are included, not silently treated as passed.
8. Start each dev service in its own terminal with a distinct port:
   PORT=3000 pnpm --filter @workspace/p2p-app-backend run dev
   PORT=8080 pnpm --filter @workspace/api-server run dev
   PORT=5173 pnpm --filter @workspace/p2p-portal run dev
   PORT=5174 pnpm --filter @workspace/p2p-website run dev
   Inspect current Vite proxies and BASE_PATH defaults before opening the apps.
   Replit proxy/object-storage/connector dependencies may need environment setup
   or explicit adapters outside Replit. There is no portable cloud credential
   material, database, or managed routing configuration in this archive.

## Security and omitted material
No live .env files, signing files, private keys, database directories, uploads,
Git history, node_modules, compiled bundles, or full attachment collection.
Credential-like literals and contact examples were sanitized in COPIES ONLY.
Private lead records were removed. Some test fixtures/default examples may
therefore require deliberate test values. Never restore shared/admin bypasses.
Issued-code seed lists were emptied and the personal financial dashboard was
replaced with a notice in this export only; obtain separate authorization if
that private module is part of the developer's assignment.
Source may still contain demo business data or public branding; independently
review before redistribution. Automated sanitation is not a security audit.
Some runtime-owned media, large video files, and unrelated apps are omitted.
Only explicitly imported attachment images are included. Obtain runtime assets
from their authorized storage separately; do not publish private user uploads.

## Current limitations
Folders and tests existing does not establish production feature completeness.
The mobile GitHub main branch and Elijah branch diverge; do not blindly merge.
The mobile repo's web/backend snapshots are partial. Compare this workspace
snapshot with the developer branch and deployed service before promoting.
Verify Google sign-in, role-specific test accounts, gym/trainer onboarding,
tenant isolation, real bookings and Apple purchases/restores separately.
Paid booking checkout, live tracking and video were disabled in the previously
reviewed marketplace foundation. Do not label them finished without proof.

## Acceptance
Reconcile source in a review branch; configure isolated development services;
validate imports, builds and tests; perform customer/trainer/gym-admin journeys;
verify purchases in sandbox without granting sandbox access to live accounts;
provide release commit, backend deployment identity and TestFlight evidence.
Source restoration is prepared separately as a draft review; it is not merged
or deployed. The gym Apple-verifier interface was reconciled and its six
verification-boundary tests passed. No TestFlight release was triggered.
