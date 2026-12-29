import { randomUUID } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { createBoldPaymentLink } from "@/lib/bold"
import { prisma } from "@/lib/prisma"

const MAX_BODY_BYTES = 32 * 1024
const MAX_ITEMS = 50
const MAX_QUANTITY = 99
const FREE_SHIPPING_THRESHOLD = 200_000
const STANDARD_SHIPPING = 15_000

interface CheckoutItem {
  id: unknown
  quantity: unknown
}

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status })
}

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) return errorResponse("Debes iniciar sesión para pagar", 401)

  try {
    const rawBody = await request.text()
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return errorResponse("Solicitud demasiado grande", 413)
    }
    const body = JSON.parse(rawBody) as { items?: unknown; description?: unknown }
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > MAX_ITEMS) {
      return errorResponse("Carrito inválido", 400)
    }

    const items = body.items as CheckoutItem[]
    const normalized = items.map((item) => {
      if (
        typeof item?.id !== "string" ||
        !/^[a-zA-Z0-9_-]{1,100}$/.test(item.id) ||
        !Number.isInteger(item.quantity) ||
        (item.quantity as number) < 1 ||
        (item.quantity as number) > MAX_QUANTITY
      ) {
        throw new Error("INVALID_ITEM")
      }
      return { id: item.id, quantity: item.quantity as number }
    })
    if (new Set(normalized.map((item) => item.id)).size !== normalized.length) {
      return errorResponse("Carrito inválido", 400)
    }

    const products = await prisma.product.findMany({
      where: { id: { in: normalized.map((item) => item.id) }, status: "ACTIVE", isActive: true },
      select: { id: true, name: true, price: true, stock: true },
    })
    if (products.length !== normalized.length) return errorResponse("Producto no disponible", 409)

    const productById = new Map(products.map((product) => [product.id, product]))
    const orderItems = normalized.map((item) => {
      const product = productById.get(item.id)!
      if (product.stock < item.quantity) throw new Error("OUT_OF_STOCK")
      const price = Math.round(Number(product.price))
      if (!Number.isSafeInteger(price) || price <= 0) throw new Error("INVALID_PRICE")
      return { product, quantity: item.quantity, price }
    })
    const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
    if (!Number.isSafeInteger(subtotal) || subtotal <= 0) return errorResponse("Total inválido", 400)
    const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING
    const total = subtotal + shipping
    const address = await prisma.address.findFirst({
      where: { userId: session.user.id },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
    })
    if (!address) {
      return NextResponse.json(
        { error: "Agrega una dirección de envío antes de pagar", code: "ADDRESS_REQUIRED" },
        { status: 409 },
      )
    }

    const orderNumber = `ORD-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`
    const boldReference = `LNK_${randomUUID().replaceAll("-", "").slice(0, 24).toUpperCase()}`
    const description =
      typeof body.description === "string" &&
      body.description.trim().length >= 2 &&
      body.description.trim().length <= 100
        ? body.description.trim()
        : `Compra ${orderNumber}`

    const order = await prisma.$transaction(async (transaction) => {
      const snapshot = await transaction.address.create({
        data: {
          label: address.label,
          name: address.name,
          phone: address.phone,
          address: address.address,
          city: address.city,
          state: address.state,
          zipCode: address.zipCode,
          userId: session.user!.id,
        },
      })
      return transaction.order.create({
        data: {
          orderNumber,
          status: "PENDING",
          subtotal,
          shipping,
          total,
          paymentMethod: "BOLD",
          paymentStatus: "PENDING",
          boldPaymentLink: boldReference,
          boldPaymentAmount: total,
          boldPaymentCurrency: "COP",
          userId: session.user!.id,
          addressId: snapshot.id,
          items: {
            create: orderItems.map((item) => ({
              name: item.product.name,
              price: item.price,
              quantity: item.quantity,
              total: item.price * item.quantity,
              productId: item.product.id,
            })),
          },
        },
      })
    })

    try {
      const boldResponse = await createBoldPaymentLink({
        amount: total,
        reference: boldReference,
        description,
      })
      await prisma.order.update({
        where: { id: order.id },
        data: { boldPaymentLink: boldResponse.paymentLink },
      })
      return NextResponse.json({ url: boldResponse.url, orderReference: order.orderNumber })
    } catch (error) {
      await prisma.order.delete({ where: { id: order.id } }).catch(() => undefined)
      if (order.addressId) await prisma.address.delete({ where: { id: order.addressId } }).catch(() => undefined)
      console.error("Bold checkout failed", error instanceof Error ? error.message : "unknown error")
      return errorResponse("No fue posible iniciar el pago", 502)
    }
  } catch (error) {
    if (error instanceof Error && error.message === "OUT_OF_STOCK") {
      return errorResponse("Un producto no tiene inventario suficiente", 409)
    }
    if (error instanceof Error && error.message === "INVALID_PRICE") {
      return errorResponse("Producto inválido", 409)
    }
    if (error instanceof Error && error.message === "INVALID_ITEM") {
      return errorResponse("Carrito inválido", 400)
    }
    console.error("Bold checkout request failed", error instanceof Error ? error.message : "unknown error")
    return errorResponse("No fue posible iniciar el pago", 500)
  }
}
