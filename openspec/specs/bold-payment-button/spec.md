# Bold Payment Button Specification

## Purpose

Define the secure, fixed-amount Bold flow for checkout while preserving existing payment-link and webhook foundations.

## Requirements

### Requirement: Server-prepared checkout

The system MUST derive the total from persisted prices, quantities, inventory, shipping, and the user's address; client totals MUST NOT be trusted. It MUST create a pending order before exposing payment data, with a unique Bold reference, COP amount, and pending state.

#### Scenario: Valid authenticated cart

- GIVEN an authenticated user has available products and a valid shipping address
- WHEN checkout preparation is requested
- THEN the system creates one pending order using authoritative integer COP values
- AND returns only data needed by the button

#### Scenario: Invalid cart or missing address

- GIVEN the cart is empty, malformed, unavailable, out of stock, or lacks a shipping address
- WHEN checkout preparation is requested
- THEN no payable button data is returned
- AND existing validation or dedicated address-page flow is preserved

### Requirement: Secure Bold button rendering

The system MUST load Bold's library at most once and render a fixed-amount button only after server preparation. The identity key MAY reach the browser; the secret key and signature input MUST NOT. The button MUST use an HTTPS redirect URL and documented Bold attributes.

#### Scenario: Button becomes available

- GIVEN preparation succeeds for a pending order
- WHEN the checkout UI receives the response
- THEN it renders the Bold button with the matching reference, COP amount, integrity signature, identity key, and result URL
- AND repeated renders do not create duplicate library initialization

#### Scenario: Preparation fails

- GIVEN Bold configuration is missing or preparation returns an error
- WHEN the customer attempts payment
- THEN the UI shows a recoverable error and does not navigate to Bold
- AND existing payment-link checkout remains available for rollback

### Requirement: Result and transaction reconciliation

The system MUST provide a dedicated result page that accepts Bold's reference and status parameters without treating browser status as final proof. It MUST display approved, rejected, abandoned, pending, and invalid-amount outcomes, reflecting verified order state when available.

#### Scenario: Customer returns after payment

- GIVEN Bold redirects the customer with a known reference and status
- WHEN the result page loads
- THEN it displays the appropriate outcome
- AND it explains that confirmation depends on verified transaction processing

#### Scenario: Unknown or tampered result

- GIVEN parameters are missing, malformed, unknown, or contain an untrusted status
- WHEN the result page loads
- THEN it shows a safe non-success state without exposing order data
- AND it does not mark the order paid

### Requirement: Idempotent webhook processing

The webhook route MUST verify the provider signature over the raw request, validate reference or payment identity, amount, and COP currency, and apply conditional state changes so duplicates cannot change a finalized order. Approved events MUST confirm matching pending orders; rejected events MUST cancel them; invalid amounts MUST be rejected.

#### Scenario: Verified approval

- GIVEN a signed approval matches a pending order's reference, total, and COP currency
- WHEN the webhook is received
- THEN the order becomes confirmed with approved payment state
- AND inventory is decremented exactly once

#### Scenario: Duplicate or invalid event

- GIVEN an event is duplicated, unsigned, replayed, has an invalid amount, or cannot match an order
- WHEN the webhook is received
- THEN it cannot produce a second inventory decrement or payment transition
- AND it returns a safe provider-compatible response

### Requirement: Existing payment compatibility

The system MUST preserve existing payment-link behavior, webhook signature conventions, COP pricing, shipping rules, and order lifecycle semantics. Schema migration, admin reporting, refunds, subscriptions, and Stripe replacement are out of scope.

#### Scenario: Rollback to payment links

- GIVEN the button entry point is disabled
- WHEN a customer initiates payment
- THEN the existing payment-link route and webhook remain usable
