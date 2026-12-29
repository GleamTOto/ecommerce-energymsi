import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it } from "vitest"
import { createBoldIntegritySignature, getBoldButtonConfiguration, validateBoldAmount, validateBoldReference } from "@/lib/bold"

beforeEach(() => {
  delete process.env.BOLD_ENVIRONMENT
  delete process.env.BOLD_TEST_IDENTITY_KEY
  delete process.env.BOLD_TEST_IDENTITY_SECRET_KEY
  process.env.BOLD_SECRET_KEY = "test-secret"
  process.env.BOLD_IDENTITY_KEY = "identity-key"
  process.env.BOLD_BUTTON_REDIRECTION_URL = "https://shop.example/checkout/success"
})

describe("Bold button primitives", () => {
  it.each([1_000, 200_000, Number.MAX_SAFE_INTEGER])("accepts safe COP integer %s", (amount) => expect(validateBoldAmount(amount)).toBe(true))
  it.each([0, 999, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, "1000", NaN])("rejects unsafe amount %s", (amount) => expect(validateBoldAmount(amount)).toBe(false))
  it("matches the exact SHA-256 concatenation vector", () => {
    expect(createBoldIntegritySignature("LNK_ABC12345", 15_000)).toBe(createHash("sha256").update("LNK_ABC12345" + "15000" + "COP" + "test-secret", "utf8").digest("hex"))
  })
  it.each(["bad", "LNK_short", "LNK_abc!2345", 123, "LNK_ABC12345" + "x".repeat(61)])("rejects malformed reference %s", (reference) => expect(validateBoldReference(reference)).toBe(false))
  it("requires HTTPS and omits the secret from the client DTO", () => {
    expect(getBoldButtonConfiguration()).toEqual({ identityKey: "identity-key", redirectionUrl: "https://shop.example/checkout/success" })
    expect(JSON.stringify({ orderId: "LNK_ABC12345", amount: 1000, ...getBoldButtonConfiguration() })).not.toContain("test-secret")
    process.env.BOLD_BUTTON_REDIRECTION_URL = "http://shop.example/checkout/success"
    expect(() => getBoldButtonConfiguration()).toThrow("HTTPS")
  })
  it("uses the explicitly selected test keys", () => {
    process.env.BOLD_ENVIRONMENT = "test"
    process.env.BOLD_TEST_IDENTITY_KEY = "sandbox-identity"
    process.env.BOLD_TEST_IDENTITY_SECRET_KEY = "sandbox-secret"
    expect(getBoldButtonConfiguration()).toMatchObject({ identityKey: "sandbox-identity" })
    expect(createBoldIntegritySignature("LNK_ABC12345", 1_000)).toBe(
      createHash("sha256").update("LNK_ABC123451000COPsandbox-secret", "utf8").digest("hex"),
    )
  })
})
