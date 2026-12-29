# COP Currency Specification

## Purpose

Define the currency and amount invariants shared by checkout and Bold's fixed-amount payment button.

## Requirements

### Requirement: Integer COP checkout amounts

The system MUST represent product prices, shipping, subtotal, total, Bold amount, and persisted payment amount as positive safe integers in Colombian pesos (COP), with shipping included in the amount presented to Bold. It MUST calculate these values from authoritative persisted prices and MUST NOT accept a browser-provided total.

#### Scenario: Cart total includes shipping

- GIVEN a valid cart is below the free-shipping threshold
- WHEN the server prepares Bold checkout
- THEN the Bold amount equals the authoritative subtotal plus standard shipping
- AND the currency is exactly `COP`

#### Scenario: Free shipping applies

- GIVEN a valid cart reaches the configured free-shipping threshold
- WHEN the server prepares Bold checkout
- THEN the Bold amount equals the authoritative subtotal
- AND no fractional or alternate-currency amount is emitted

### Requirement: Currency and amount verification

The system MUST reject a payment result or webhook whose currency is not COP, whose amount is non-integer or unsafe, or whose amount differs from the pending order total. The integrity signature MUST use the exact concatenation `{orderId}{amount}{currency}{secret}` and SHA-256, with the secret remaining server-only.

#### Scenario: Matching approved transaction

- GIVEN a pending order stores an integer COP total
- WHEN a verified Bold approval reports the same integer amount and currency
- THEN the transaction may advance the order to approved/confirmed state

#### Scenario: Mismatched transaction

- GIVEN Bold reports a different amount, fractional value, or non-COP currency
- WHEN the server processes the event
- THEN it rejects the event and leaves the order unpaid
