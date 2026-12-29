# Archive Report: Bold Payment Button Integration

## Status

Archived successfully on 2026-12-10.

## Final Verification

- Evidence revision: `sha256:7400d81f4db3a5b3a9c48dfd71bfab89c71ad146def5f7b5a3b042c9a86f907b`
- Requirements: 7/7 passed
- Scenarios: 13/13 passed
- Deterministic tests: 36/36 passed
- Build: passed; 44 pages generated
- Focused Bold lint: passed
- `git diff --check`: passed
- Full repository lint: 4 unrelated errors and 19 warnings remain

## Task Completion

All 11 implementation tasks were checked complete in the persisted `tasks.md` artifact. The archived task artifact contains no unchecked implementation tasks.

## Specs Synced

- `openspec/specs/cop-currency.md`: updated with the Bold fixed-amount COP requirements using the native `gentle-ai sdd-archive-compose` command.
- `openspec/specs/bold-payment-button/spec.md`: created by mechanical copy from the completed delta spec.

The existing COP requirements were preserved. Two Prisma migrations remain a known deferred design discrepancy and were not modified during archive.

## Archive Contents

The completed change was moved to `openspec/changes/archive/2026-12-10-bold-payment-button-integration/` and contains the proposal, exploration, specs, design, tasks, apply progress, verify report, and this archive report.

## Mechanical Readback

The new-spec copy readback used `diff -r` and produced no output.

The pre-move snapshot versus archived-folder readback used `diff -r` and produced no output. The active change directory is absent.

The `git mv` attempt reported that the untracked source directory was empty from Git's perspective; the prescribed plain `mv` fallback was used after an empty snapshot-versus-source `diff -r` readback. The final archived tree matched the pre-move snapshot exactly.

## Known Non-Blocking Risks

- One transient UI timing failure occurred in an earlier test invocation; the latest full deterministic run passed 36/36.
- Full repository lint remains failing only in unrelated files.
- Live Bold settlement and manual rollback could not be verified without provider credentials or a fixture.
- The workspace-root warning from multiple lockfiles remains non-candidate-caused.
