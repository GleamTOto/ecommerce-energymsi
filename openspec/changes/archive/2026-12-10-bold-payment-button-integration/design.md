# Design: Bold Payment Button Integration

## Technical Approach

Add a fixed-amount Bold button path beside the existing payment-link path. A route handler validates cart/address, snapshots a `PENDING` order, computes integer COP totals, and returns browser-safe attributes. A client component loads Bold's library once and mounts a `data-bold-button` script. The link route remains the fallback.

## Architecture Decisions

| Decision | Choice | Alternatives considered | Rationale |
|---|---|---|---|
| Checkout boundary | Add `/api/checkout/bold/button`; share helpers with the existing Bold route | Replace `/api/checkout/bold` in place | Isolates rollout and preserves compatibility. |
| Provider integration | Use Bold's library URL and documented `data-order-id`, `data-amount`, `data-currency`, `data-api-key`, `data-integrity-signature`, and HTTPS `data-redirection-url` attributes | Browser-generated signature; embedded checkout | The secret never leaves the server, and the manual redirect flow matches the requested documentation without introducing a modal. |
| Reconciliation | Reuse `/api/webhook/bold`, extending payload extraction for manual-button events | Trust redirect query status | Bold explicitly treats redirect status as non-final; webhook verification is authoritative. |
| Persistence | Use existing `Order` Bold fields and unique indexes; no schema migration | Add payment-event tables or new status enums | Proposal explicitly excludes schema work and current fields support reference, provider ID, amount, and currency. |

## Data Flow

```text
Cart/Zustand -> POST /api/checkout/bold/button
             -> validate products, stock, address, COP totals
             -> create PENDING Order + item/address snapshot
             -> SHA-256(reference + amount + COP + BOLD_SECRET_KEY)
             <- identity key, reference, amount, COP, signature, result URL
             -> Bold library/button -> redirect /checkout/success?bold-order-id=&bold-tx-status=
Bold webhook -> raw-body signature verification -> reference/payment/amount/COP checks
             -> conditional order claim + atomic inventory decrement
```

The result page validates query shape, scopes order lookup to the signed-in user, and renders approved, rejected, abandoned, pending, or invalid-amount messaging without marking payment successful. Browser status is informational until webhook reconciliation.

## File Changes

| File | Action | Description |
|---|---|---|
| `src/lib/bold.ts` | Modify | Add server-only fixed-button configuration, reference validation, and SHA-256 integrity generation; retain payment-link and raw webhook signature helpers. |
| `src/app/api/checkout/bold/button/route.ts` | Create | Authenticate, validate cart/address, derive totals from persisted prices, create pending order, and return a safe button DTO. |
| `src/components/cart/BoldCheckoutButton.tsx` | Modify | Prepare button data, load `https://checkout.bold.co/library/boldPaymentButton.js` once, render documented attributes, and retain recoverable fallback/error state. |
| `src/app/(shop)/checkout/success/page.tsx` | Modify | Consume Bold redirect parameters and show verified/pending outcomes safely. |
| `src/app/api/webhook/bold/route.ts` | Modify | Normalize manual-button events, verify raw-body signature, validate reference/payment ID, amount, and COP, then apply conditional idempotent transitions. |
| `.env.example` (or deployment environment) | Modify | Document identity key, secret key, HTTPS button result URL, and existing webhook/payment-link settings. |

## Interfaces / Contracts

```ts
type BoldButtonData = {
  orderId: string; amount: number; currency: "COP";
  identityKey: string; integritySignature: string; redirectionUrl: string;
}
```

The preparation endpoint accepts only `{ items: { id: string; quantity: number }[] }`; client totals, prices, status, and signatures are ignored. `BOLD_SECRET_KEY` is server-only. The button hash is SHA-256 of the exact UTF-8 concatenation `{orderId}{amount}{currency}{secret}`. Webhook authentication continues to use the existing raw-body HMAC convention and constant-time comparison.

## Order, Idempotency, Failure, and Rollback

`PENDING -> CONFIRMED/APPROVED` is the only successful transition and decrements stock transactionally after a conditional claim. Verified rejection becomes `CANCELLED/REJECTED`; abandoned, unknown, invalid, duplicate, or mismatched events cannot confirm. Unique Bold reference/payment ID plus conditional updates makes retries harmless. If preparation fails, no button data is returned; if post-order setup fails, delete only the new pending order/address snapshot. Failures never expose secrets. Disabling the entry point leaves `/api/checkout/bold` available.

## Configuration and Testing Strategy

Require `BOLD_IDENTITY_KEY`, `BOLD_SECRET_KEY`, and HTTPS `BOLD_BUTTON_REDIRECTION_URL`; reject invalid configuration server-side. Unit tests cover COP arithmetic, hash vectors, parsing, and webhook signatures. Route tests cover invalid carts, address redirects, authoritative totals, secret omission, replay, mismatches, rejection, and atomic stock decrement. Component tests verify one script load and recoverable errors. E2E/manual verification covers redirects and rollback. Run `npx eslint` and `npm run build`.

## Threat Matrix

| Boundary | Applicability | Design response | Planned RED tests |
|---|---|---|---|
| Documentation-like paths | N/A — no executable-document classification | None | None |
| Git repository selection | N/A — no Git automation | None | None |
| Commit state | N/A — no commit automation | None | None |
| Push state | N/A — no push automation | None | None |
| PR commands | N/A — no PR automation | None | None |

## Migration / Rollout

No migration required. Roll out the new button entry point behind configuration/availability; preserve the existing payment-link path as fallback. Keep the change within the 400-line review budget; if implementation forecast exceeds it, ask before applying chained slices.

## Open Questions

- [ ] Confirm the production HTTPS value and Bold webhook signature/payload fixture before implementation.
