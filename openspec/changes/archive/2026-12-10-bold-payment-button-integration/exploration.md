# Exploration: Bold Payment Button Integration

## Current State

The repository is already on `feat/bold-payment-links` with substantial uncommitted Bold work. The existing checkout renders `BoldCheckoutButton` from `CartSummary`, keeps a manual QR alternative, and retains the older `/api/checkout/bold` payment-link flow. A new `/api/checkout/bold/button` route derives product prices, stock, shipping, and totals server-side, snapshots a pending order, and returns identity key, reference, COP amount, integrity signature, and HTTPS redirect data. The Bold webhook validates the raw-body signature and conditionally confirms or cancels pending orders.

The OpenSpec change already contains proposal, design, spec, tasks, and apply-progress artifacts; exploration was missing. The implementation and tests appear to be an in-progress application of those artifacts rather than a greenfield request. The worktree also contains unrelated package-lock, package manifest, profile-address, and existing payment-link changes, so they must be preserved.

### Verified provider facts

- Bold's manual fixed-amount integration loads `https://checkout.bold.co/library/boldPaymentButton.js` and documents a `<script data-bold-button ...>` element with `data-order-id`, `data-currency`, `data-amount`, `data-api-key`, `data-integrity-signature`, and `data-redirection-url`.
- The integrity value is SHA-256 over the exact UTF-8 concatenation `{orderId}{amount}{currency}{secret}`; the secret must remain server-side.
- Bold appends `bold-order-id` and `bold-tx-status` to the redirect URL, but the redirect status may not be final; the merchant must manage order state and obtain authoritative transaction status.
- Fixed amounts must be integer values, and the documentation states a minimum of COP 1,000 plus merchant-specific limits.
- Bold's supplied sandbox reference is for API Integrations and requires a Bold account and linked SmartPro terminal; it is not, by itself, a complete manual payment-button fixture.

## Affected Areas

- `src/components/cart/CartSummary.tsx` — mounts the Bold button and manual QR fallback in the cart summary.
- `src/components/cart/BoldCheckoutButton.tsx` — client preparation request, Bold library loading, and provider button attributes; current markup uses a `div`, while official documentation specifies a `script` element.
- `src/app/api/checkout/bold/button/route.ts` — server authority for cart validation, pricing, shipping, address selection, pending-order creation, and safe DTO generation.
- `src/lib/bold.ts` — Bold configuration, HTTPS validation, reference/amount validation, SHA-256 integrity generation, payment-link API, and webhook signature verification.
- `src/app/api/webhook/bold/route.ts` — signature verification, payload normalization, amount/currency checks, idempotent order transitions, and stock decrement.
- `src/app/(shop)/checkout/success/page.tsx` — informational redirect-result states; it must not treat browser status as payment confirmation.
- `prisma/schema.prisma` and `prisma/migrations/20261109000000_add_bold_payment_fields/` — Bold payment metadata and unique identifiers are already present despite the earlier proposal saying no schema work.
- `.env.example` and `README.md` — identity/secret, redirect/webhook, sandbox/production, and rollback documentation.
- `test/bold.test.ts`, `test/checkout-bold-route.test.ts`, `test/bold-webhook.test.ts`, and `test/bold-ui.test.tsx` — deterministic helper, route, webhook, and UI coverage; live provider settlement remains unverified.
- `openspec/changes/bold-payment-button-integration/*` — authoritative change context; existing proposal/design/spec/tasks should be reconciled with the implementation before further phases.

## Approaches

1. **Repair and complete the existing button implementation** — keep the isolated button route and payment-link fallback, then align the rendered element and validation with Bold's documented contract.
   - Pros: preserves current server-side security boundary, pending-order lifecycle, rollback path, tests, and existing uncommitted work.
   - Cons: requires careful correction of provider markup and contract edge cases; existing migrations and lockfile changes need explicit review.
   - Effort: Medium

2. **Revert to payment links and start the button integration from a clean baseline** — remove or shelve current button work, then design a smaller manual integration.
   - Pros: reduces ambiguity between the proposal and the current implementation.
   - Cons: discards substantial tested work, risks losing fixes already made to webhook and persistence behavior, and conflicts with the user's request to inspect and preserve current Bold-related changes.
   - Effort: High

## Recommendation

Proceed with Approach 1. Treat the current branch as an implementation candidate requiring contract reconciliation, not as proof that the change is complete. First correct or verify that Bold's library recognizes the button: the official example is a `<script>` element, whereas the current component creates a `<div data-bold-button="true">`. Next enforce the documented fixed-amount minimum (COP 1,000) and the provider's reference constraints, verify the actual webhook fixture/signature/payload for the manual button, and reconcile the OpenSpec statement that no migration is required with the tracked schema migrations. Keep the existing payment-link route as the rollback path and do not touch unrelated worktree changes.

## Risks

- **High:** The `div`-based button markup may not be recognized by Bold's library, preventing the payment button from rendering or initializing even though the script source is correct.
- **High:** The current amount validator accepts positive integers below Bold's documented COP 1,000 minimum; provider rejection and order cleanup behavior need explicit coverage.
- **High:** Webhook normalization is based on assumptions about manual-button payload shapes. The supplied sandbox documentation concerns API Integrations and does not verify the manual-button webhook contract.
- **Medium:** The change's design/proposal says no schema migration is required, but the worktree includes two Bold schema migrations and unique fields. Deployment ordering and rollback must account for them.
- **Medium:** `npm run build` is blocked by the pre-existing `/profile/addresses/new` Suspense issue; full `npx eslint` also reports unrelated repository errors. Focused tests/lint passing does not establish production readiness.
- **Medium:** `package-lock.json` has very large uncommitted churn and documented remote optional-package regeneration constraints; it should not be mixed into a focused payment review without confirmation.
- **Medium:** No live Bold credentials or provider fixture are available, so redirect rendering, sandbox behavior, webhook delivery, and payment-link rollback remain unverified.

## Ready for Proposal

Yes, but the proposal already exists and should be treated as a continuation artifact. The next phase should reconcile the proposal/design/spec with the current implementation and decide whether the migration and manual QR changes are part of this named change. Before implementation is considered complete, obtain a manual-button webhook fixture and confirm the production HTTPS redirect and Bold environment credentials. CodeGraph initialization was attempted but unavailable because the `codegraph` executable is not installed; the findings above therefore use direct repository inspection after that failed initialization.
