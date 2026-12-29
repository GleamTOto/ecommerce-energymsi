import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { auth, prisma, hashGuestAccessToken } = vi.hoisted(() => ({
  auth: vi.fn(),
  prisma: { order: { findFirst: vi.fn() } },
  hashGuestAccessToken: vi.fn(() => "hashed-guest-token"),
}))

vi.mock("@/lib/auth", () => ({ auth }))
vi.mock("@/lib/bold", () => ({ hashGuestAccessToken }))
vi.mock("@/lib/prisma", () => ({ prisma }))

import { GET } from "@/app/api/checkout/bold/result/route"

const request = (query: string) => new NextRequest(`http://localhost/api/checkout/bold/result?${query}`)

beforeEach(() => {
  vi.clearAllMocks()
  auth.mockResolvedValue(null)
  prisma.order.findFirst.mockResolvedValue({ status: "PENDING", paymentStatus: "PENDING" })
})

describe("Bold result route", () => {
  it("authorizes a guest result with the private token", async () => {
    const response = await GET(request("bold-order-id=LNK_ABC12345&guest-token=" + "a".repeat(64)))
    expect(response.status).toBe(200)
    expect(hashGuestAccessToken).toHaveBeenCalledWith("a".repeat(64))
    expect(prisma.order.findFirst).toHaveBeenCalledWith({
      where: { boldPaymentLink: "LNK_ABC12345", guestAccessTokenHash: "hashed-guest-token" },
      select: { status: true, paymentStatus: true },
    })
  })

  it("rejects a guest result without its private token", async () => {
    expect((await GET(request("bold-order-id=LNK_ABC12345"))).status).toBe(401)
    expect(prisma.order.findFirst).not.toHaveBeenCalled()
  })
})
