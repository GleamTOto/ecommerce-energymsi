# Tasks: Bold Payment Button Integration

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | 320–390 authored lines |
| 400-line budget risk | Medium |
| Chained PRs recommended | No |
| Suggested split | Single PR: server preparation/reconciliation, UI, and tests together |
| Delivery strategy | ask-on-risk |
| Chain strategy | pending |

Decision needed before apply: No
Chained PRs recommended: No
Chain strategy: pending
400-line budget risk: Medium

### Suggested Work Units

| Unit | Goal | Likely PR | Focused test command | Runtime harness | Rollback boundary |
|------|------|-----------|----------------------|-----------------|-------------------|
| 1 | Server-side fixed COP preparation and Bold reconciliation | PR 1 | `npx eslint src/lib/bold.ts src/app/api/checkout/bold/button/route.ts src/app/api/webhook/bold/route.ts` | Signed webhook fixture plus prepared-cart request; no live Bold credentials | Revert the new button route and Bold helper/reconciliation changes; retain existing payment-link route |
| 2 | Button rendering, result states, configuration, and regression coverage | PR 1 | `npx eslint src/components/cart/BoldCheckoutButton.tsx src/app/(shop)/checkout/success/page.tsx` | Manual checkout redirect with configured HTTPS result URL; N/A for provider settlement | Disable the button entry point and revert result-page/config changes; existing payment links remain usable |

## Phase 1: Server Foundation

- [x] 1.1 Extend `src/lib/bold.ts` with server-only fixed-button configuration, strict HTTPS result-URL validation, unique reference validation, and SHA-256 `{reference}{amount}COP{secret}` generation; preserve HMAC helpers.
- [x] 1.2 Create `src/app/api/checkout/bold/button/route.ts` as a Route Handler accepting only item IDs/quantities; authenticate, validate stock/address, derive integer COP subtotal/shipping/total from persisted data, snapshot a `PENDING` order, and return only the `BoldButtonData` contract.
- [x] 1.3 Ensure preparation failure removes only the new pending order/address snapshot, never returns secret/signature input, and leaves `src/app/api/checkout/bold/route.ts` available as rollback fallback; do not add schema migrations.

## Phase 2: Reconciliation and UI Wiring

- [x] 2.1 Extend `src/app/api/webhook/bold/route.ts` to normalize manual-button payloads, verify the raw-body signature, match reference/payment ID, require safe integer COP amount equality, and conditionally transition approval/rejection with one atomic inventory decrement.
- [x] 2.2 Update `src/components/cart/BoldCheckoutButton.tsx` to call the new preparation route, load `https://checkout.bold.co/library/boldPaymentButton.js` once, render documented `data-*` attributes, handle recoverable failures, and redirect to the dedicated address page when required.
- [x] 2.3 Update `src/app/(shop)/checkout/success/page.tsx` to safely parse Bold query parameters and display approved, rejected, abandoned, pending, or invalid-amount states without treating browser status as proof or exposing order data.
- [x] 2.4 Update `.env.example` with `BOLD_IDENTITY_KEY`, `BOLD_SECRET_KEY`, HTTPS button result URL, and existing webhook settings; keep secrets server-only and document https://developers.bold.co/pagos-en-linea/boton-de-pagos/integracion-manual/integracion-manual.

## Phase 3: Verification

- [x] 3.1 Add focused tests for `src/lib/bold.ts` covering COP integer/safe-value validation, exact SHA-256 vector, malformed references, HTTPS URL enforcement, and secret omission from DTOs.
- [x] 3.2 Add route tests for `src/app/api/checkout/bold/button/route.ts` covering invalid/empty/out-of-stock carts, missing address, authoritative shipping/free-shipping totals, pending-order creation, and cleanup on provider setup failure.
- [x] 3.3 Add webhook tests for `src/app/api/webhook/bold/route.ts` covering unsigned/replayed/duplicate events, unknown references, rejected payments, non-COP/fractional/mismatched amounts, verified approval, and exactly-once stock decrement.
- [x] 3.4 Add component/result-page tests for `src/components/cart/BoldCheckoutButton.tsx` and `src/app/(shop)/checkout/success/page.tsx`; run `npx eslint` and `npm run build`, then manually verify redirect and payment-link rollback.

### Verification note

Vitest is configured with Node as the default environment and jsdom only for the React component suite. Manual Bold verification remains unavailable because no live provider credentials or provider fixture are available.

### Bounded correction evidence

The focused UI test asserts the exact Bold library script source and the loader handles reuse of an already-loaded shared script. Lockfile reduction remains blocked by the environment's npm `EALLOWREMOTE` refusal for a required remote optional package; no manual lockfile surgery was applied.
