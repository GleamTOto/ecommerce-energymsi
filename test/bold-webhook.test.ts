import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { verifyBoldSignature, prisma } = vi.hoisted(() => ({
  verifyBoldSignature: vi.fn(),
  prisma: { order: { findUnique: vi.fn(), updateMany: vi.fn() }, $transaction: vi.fn() },
}))
const order = { id: "order-1", status: "PENDING", total: 115_000, items: [{ productId: "p1", quantity: 1 }] }
vi.mock("@/lib/bold", () => ({ verifyBoldSignature }))
vi.mock("@/lib/prisma", () => ({ prisma }))
import { POST } from "@/app/api/webhook/bold/route"

const payload = (event = "SALE_APPROVED", amount: unknown = 115_000, currency = "COP") => JSON.stringify({ event, reference: "LNK_ABC12345", payment_id: "pay-1", amount: { total: amount, currency } })
const request = (body: string, signature = "valid") => new NextRequest("http://localhost/api/webhook/bold", { method: "POST", body, headers: { "x-bold-signature": signature } })
beforeEach(() => {
  vi.clearAllMocks()
  order.status = "PENDING"
  verifyBoldSignature.mockReturnValue(true)
  prisma.order.findUnique.mockResolvedValue(order)
  prisma.order.updateMany.mockResolvedValue({ count: 1 })
  prisma.$transaction.mockImplementation(async (callback: (tx: unknown) => unknown) => callback({ order: { updateMany: prisma.order.updateMany }, product: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) } }))
})

describe("Bold webhook", () => {
  it("rejects unsigned and invalid signatures", async () => {
    expect((await POST(new NextRequest("http://localhost/api/webhook/bold", { method: "POST", body: payload() }))).status).toBe(401)
    verifyBoldSignature.mockReturnValueOnce(false)
    expect((await POST(request(payload()))).status).toBe(401)
  })
  it("ignores unknown references and cancels rejected payments", async () => {
    prisma.order.findUnique.mockResolvedValueOnce(null)
    expect((await POST(request(payload()))).status).toBe(200)
    expect((await POST(request(payload("SALE_REJECTED")))).status).toBe(200)
    expect(prisma.order.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "CANCELLED", paymentStatus: "REJECTED" }) }))
  })
  it.each([["USD", 115_000], ["COP", 115_000.5], ["COP", 115_001]])("rejects currency or amount mismatch (%s, %s)", async (currency, amount) => {
    expect((await POST(request(payload("SALE_APPROVED", amount, currency)))).status).toBe(400)
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })
  it("confirms a verified approval and decrements stock once", async () => {
    expect((await POST(request(payload()))).status).toBe(200)
    expect(prisma.$transaction).toHaveBeenCalledOnce()
    order.status = "CONFIRMED"
    expect((await POST(request(payload()))).status).toBe(200)
    expect(prisma.$transaction).toHaveBeenCalledOnce()
  })
})
