import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { auth, createBoldPaymentLink, prisma } = vi.hoisted(() => ({
  auth: vi.fn(),
  createBoldPaymentLink: vi.fn(),
  prisma: {
    product: { findMany: vi.fn() },
    address: { findFirst: vi.fn(), delete: vi.fn() },
    order: { create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    $transaction: vi.fn(),
  },
}))
vi.mock("@/lib/auth", () => ({ auth }))
vi.mock("@/lib/bold", () => ({ createBoldPaymentLink }))
vi.mock("@/lib/prisma", () => ({ prisma }))
import { POST } from "@/app/api/checkout/bold/route"

const request = (body: unknown) => new NextRequest("http://localhost/api/checkout/bold", { method: "POST", body: JSON.stringify(body) })

beforeEach(() => {
  vi.clearAllMocks()
  auth.mockResolvedValue({ user: { id: "user-1" } })
  prisma.product.findMany.mockResolvedValue([{ id: "p1", name: "GPU", price: 100_000, stock: 4 }])
  prisma.address.findFirst.mockResolvedValue({ label: "Home", name: "Ada", phone: "1", address: "Street", city: "Bogota", state: "Cundinamarca", zipCode: "110111" })
  prisma.$transaction.mockImplementation(async (callback: (tx: unknown) => unknown) => callback({
    address: { create: vi.fn().mockResolvedValue({ id: "address-snapshot" }) },
    order: { create: vi.fn().mockResolvedValue({ id: "order-1", addressId: "address-snapshot" }) },
  }))
  prisma.order.update.mockResolvedValue({})
  prisma.order.delete.mockResolvedValue({})
  prisma.address.delete.mockResolvedValue({})
  createBoldPaymentLink.mockResolvedValue({ url: "https://checkout.bold.co/link", paymentLink: "LNK_PAYMENT123" })
})

describe("existing Bold payment-link fallback", () => {
  it("remains usable when the button entry point is not used", async () => {
    const response = await POST(request({ items: [{ id: "p1", quantity: 1 }] }))
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ url: "https://checkout.bold.co/link" })
    expect(createBoldPaymentLink).toHaveBeenCalledWith(expect.objectContaining({ amount: 115_000 }))
    expect(prisma.order.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "order-1" } }))
  })
})
