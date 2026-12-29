# Guest Bold checkout
Branch: master
Delivery: local implementation first; publish only with explicit authorization
Test runner: npm test -- --run

## Specs

### S1 — Guest payment
User decision: "prefiero la opcion 2"
The Bold payment button must support real payment for visitors without requiring account authentication.
Acceptance: guest checkout collects the required buyer/shipping data, creates a pending Bold order securely, and preserves server-side product price, stock, amount, and signature validation.
Checks: focused route/UI tests, full test suite, production build.

## Tasks
- T1 [S1] inline — Add guest checkout data contract and persistence support; status: complete; commit: 7ff76e6
- T2 [S1] inline — Collect guest shipping data and prepare Bold button for authenticated and guest carts; status: pending; commit: —
- T3 [S1] inline — Verify webhook/result behavior and regression coverage; status: complete; commit: 7ff76e6

## Log
L1: "Vale ya entendi el problema solo sale para el usuario registrado, debe aparecer para todos"
L2: "prefiero la opcion 2"
L3: Guest checkout now stores guest order/contact data, uses a private return token, and exposes a dedicated /checkout/guest form.
L4: Temporary product decision: skip collecting guest details before Bold; allow authenticated and guest users to proceed directly to Bold. Keep the detailed prefill flow pending for a later iteration.
