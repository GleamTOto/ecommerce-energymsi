import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { auth, prisma, getBoldButtonConfiguration, createBoldIntegritySignature, createGuestAccessToken, hashGuestAccessToken } = vi.hoisted(() => ({
  auth: vi.fn(),
  prisma: { product: { findMany: vi.fn() }, address: { findFirst: vi.fn(), delete: vi.fn() }, order: { delete: vi.fn() }, $transaction: vi.fn() },
  getBoldButtonConfiguration: vi.fn(() => ({ identityKey: "identity", redirectionUrl: "https://shop.example/result" })),
  createBoldIntegritySignature: vi.fn(() => "signature"),
  createGuestAccessToken: vi.fn(() => "a".repeat(64)),
  hashGuestAccessToken: vi.fn(() => "hashed-guest-token"),
}))
vi.mock("@/lib/auth", () => ({ auth }))
vi.mock("@/lib/prisma", () => ({ prisma }))
vi.mock("@/lib/bold", () => ({ getBoldButtonConfiguration, createBoldIntegritySignature, createGuestAccessToken, hashGuestAccessToken }))
import { POST } from "@/app/api/checkout/bold/button/route"

const request = (body: unknown) => new NextRequest("http://localhost/api/checkout/bold/button", { method: "POST", body: JSON.stringify(body) })
beforeEach(() => {
  vi.clearAllMocks()
  auth.mockResolvedValue({ user: { id: "user-1" } })
  prisma.product.findMany.mockResolvedValue([{ id: "p1", name: "GPU", price: 100_000, stock: 4 }])
  prisma.address.findFirst.mockResolvedValue({ label: "Home", name: "Ada", phone: "1", address: "Street", city: "Bogota", state: "Cundinamarca", zipCode: "110111" })
  prisma.order.delete.mockResolvedValue({})
  prisma.address.delete.mockResolvedValue({})
  prisma.$transaction.mockImplementation(async (callback: (tx: unknown) => unknown) => callback({ address: { create: vi.fn().mockResolvedValue({ id: "address-snapshot" }) }, order: { create: vi.fn().mockResolvedValue({ id: "order-1" }) } }))
})

describe("Bold preparation route", () => {
  it.each([{}, { items: [] }, { items: [{ id: "p1", quantity: 0 }] }])("rejects invalid cart %j", async (body) => expect((await POST(request(body))).status).toBe(400))
  it("rejects unavailable and out-of-stock products", async () => {
    prisma.product.findMany.mockResolvedValueOnce([])
    expect((await POST(request({ items: [{ id: "p1", quantity: 1 }] }))).status).toBe(409)
    prisma.product.findMany.mockResolvedValueOnce([{ id: "p1", name: "GPU", price: 100_000, stock: 0 }])
    expect((await POST(request({ items: [{ id: "p1", quantity: 1 }] }))).status).toBe(409)
  })
  it("allows checkout without an address and derives shipping from authoritative prices", async () => {
    prisma.address.findFirst.mockResolvedValueOnce(null)
    expect((await POST(request({ items: [{ id: "p1", quantity: 1 }] }))).status).toBe(200)
    const response = await POST(request({ items: [{ id: "p1", quantity: 1 }], total: 1 }))
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ amount: 115_000, currency: "COP" })
  })
  it("uses free shipping at the threshold and creates a pending order", async () => {
    prisma.product.findMany.mockResolvedValue([{ id: "p1", name: "GPU", price: 200_000, stock: 4 }])
    expect((await POST(request({ items: [{ id: "p1", quantity: 1 }] }))).status).toBe(200)
    expect(prisma.$transaction).toHaveBeenCalledOnce()
  })
  it("prepares a guest payment with a private return token", async () => {
    auth.mockResolvedValueOnce(null)
    const response = await POST(request({
      items: [{ id: "p1", quantity: 1 }],
      guest: {
        name: "Ada Lovelace",
        email: "ada@example.com",
        phone: "3001234567",
        address: "Calle 1 # 2-3",
        city: "Bogota",
        state: "Cundinamarca",
        zipCode: "110111",
      },
    }))
    expect(response.status).toBe(200)
    expect((await response.json()).redirectionUrl).toContain("guest-token=")
    expect(hashGuestAccessToken).toHaveBeenCalledWith("a".repeat(64))
  })
  it("cleans up the pending order when provider configuration fails", async () => {
    getBoldButtonConfiguration.mockImplementationOnce(() => { throw new Error("missing") })
    expect((await POST(request({ items: [{ id: "p1", quantity: 1 }] }))).status).toBe(502)
    expect(prisma.order.delete).toHaveBeenCalledWith({ where: { id: "order-1" } })
    expect(prisma.address.delete).toHaveBeenCalledWith({ where: { id: "address-snapshot" } })
  })
})
