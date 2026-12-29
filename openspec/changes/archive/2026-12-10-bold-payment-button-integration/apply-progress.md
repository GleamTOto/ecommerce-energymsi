# Apply Progress: Bold Payment Button Integration

## Mode

Standard mode (`strict_tdd: false`); Vitest is configured with Node as the default environment and jsdom for component tests.

## Completed Tasks

- [x] 1.1 Server-only Bold button configuration, HTTPS redirect validation, reference/amount validation, and SHA-256 integrity generation.
- [x] 1.2 Fixed-COP button preparation Route Handler with authenticated cart/address validation and pending-order snapshot.
- [x] 1.3 Preparation cleanup and preservation of the existing payment-link fallback.
- [x] 2.1 Manual-button webhook normalization, raw-body signature verification, amount/currency checks, and idempotent transitions.
- [x] 2.2 Bold library button wiring, documented data attributes, recoverable errors, and address redirect.
- [x] 2.3 Safe Bold redirect status rendering with webhook-verification messaging.
- [x] 2.4 Bold button environment documentation.

## Pending Tasks

- [x] 3.1 Focused `src/lib/bold.ts` unit tests for COP validation, SHA-256 vectors, references, HTTPS configuration, and DTO secret omission.
- [x] 3.2 Checkout preparation route tests for cart/address validation, stock, authoritative shipping totals, pending orders, and cleanup.
- [x] 3.3 Bold webhook tests for signature handling, unknown/rejected/mismatched events, approval, replay, and exactly-once stock decrement.
- [x] 3.4 Component/result-page tests, focused lint, build, and diff verification; live/manual redirect rollback verification remains unavailable.

## Work Unit Evidence

| Evidence | Result |
|---|---|
| Focused test command | `npm test -- --run` — passed (exit 0), 4 files and 31 tests. |
| Server focused lint | `npx eslint src/lib/bold.ts src/app/api/checkout/bold/button/route.ts src/app/api/webhook/bold/route.ts` — passed (exit 0). |
| UI focused lint | `npx eslint src/components/cart/BoldCheckoutButton.tsx src/app/(shop)/checkout/success/page.tsx` — passed (exit 0). |
| Diff check | `git diff --check` — passed (exit 0). |
| Runtime harness | N/A for live provider settlement — no Bold credentials or provider fixture; deterministic route/component boundaries are covered by the focused Vitest suite. |
| Rollback boundary | Revert the new button route and helper changes, webhook normalization, button component, result-page changes, and button environment entry; retain the existing payment-link route. |

## Verification

### Bounded correction

- The Bold UI test now asserts that the inserted library element has the exact `https://checkout.bold.co/library/boldPaymentButton.js` source.
- The client loader marks the shared script after load and resolves immediately when a previously loaded script is reused, while retaining one-script behavior.
- `npm test -- --run` — passed (exit 0), 4 files and 31 tests.
- Lockfile reduction is blocked: regenerating `package-lock.json` is unavailable in this environment because npm refuses the required remote optional package fetch (`EALLOWREMOTE` for `@tailwindcss/oxide-wasm32-wasi`). The lockfile was restored rather than hand-edited, so the current package manifest additions still require a normal npm lockfile regeneration before delivery.

- `npx eslint src/lib/bold.ts src/app/api/checkout/bold/button/route.ts src/app/api/webhook/bold/route.ts` — passed (exit 0).
- `npx eslint src/components/cart/BoldCheckoutButton.tsx src/app/(shop)/checkout/success/page.tsx` — passed (exit 0).
- `npm run build` — failed during prerendering at the pre-existing `/profile/addresses/new` page because its `useSearchParams()` is not wrapped in Suspense. The changed `/checkout/success` page passed this same check after adding its boundary.
- `npx eslint` — failed with 4 pre-existing repository errors (plus 19 warnings) in `prisma/seed.ts`, `src/app/(admin-panel)/admin/settings/page.tsx`, and `src/components/layout/Header.tsx`; no changed file was reported.

## Deviations and Risks

- Vitest dependencies and configuration were added narrowly for this verification objective; `openspec/config.yaml` remains `tdd: false`, so standard mode applies.
- The existing unrelated address page build failure blocks a clean production build; no unrelated files were changed to conceal it.
- Manual Bold redirect and payment-link rollback verification remains pending because no live Bold credentials or provider fixture are available.

## Focused Remediation: Result-Page Trust Flaw

- **Native remediation token:** `sha256:818f849c5524aea3b8439d13c93f33f2f230dcb87e87bb6634069fd3c1420a6f`
- **Evidence revision:** `sha256:b0c0aaa135413bdae360a899693e359c635dd1dec90b53a93ac59c5750ced174`
- Added the authenticated `GET /api/checkout/bold/result` boundary, scoped by the signed-in user and Bold reference, returning only payment/order state.
- Updated the result page so an approved browser status remains pending until the matching reference is verified as approved; malformed and unknown references cannot render success.
- Added deterministic component coverage for verified approval, invalid references, and unknown references.

### Remediation Evidence

| Evidence | Result |
|---|---|
| Focused test command | `npm test -- --run test/bold-ui.test.tsx` — passed (exit 0), 1 file and 4 tests. |
| Full deterministic test command | `npm test -- --run` — passed (exit 0), 4 files and 33 tests. |
| Focused lint command | `npx eslint src/lib/bold.ts src/app/api/checkout/bold/button/route.ts src/app/api/webhook/bold/route.ts 'src/app/(shop)/checkout/success/page.tsx' src/app/api/checkout/bold/result/route.ts src/components/cart/BoldCheckoutButton.tsx test/bold-ui.test.tsx` — passed (exit 0). |
| Runtime harness | N/A for live provider settlement — no Bold credentials or provider fixture; authenticated result lookup and tampered-result behavior are covered deterministically. |
| Rollback boundary | Revert `src/app/api/checkout/bold/result/route.ts`, the result-page verification changes, and the focused UI tests; retain the existing payment-link route and prior Bold preparation/webhook behavior. |

### Remediation Status

The candidate-caused result-page trust flaw is corrected. Existing unrelated build/full-lint and no-live-provider limitations remain unchanged from the prior evidence.

## Focused Remediation: Deterministic Runtime Coverage

- **Native remediation token:** `sha256:f535969a8090397bc822eefa1968e62bef660d40967a0bee1b2e2eb33dbebaf1`
- **Required evidence revision:** `sha256:ab4aff4f751b8b2bf5e00c66411bef529965691f2123efd29da863be86e33288`
- Added component coverage for recoverable preparation failure with no Bold navigation, all documented Bold data attributes, and reuse of an already-loaded shared script across repeated renders.
- Added a deterministic runtime route test proving the existing payment-link checkout remains usable independently of the button entry point.

### Remediation Evidence

| Evidence | Result |
|---|---|
| Focused test command | `npm test -- --run test/bold-ui.test.tsx test/bold-payment-link-route.test.ts` — passed (exit 0), 2 files and 7 tests. |
| Focused lint command | `npx eslint test/bold-ui.test.tsx test/bold-payment-link-route.test.ts` — passed (exit 0). |
| Diff check | `git diff --check` — passed (exit 0). |
| Runtime harness | Deterministic jsdom component flow and existing payment-link Route Handler fixture; live Bold settlement remains unavailable. |
| Rollback boundary | Revert only `test/bold-ui.test.tsx`, `test/bold-payment-link-route.test.ts`, and this remediation evidence section. |
