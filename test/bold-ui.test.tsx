/* @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const push = vi.fn()
const fetchMock = vi.fn()
const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }))
vi.stubGlobal("fetch", fetchMock)
let resultQuery = "bold-tx-status=approved&bold-order-id=LNK_VALID1234"
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), useSearchParams: () => new URLSearchParams(resultQuery) }))
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "user-1" } }, status: "authenticated" }) }))
vi.mock("@/stores/cart-store", () => ({ useCartStore: (selector: (state: unknown) => unknown) => selector({ items: [{ product: { id: "p1" }, quantity: 1 }] }) }))
vi.mock("sonner", () => ({ toast: { error: toastError } }))
vi.mock("@/components/ui/button", () => ({ Button: (props: { children: React.ReactNode; asChild?: boolean }) => { const { children, asChild, ...rest } = props; void asChild; return <button {...rest}>{children}</button> } }))
import { BoldCheckoutButton } from "@/components/cart/BoldCheckoutButton"
import CheckoutSuccessPage from "@/app/(shop)/checkout/success/page"

  beforeEach(() => { resultQuery = "bold-tx-status=approved&bold-order-id=LNK_VALID1234"; cleanup(); vi.clearAllMocks(); document.head.innerHTML = ""; fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ orderId: "LNK_ABC12345", amount: 1000, currency: "COP", identityKey: "identity", integritySignature: "sig", redirectionUrl: "https://shop.example/result", customerData: { email: "ada@example.com", fullName: "Ada Lovelace", phone: "3001234567", dialCode: "+57" }, billingAddress: { address: "Calle 1 # 2-3", zipCode: "110111", city: "Bogota", state: "Cundinamarca", country: "CO" } }) }) })
describe("Bold UI", () => {
  it("prepares the button and loads Bold's script once", async () => {
    render(<BoldCheckoutButton />)
    await waitFor(() => expect(document.querySelector("script[data-bold-button]")).toBeInTheDocument())
    const button = document.querySelector<HTMLScriptElement>("script[data-bold-button]")
     expect(button).toHaveAttribute("data-bold-button", "dark-M")
    expect(button).toHaveAttribute("data-order-id", "LNK_ABC12345")
    expect(button).toHaveAttribute("data-amount", "1000")
    expect(button).toHaveAttribute("data-currency", "COP")
    expect(button).toHaveAttribute("data-api-key", "identity")
    expect(button).toHaveAttribute("data-integrity-signature", "sig")
    expect(button).toHaveAttribute("data-redirection-url", "https://shop.example/result")
    expect(button).toHaveAttribute("data-customer-data", JSON.stringify({ email: "ada@example.com", fullName: "Ada Lovelace", phone: "3001234567", dialCode: "+57" }))
    expect(button).toHaveAttribute("data-billing-address", JSON.stringify({ address: "Calle 1 # 2-3", zipCode: "110111", city: "Bogota", state: "Cundinamarca", country: "CO" }))
    expect(document.querySelector('script[data-bold-library="true"]')).toHaveAttribute("src", "https://checkout.bold.co/library/boldPaymentButton.js")
  })
  it("shows a recoverable error without navigating when preparation fails", async () => {
    fetchMock.mockRejectedValueOnce(new Error("Preparation failed"))
    render(<BoldCheckoutButton />)
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Preparation failed"))
    expect(push).not.toHaveBeenCalled()
      expect(document.querySelector("script[data-bold-button]")).not.toBeInTheDocument()
  })
  it("renders an approved result only after the reference is verified", async () => {
    fetchMock.mockImplementation((input: string) => input.startsWith("/api/checkout/bold/result")
      ? Promise.resolve({ ok: true, json: async () => ({ paymentStatus: "APPROVED" }) })
      : Promise.resolve({ ok: true, status: 200, json: async () => ({ orderId: "LNK_ABC12345", amount: 1000, currency: "COP", identityKey: "identity", integritySignature: "sig", redirectionUrl: "https://shop.example/result" }) }))
    render(<CheckoutSuccessPage />)
    await waitFor(() => expect(screen.getByText("Pago recibido")).toBeInTheDocument())
    expect(screen.getByText(/confirmación final depende del webhook/i)).toBeInTheDocument()
  })

  it("does not show success for an invalid reference", () => {
    resultQuery = "bold-tx-status=approved&bold-order-id=not-valid"
    render(<CheckoutSuccessPage />)
    expect(screen.queryByText("Pago recibido")).not.toBeInTheDocument()
    expect(screen.getByText(/no pudimos validar/i)).toBeInTheDocument()
  })

  it("does not show success for an unknown reference", async () => {
    resultQuery = "bold-tx-status=approved&bold-order-id=LNK_UNKNOWN1234"
    fetchMock.mockResolvedValue({ ok: false, status: 404 })
    render(<CheckoutSuccessPage />)
    await waitFor(() => expect(screen.queryByText("Pago recibido")).not.toBeInTheDocument())
    expect(screen.getByText("Pago pendiente de verificación")).toBeInTheDocument()
  })
})
