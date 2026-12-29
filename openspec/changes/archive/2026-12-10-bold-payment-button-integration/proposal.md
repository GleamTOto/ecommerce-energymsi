# Proposal: Bold Payment Button Integration

## Intent

Integrate Bold's payment button into EnergyMSI checkout so customers can pay cart totals in COP with tracked order status. Keep the secret key server-side and follow Bold's identity-key, signature, redirect, and status requirements.

## Scope

### In Scope
- Render Bold's button after a server-prepared transaction.
- Validate the cart, create a pending order, generate a unique reference and SHA-256 signature, and return safe button data.
- Add payment-result handling and webhook/status processing for approved, rejected, abandoned, and invalid-amount transactions.
- Reuse existing COP pricing, shipping, order, and webhook conventions.

### Out of Scope
- Replacing Stripe or redesigning the cart and checkout experience.
- Exposing the Bold secret key or computing signatures in the browser.
- Admin reporting, refunds, subscriptions, or new schema work.

## Capabilities

### New Capabilities
- `bold-payment-button`: Button rendering, secure initialization, redirect handling, and payment reconciliation.

### Modified Capabilities
- `cop-currency`: Bold checkout amounts and currency remain integer COP values, including shipping.

## Approach

Use checkout/order and webhook foundations. A server endpoint derives totals from persisted prices, creates a pending order, and returns Bold data attributes. A client component loads Bold's library once. The server generates `{orderId}{amount}{currency}{secret}` SHA-256 data, validates transactions, and makes webhook processing idempotent. Preserve payment links until verification.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/components/cart` and cart route | Modified | Render the button and states. |
| `src/app/api/checkout/bold` and `src/lib/bold.ts` | Modified | Prepare button attributes and signatures. |
| Checkout payment-result route | New/Modified | Consume redirect parameters and show status. |
| `src/app/api/webhook/bold/route.ts` | Modified | Reconcile button transactions idempotently. |
| Environment configuration | Modified | Require Bold keys and HTTPS redirects. |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Secret or client totals are exposed | High | Server-only signatures and authoritative totals. |
| Duplicate references or replayed webhooks alter orders | Med | Unique references, checks, and conditional updates. |
| Bold script conflicts with React lifecycle | Med | Load once in an isolated client component. |

## Rollback Plan

Disable the button entry point and revert its preparation/result changes; retain the existing payment-link route and webhook. No schema migration should be required.

## Dependencies

- Bold keys, HTTPS redirect URL, and webhook endpoint.
- https://developers.bold.co/pagos-en-linea/boton-de-pagos/integracion-manual/integracion-manual

## Success Criteria

- [ ] Authenticated users can open Bold checkout from a valid cart with an authoritative COP amount.
- [ ] No secret reaches the browser; signatures match Bold's SHA-256 concatenation.
- [ ] Redirect and webhook flows preserve order state and reject invalid or duplicate transactions.
- [ ] Existing payment-link behavior remains usable during rollback.
