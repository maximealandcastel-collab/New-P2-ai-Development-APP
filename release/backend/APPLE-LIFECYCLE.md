# Apple lifecycle backend handoff

`apple-lifecycle.patch` is a generated change set from the complete runnable
Replit backend, including its dependency lock and regression tests.
`apple-lifecycle-manifest.json` records the patch checksum and source base.

**The backend subtree in this Flutter repository is not a deployable backend.**
Do not replace a complete server with that partial snapshot. Do not deploy the
patch as an application.

The current complete Replit workspace already contains these changes; do not
apply the patch there again. For a different full-backend checkout, review the
patch against its base, check applicability, install locked dependencies, run
the included build/tests, and deploy that complete backend separately.

The patch contains:

- Explicit separate sandbox deployment/database guards
- Apple-signed V2 notifications and current-status lookup
- Renewal, expiration, cancellation, grace and refund access updates
- Duplicate/out-of-order delivery protection and missed-event reconciliation
- Transactional persistence tests and rollout configuration documentation

Publishing the backend, setting protected Apple server credentials, creating
the dedicated sandbox backend/database, configuring Apple's notification URLs
and testing actual TestFlight purchases remain required. A mobile branch push
does none of those.

The mobile CI changes default to sandbox testing and stop before signing unless
`IAP_SANDBOX_API_ORIGIN` identifies a configured isolated backend. Use an explicit
`IAP_RELEASE_ENVIRONMENT=production` for a production release binary.
