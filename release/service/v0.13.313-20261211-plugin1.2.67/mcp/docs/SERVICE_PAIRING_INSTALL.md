# Private installation and iPhone confirmation

Ship migration 0039 and its predecessors, the matching plugin, and the original App request. INSTALL.md sections 6 and 7 define the install reply.

For a pinned release, verify hashes and exact manifest, install necessary locked build
dependencies, build production once, apply migrations/configuration and read back the
applied environment/migrations, then do minimal harmless guide/discovery checks.
Keep production artifact safety checks. Full App/Worker tests, type/budget/contract
checks, antifraud checks and browser/packaging validation belong to the release gate,
recorded for the exact source in VALIDATION.json. Reuse successful unchanged results.
Expand source/regression checks only on source verification failure/deviation; stop on
bad hashes rather than regenerating the manifest. About three minutes is a target,
not a measured guarantee. This does not skip any required migration or access control.

## Install the private service

1. Create/resume the selected **owner-only** private Site, retaining its actual project,
   origin, canonical plugin, DB and BUCKET. Verify through Sites access metadata that
   the installing account is the sole allowed viewer, with no editors, groups or visitors.
   The Worker trusts identity headers only behind Sites dispatch, which overwrites caller
   identity. Do not expose a direct Worker ingress that accepts self-supplied headers.
2. Apply the complete packaged migration journal; preserve existing rows on upgrades.
3. Reuse the valid actual platform gate already returned for this Site, preserving
   existing secrets. Do not call `generate_siwc_bypass_token` as an installation step.
   If truly missing, first explain that this sensitive bearer permits access through
   the private Site login gate, but is not owner identity; obtain explicit consent
   before a separate supported issuance. The helper accepts optional `readPlatformGate`
   for reuse and requires strict `gateIssuanceApproved === true` before `issueGate`;
   the orchestrator must never infer this approval from installation authorization.
   Store/read back via protected tools as `SAYSO_SITE_GATE_TOKEN`. Hidden is not missing.
   No arbitrary replacement strings, inspection-time rotation or credentials in output.
4. Deploy the reviewed source and environment through the supported owner workflow;
   verify terminal success, owner-only access and actual source/runtime. Install the
   ten matching skills into the canonical plugin; do not create a wrapper plugin.

## Register the original iPhone request

For a new private installation with a phone request, write the single runtime variable
`SAYSO_INSTALL_REQUEST` before the private deployment. It contains precisely
`request_id`, `public_key`, `created_at` (the original Unix milliseconds in the App's install
URL), `owner_only: true` and a newly generated v4 UUID `instance_id`. The flag records the
private publication requirement. Only the management plane can verify the actual audience.
The instance ID is diagnostic. Keep the values out of shipped files and migration SQL.

Use `scripts/install-confirmation.mjs` as the installer adapter contract. Verify the target
is a new, known owner-only site. Write configuration, publish the saved version using
`deploy_private_site_version`, then read the terminal deployment, applied environment revision
and configuration, and explicit audience with `get_site`. Readback must identify exactly the
installing owner, no editors, groups or visitors. Missing fields fail verification.
Use the actual verified origin for the returned confirmation URL. On incomplete verification,
reconcile any uncertain operation, clear only this variable, redeploy, and verify the cleared
revision before handing off. If cleanup fails, record incomplete cleanup and withhold the link.

The browser GET /pair/confirm?req=… checks the original deadline and signed-in identity,
displays the target and provides a signed random challenge. The confirm button submits it
to the same origin. The POST binds the site's owner once and records the seed's consumption
and regular pairing row in one D1 transaction. A pinned owner must match. Retry returns
progress. Issuance and redemption use the existing endpoints. The original deadline is
15 minutes, and creation more than two minutes in the future is invalid. Retain the
consumption marker for at least 24 hours. An expired or consumed seed stays so on republish.
Workspace administrators are in the organization's trust boundary; access widened by the
owner in the confirmation window can also affect the first binding.

## Already installed

When this conversation has the user's existing canonical SaySo plugin, use its existing
`create_pairing_link` with the exact request ID and public key, then return `pairing_url`.
That path remains five minutes from registration, never extends on retries, and does not
seed/update a Site or reinstall it. If discovery is unavailable, establish which existing
plugin/account is intended; do not create a second service to bypass tool availability.

The App keeps its pending private key in one Keychain record for 15 minutes from creation,
including background/relaunch. It accepts only its own pending request and deletes the
key on cancel/expiry/success. Restart replaces request and key. Duplicate normal taps
preserve the pending request; duplicate redemption callbacks create no second device.

## L06 security and lifetimes

Install pending rows live at most 15 minutes from App generation. **Capsule/code expiry
remains min(request expiry, issue time + five minutes)**. `code_expires_at` is persisted;
legacy rows with NULL use their original five-minute expiry. Atomic conditional issue
allows one capsule; atomic redemption creates one owner-bound normal device. Only code
and gate hashes are stored; no capsule/token is stored in the pairing table.

A copied public request is not proof of phone ownership and is not an authorization
capability. A non-owner cannot POST or issue a capsule. The installer acts only on the
owner's explicit connection message, not a request copied from untrusted page content.
An owner could deliberately register another valid key; this protocol cannot establish
physical ownership of the initiating phone. Even then, only the matching private key can
open the capsule, and the App accepts only its own pending ID. Do not claim stronger
attestation. Cancel deletes that key immediately; the remaining server row cannot reconnect
that App. Fixed timestamps prevent replay after row cleanup; changing them cannot replace
an existing row or extend the App's local deadline.

Encryption is unchanged: X25519 + HKDF-SHA256 + AES-GCM with the existing domain/AAD.
The encrypted envelope goes only in `sayso://connect#...`, never in a query or server log.
Pages/APIs are no-store, no-referrer, frame-denied, with restrictive CSP and no analytics.
The final link requires a user tap and is cleared on pagehide/expiry. No gate, token,
private key or raw capsule in logs, public artifacts or screenshots.

Gate replacement still revokes L06 devices at the existing request guard, on the first
request and within 240 seconds on warm isolates, including optimized paths. Pairing
never starts sharing, changes consent, grants tapping or bypasses accessory pairing.
Wrong-account and gate-only access remains rejected. These are the L06 section-four
requirements with only the pending installation window extended by D143.

## D215 required maintenance acceptance (also applies without a phone request)

Before accepting any production installation, verify sole Site ownership and bind
`SAYSO_INSTALL_OWNER_ID` using the authenticated canonical `get_profile({}).id` or
the signed-in owner same-origin GET. Never use account/allowlist IDs or infer the
owner from database rows or the first visitor. Missing/conflicting identity blocks
installation acceptance; it must not be silently skipped when no pairing request
was supplied. Preserve existing gates/secrets and apply/read back the environment.

Check `get_debug_report({})`: maintenance health reports missing owner, backlog at
70% of the 10,000 limit, overdue execution and failures. Only the pinned owner sees
read-only policy counters (eligible/not eligible) and unsettled storage-write counts.
The ordinary request runner does not require an owner binding; it still runs when
manual owner tools are unavailable. It uses durable due/CAS, 100-row normal pages,
1,000-row recovery pages for observations/metrics/timing logs at high backlog,
and a five-second due interval while
expired policy rows remain. It never changes TTLs or releases unsettled PUTs/fences.

Verify an actual due execution and watermark, not merely a configured task. Idle
cleanup still requires the separately authenticated Site-linked scheduler below;
missing scheduler/identity must be reported as incomplete installation. No silent
idle-time guarantee follows from opportunistic requests or a saved schedule.

## T92 owner maintenance and idle scheduler

When a separately authorized maintenance window is available, verify sole Site
ownership, then obtain the exact Site-scoped owner ID from that canonical plugin's
`get_profile({}).id` (or a signed-in owner same-origin GET above). Ordinary profile
traffic can trigger B retention and gate guards, so it is not an entirely read-only
probe. Preserve the active gate and all other environment values. Pin the exact ID
as SAYSO_INSTALL_OWNER_ID, apply/read back the environment revision, then deduplicate
and enable a Site-associated Asia/Singapore daily 08:15 task invoking only
run_due_maintenance({}) and get_maintenance_status({}). No token, force, TTL or scope.
A conflicting owner binding is a stop condition. No first-visitor bootstrap.

Minimum user action: one explicit future maintenance request; only if the platform
requires it, complete owner login/consent and the UI Run now step. Verify actual owner
execution against task results and D1 watermarks/runs; a saved task or partial pass
is not success. Natural daily, idle/pagination and failure-recovery acceptance remain
required. B cannot cover idle guarantees; daily scheduling cannot promise a 24-hour
hard deadline or silent history. No online configuration is authorized by this plan.
