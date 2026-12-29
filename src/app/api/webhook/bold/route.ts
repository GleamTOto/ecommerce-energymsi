import { NextRequest, NextResponse } from "next/server"
import { verifyBoldSignature } from "@/lib/bold"
import { prisma } from "@/lib/prisma"

export const maxDuration = 10
const MAX_BODY_BYTES = 64 * 1024

type JsonObject = Record<string, unknown>

function objectAt(value: unknown, key: string): JsonObject | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined
  const child = (value as JsonObject)[key]
  return typeof child === "object" && child !== null && !Array.isArray(child)
    ? (child as JsonObject)
    : undefined
}

function response(status = 200) {
  return new NextResponse(null, { status })
}

export async function POST(request: NextRequest) {
  const rawBody = new Uint8Array(await request.arrayBuffer())
  if (rawBody.byteLength > MAX_BODY_BYTES) return response(413)
  const signature = request.headers.get("x-bold-signature")
  if (!signature) return response(401)
  try {
    if (!verifyBoldSignature(rawBody, signature)) return response(401)
  } catch {
    return response(401)
  }

  let payload: JsonObject
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(rawBody))
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return response(400)
    payload = parsed as JsonObject
  } catch {
    return response(400)
  }

  const data = objectAt(payload, "data") ?? payload
  const event = String(
    payload.event ?? payload.type ?? data.event ?? data.type ?? data.status ?? ""
  ).toUpperCase().replaceAll(".", "_")
  if (event !== "SALE_APPROVED" && event !== "SALE_REJECTED") return response()

  const metadata = objectAt(data, "metadata") ?? objectAt(payload, "metadata")
  const referenceCandidate = metadata?.reference ?? data.reference ?? data.order_id ?? data.orderId
  const reference = typeof referenceCandidate === "string" ? referenceCandidate : undefined
  const paymentIdCandidate = data.payment_id ?? data.paymentId ?? data.transaction_id
  const paymentId = typeof paymentIdCandidate === "string" ? paymentIdCandidate : undefined
  if ((!reference || reference.length > 100) && !paymentId) return response(400)

  try {
    const order = reference && reference.length <= 100
      ? await prisma.order.findUnique({ where: { boldPaymentLink: reference }, include: { items: true } })
      : null
    const orderByPaymentId =
      !order && paymentId
        ? await prisma.order.findUnique({ where: { boldPaymentId: paymentId }, include: { items: true } })
        : null
    const matchedOrder = order ?? orderByPaymentId
    if (!matchedOrder) return response(200)
    if (matchedOrder.status !== "PENDING") return response(200)

    if (event === "SALE_REJECTED") {
      await prisma.order.updateMany({
        where: { id: matchedOrder.id, status: "PENDING" },
        data: { status: "CANCELLED", paymentStatus: "REJECTED", boldPaymentId: paymentId },
      })
      return response()
    }

    const amountObject = objectAt(data, "amount") ?? objectAt(data, "transaction_amount")
    const amountValue = amountObject?.total ?? amountObject?.total_amount ?? data.amount
    const amount = typeof amountValue === "number" || typeof amountValue === "string" ? Number(amountValue) : Number.NaN
    const currencyValue = amountObject?.currency ?? data.currency
    const currency = typeof currencyValue === "string" ? currencyValue.toUpperCase() : ""
    if (!Number.isSafeInteger(amount) || currency !== "COP" || amount !== Number(matchedOrder.total)) {
      return response(400)
    }

    await prisma.$transaction(async (transaction) => {
      const claimed = await transaction.order.updateMany({
        where: { id: matchedOrder.id, status: "PENDING", paymentStatus: "PENDING" },
        data: {
          status: "CONFIRMED",
          paymentStatus: "APPROVED",
          boldPaymentId: paymentId,
          boldPaymentAmount: amount,
          boldPaymentCurrency: currency,
        },
      })
      if (claimed.count === 0) return
      for (const item of matchedOrder.items) {
        const updated = await transaction.product.updateMany({
          where: { id: item.productId, status: "ACTIVE", isActive: true, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        })
        if (updated.count !== 1) throw new Error("INSUFFICIENT_STOCK")
      }
    })
    return response()
  } catch (error) {
    console.error("Bold webhook processing failed", error instanceof Error ? error.message : "unknown error")
    return response(500)
  }
}
