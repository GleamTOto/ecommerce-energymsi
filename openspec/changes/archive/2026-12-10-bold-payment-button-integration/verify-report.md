```yaml
schema: gentle-ai.verify-result/v1
evidence_revision: sha256:7400d81f4db3a5b3a9c48dfd71bfab89c71ad146def5f7b5a3b042c9a86f907b
verdict: pass
blockers: 0
critical_findings: 0
requirements: 7/7
scenarios: 13/13
test_command: npm test -- --run
test_exit_code: 0
test_output_hash: sha256:0a6c8f760f6d60f84d24d0d24a6aaed06c74f5d8c5f4f1e8420d7cc48e61d707
build_command: npm run build
build_exit_code: 0
build_output_hash: sha256:6fb04a54ca0eff180a2a35fee35a628f10e6567fa87440e7c909183148626a44
```

## Verification Report

**Change**: bold-payment-button-integration  
**Version**: N/A  
**Mode**: Standard

### Completeness
| Metric | Value |
|--------|-------|
| Tasks total | 11 |
| Tasks complete | 11 |
| Tasks incomplete | 0 |

### Build & Tests Execution
**Build**: PASSED — `npm run build` exited 0; TypeScript compiled and 44 pages were generated. Next.js emitted a workspace-root warning because `/home/cristian/pnpm-lock.yaml` and the repository `package-lock.json` are both present; this is not candidate-caused.

**Tests**: PASSED — the latest `npm test -- --run` exited 0; 5 files and 36 tests passed, 0 failed. A preceding fresh invocation exposed a candidate test-environment timing failure in the script-source assertion (35/36 passed); the immediate rerun passed, and the focused remediation command also passed 7/7 tests. This is recorded as a verification stability warning, not a blocker.

**Focused Bold lint**: PASSED — `npx eslint src/lib/bold.ts src/app/api/checkout/bold/button/route.ts src/app/api/webhook/bold/route.ts 'src/app/(shop)/checkout/success/page.tsx' src/app/api/checkout/bold/result/route.ts src/components/cart/BoldCheckoutButton.tsx test/bold-ui.test.tsx test/bold-payment-link-route.test.ts` exited 0. Output hash: `sha256:91d1a8ba98cef86a1c5b05c7f8df0bc979a58b3c9a51d50cd9697fcf564d4fa8`.

**Full lint**: FAILED — `npx eslint` exited 1 with 4 errors and 19 warnings in unrelated repository files (`prisma/seed.ts`, admin settings, and `src/components/layout/Header.tsx`; additional warnings occur elsewhere). No changed Bold file was reported, so this is unrelated repository debt rather than a candidate-caused blocker.

**Diff check**: PASSED — `git diff --check` exited 0. Output hash: `sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`.

**Coverage**: Not available; threshold: 0.

### Spec Compliance Matrix
| Requirement | Scenario | Test | Result |
|-------------|----------|------|--------|
| Server-prepared checkout | Valid authenticated cart | `test/checkout-bold-route.test.ts > requires an address and derives shipping from authoritative prices` | COMPLIANT |
| Server-prepared checkout | Invalid cart or missing address | `test/checkout-bold-route.test.ts > rejects invalid cart`; address validation test | COMPLIANT |
| Secure Bold button rendering | Button becomes available | `test/bold-ui.test.tsx > prepares the button and loads Bold's script once` | COMPLIANT |
| Secure Bold button rendering | Preparation fails | `test/bold-ui.test.tsx > shows a recoverable error without navigating when preparation fails` | COMPLIANT |
| Result and transaction reconciliation | Customer returns after payment | `test/bold-ui.test.tsx > renders an approved result only after the reference is verified` | COMPLIANT |
| Result and transaction reconciliation | Unknown or tampered result | invalid and unknown reference tests in `test/bold-ui.test.tsx` | COMPLIANT |
| Idempotent webhook processing | Verified approval | `test/bold-webhook.test.ts > confirms a verified approval and decrements stock once` | COMPLIANT |
| Idempotent webhook processing | Duplicate or invalid event | unsigned, unknown, mismatch, and duplicate webhook tests | COMPLIANT |
| Existing payment compatibility | Rollback to payment links | `test/bold-payment-link-route.test.ts > remains usable when the button entry point is not used` | COMPLIANT |
| Integer COP checkout amounts | Cart total includes shipping | authoritative shipping total test in `test/checkout-bold-route.test.ts` | COMPLIANT |
| Integer COP checkout amounts | Free shipping applies | free-shipping threshold test in `test/checkout-bold-route.test.ts` | COMPLIANT |
| Currency and amount verification | Matching approved transaction | verified approval test in `test/bold-webhook.test.ts` | COMPLIANT |
| Currency and amount verification | Mismatched transaction | currency/amount mismatch test in `test/bold-webhook.test.ts` | COMPLIANT |

**Compliance summary**: 13/13 scenarios compliant.

### Correctness (Static Evidence)
| Requirement | Status | Notes |
|------------|--------|-------|
| Server-prepared checkout | Implemented | Persisted prices, stock, address, shipping, and pending-order creation are server-controlled. |
| Secure Bold button rendering | Implemented | Secret and signature input remain server-only; documented attributes and one-script reuse are covered. |
| Result and transaction reconciliation | Implemented | Authenticated, user-scoped result lookup prevents browser status from proving approval. |
| Idempotent webhook processing | Implemented | Raw-body verification, reference/payment checks, conditional transitions, and one-time stock decrement are covered. |
| Existing payment compatibility | Implemented | Existing payment-link route has independent runtime coverage. |
| Integer COP checkout amounts | Implemented | Authoritative integer COP totals include shipping or apply free shipping at the threshold. |
| Currency and amount verification | Implemented | Exact SHA-256 signing and COP/amount validation are covered. |

### Coherence (Design)
| Decision | Followed? | Notes |
|----------|-----------|-------|
| Dedicated `/api/checkout/bold/button` boundary | Yes | Button preparation remains isolated beside the existing payment-link route. |
| Server-only signature and documented Bold attributes | Yes | Signing occurs in `src/lib/bold.ts`; the browser receives no secret. |
| Webhook-authoritative reconciliation | Yes | Result lookup verifies authenticated order state before showing approval. |
| No schema migration | No, deferred warning | Two Bold-related Prisma migrations remain, contrary to the proposal/design. This discrepancy is explicitly deferred and not modified in this verification scope. |

### Issues Found
**CRITICAL**: None.

**WARNING**:
1. The first fresh full-suite invocation failed one candidate UI assertion because the script element was not yet observable; the immediate rerun and focused suite passed. Investigate test isolation/timing before relying on the suite as fully deterministic.
2. Full repository lint fails with 4 unrelated errors and 19 warnings; focused Bold lint passes and no changed Bold file is reported.
3. The two Prisma migrations remain a known deferred design discrepancy.
4. Live Bold settlement and manual rollback cannot be verified because no provider credentials or fixture are available.
5. Build passes with the unrelated multiple-lockfile workspace-root warning.

**SUGGESTION**: Stabilize the component test's script-load synchronization so repeated fresh full-suite runs cannot observe the transient failure.

### Verdict
PASS
All 11 tasks, 7 requirements, and 13 scenarios have passing runtime coverage, and build, focused lint, and diff checks pass. Known unrelated lint/workspace warnings, unavailable live-provider verification, the deferred migration discrepancy, and one transient test timing observation remain non-blocking warnings.
