import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto"

const BOLD_API_URL = "https://integrations.api.bold.co/online/link/v1"
const BOLD_CHECKOUT_ORIGIN = "https://checkout.bold.co"
const REQUEST_TIMEOUT_MS = 8_000

export interface BoldLinkInput {
  amount: number
  reference: string
  description: string
  callbackUrl: string
  paymentMethods?: string[]
}

export interface BoldPaymentLinkResponse {
  url: string
  paymentLink: string
}

export class BoldConfigurationError extends Error {}

export type BoldButtonData = {
  orderId: string
  amount: number
  currency: "COP"
  identityKey: string
  integritySignature: string
  redirectionUrl: string
  customerData?: {
    email: string
    fullName: string
    phone: string
    dialCode: "+57"
  }
  billingAddress?: {
    address: string
    zipCode: string
    city: string
    state: string
    country: "CO"
  }
}

export type GuestCheckoutDetails = {
  name: string
  email: string
  phone: string
  address: string
  city: string
  state: string
  zipCode: string
}

export function createGuestAccessToken() {
  return randomBytes(32).toString("hex")
}

export function hashGuestAccessToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex")
}

function requiredEnv(name: string) {
  const value = process.env[name]?.trim()
  if (!value) throw new BoldConfigurationError(`Missing ${name}`)
  return value
}

function isTestEnvironment() {
  const environment = process.env.BOLD_ENVIRONMENT?.trim().toLowerCase()
  return environment === "test" || environment === "sandbox"
}

export function getBoldWebhookSecret() {
  return requiredEnv(isTestEnvironment() ? "BOLD_TEST_IDENTITY_SECRET_KEY" : "BOLD_SECRET_KEY")
}

function getBoldIdentityKey() {
  return requiredEnv(isTestEnvironment() ? "BOLD_TEST_IDENTITY_KEY" : "BOLD_IDENTITY_KEY")
}

export function getBoldButtonConfiguration() {
  const redirectionUrl = requiredEnv("BOLD_BUTTON_REDIRECTION_URL")
  let parsed: URL
  try {
    parsed = new URL(redirectionUrl)
  } catch {
    throw new BoldConfigurationError("Invalid button redirection URL")
  }
  if (parsed.protocol !== "https:") {
    throw new BoldConfigurationError("Button redirection URL must use HTTPS")
  }
  return { identityKey: getBoldIdentityKey(), redirectionUrl }
}

export function validateBoldReference(reference: unknown): reference is string {
  return typeof reference === "string" && /^LNK_[A-Za-z0-9_-]{8,60}$/.test(reference)
}

export function validateBoldAmount(amount: unknown): amount is number {
  return typeof amount === "number" && Number.isSafeInteger(amount) && amount >= 1_000
}

export function createBoldIntegritySignature(reference: string, amount: number) {
  if (!validateBoldReference(reference) || !validateBoldAmount(amount)) {
    throw new Error("Invalid Bold button data")
  }
  return createHash("sha256")
    .update(`${reference}${amount}COP${getBoldWebhookSecret()}`, "utf8")
    .digest("hex")
}

function getBoldCallbackUrl() {
  const value = requiredEnv("BOLD_CALLBACK_URL")
  const url = new URL(value)
  if (url.protocol !== "https:") throw new BoldConfigurationError("Invalid callback URL")
  return value
}

function validateCheckoutUrl(value: unknown): value is string {
  if (typeof value !== "string") return false
  try {
    const url = new URL(value)
    return (
      url.protocol === "https:" &&
      url.origin === BOLD_CHECKOUT_ORIGIN &&
      !url.username &&
      !url.password
    )
  } catch {
    return false
  }
}

export async function createBoldPaymentLink(input: Omit<BoldLinkInput, "callbackUrl">) {
  const identityKey = getBoldIdentityKey()
  const callbackUrl = getBoldCallbackUrl()
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(BOLD_API_URL, {
      method: "POST",
      headers: {
        Authorization: `x-api-key ${identityKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        amount_type: "CLOSE",
        amount: {
          currency: "COP",
          total_amount: input.amount,
          tip_amount: 0,
        },
        reference: input.reference,
        description: input.description,
        callback_url: callbackUrl,
        ...(input.paymentMethods ? { payment_methods: input.paymentMethods } : {}),
      }),
      signal: controller.signal,
    })

    if (!response.ok) throw new Error(`Bold API returned ${response.status}`)
    const body: unknown = await response.json()
    const payload =
      typeof body === "object" && body !== null && "payload" in body
        ? (body as { payload?: unknown }).payload
        : body
    const url =
      typeof payload === "object" && payload !== null
        ? (payload as { url?: unknown }).url
        : undefined
    const paymentLink =
      typeof payload === "object" && payload !== null
        ? (payload as { payment_link?: unknown }).payment_link
        : undefined

    if (
      !validateCheckoutUrl(url) ||
      typeof paymentLink !== "string" ||
      !/^LNK_[A-Za-z0-9_-]+$/.test(paymentLink)
    ) {
      throw new Error("Bold API returned an invalid payment link response")
    }
    return { url, paymentLink } satisfies BoldPaymentLinkResponse
  } finally {
    clearTimeout(timeout)
  }
}

export function verifyBoldSignature(rawBody: Uint8Array, signature: string) {
  const expected = createHmac("sha256", getBoldWebhookSecret())
    .update(Buffer.from(rawBody).toString("base64"))
    .digest("hex")
  const received = Buffer.from(signature, "hex")
  const expectedBytes = Buffer.from(expected, "hex")
  return received.length === expectedBytes.length && timingSafeEqual(received, expectedBytes)
}
