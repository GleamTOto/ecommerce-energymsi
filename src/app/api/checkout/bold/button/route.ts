import { randomUUID } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import {
  createBoldIntegritySignature,
  createGuestAccessToken,
  getBoldButtonConfiguration,
  hashGuestAccessToken,
  type BoldButtonData,
  type GuestCheckoutDetails,
} from "@/lib/bold"
import { prisma } from "@/lib/prisma"

const MAX_BODY_BYTES = 32 * 1024
const MAX_ITEMS = 50
const MAX_QUANTITY = 99
const FREE_SHIPPING_THRESHOLD = 200_000
const STANDARD_SHIPPING = 15_000

type CheckoutItem = { id: unknown; quantity: unknown }
type GuestBody = Partial<Record<keyof GuestCheckoutDetails, unknown>>

function errorResponse(message: string, status: number, code?: string) {
  return NextResponse.json({ error: message, ...(code ? { code } : {}) }, { status })
}

function isValidGuestDetails(value: GuestBody): value is Record<keyof GuestCheckoutDetails, string> {
  return (
    typeof value.name === "string" && value.name.trim().length >= 2 && value.name.trim().length <= 100 &&
    typeof value.email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email) &&
    typeof value.phone === "string" && value.phone.trim().length >= 7 && value.phone.trim().length <= 30 &&
    typeof value.address === "string" && value.address.trim().length >= 4 && value.address.trim().length <= 160 &&
    typeof value.city === "string" && value.city.trim().length >= 2 && value.city.trim().length <= 80 &&
    typeof value.state === "string" && value.state.trim().length >= 2 && value.state.trim().length <= 80 &&
    typeof value.zipCode === "string" && value.zipCode.trim().length >= 3 && value.zipCode.trim().length <= 20
  )
}

export async function POST(request: NextRequest) {
  const session = await auth()
  let orderId: string | undefined
  let addressId: string | undefined
  let guestAccessToken: string | undefined

  try {
    const rawBody = await request.text()
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) return errorResponse("Solicitud demasiado grande", 413)
    const body = JSON.parse(rawBody) as { items?: unknown; guest?: unknown }
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > MAX_ITEMS) return errorResponse("Carrito inválido", 400)

    const normalized = (body.items as CheckoutItem[]).map((item) => {
      if (typeof item?.id !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(item.id) || !Number.isInteger(item.quantity) || (item.quantity as number) < 1 || (item.quantity as number) > MAX_QUANTITY) throw new Error("INVALID_ITEM")
      return { id: item.id, quantity: item.quantity as number }
    })
    if (new Set(normalized.map((item) => item.id)).size !== normalized.length) return errorResponse("Carrito inválido", 400)

    const products = await prisma.product.findMany({
      where: { id: { in: normalized.map((item) => item.id) }, status: "ACTIVE", isActive: true },
      select: { id: true, name: true, price: true, stock: true },
    })
    if (products.length !== normalized.length) return errorResponse("Producto no disponible", 409)

    const productById = new Map(products.map((product) => [product.id, product]))
    const orderItems = normalized.map((item) => {
      const product = productById.get(item.id)!
      if (product.stock < item.quantity) throw new Error("OUT_OF_STOCK")
      const price = Number(product.price)
      if (!Number.isSafeInteger(price) || price <= 0) throw new Error("INVALID_PRICE")
      return { product, quantity: item.quantity, price }
    })
    const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
    if (!Number.isSafeInteger(subtotal) || subtotal <= 0) return errorResponse("Total inválido", 400)
    const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING
    const total = subtotal + shipping
    if (!Number.isSafeInteger(total)) return errorResponse("Total inválido", 400)

    const address = session?.user?.id
      ? await prisma.address.findFirst({ where: { userId: session.user.id }, orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }] })
      : null
    const guest = !session?.user?.id ? body.guest as GuestBody : undefined
    if (guest && !isValidGuestDetails(guest)) {
      return errorResponse("Datos de invitado inválidos", 400, "INVALID_GUEST_DETAILS")
    }
    const guestDetails = guest && isValidGuestDetails(guest) ? guest : undefined

    const orderNumber = `ORD-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`
    const reference = `LNK_${randomUUID().replaceAll("-", "").slice(0, 24).toUpperCase()}`
    guestAccessToken = !session?.user?.id ? createGuestAccessToken() : undefined

    const order = await prisma.$transaction(async (transaction) => {
      const snapshot = address && session?.user?.id
        ? await transaction.address.create({
            data: {
              label: address.label,
              name: address.name,
              phone: address.phone,
              address: address.address,
              city: address.city,
              state: address.state,
              zipCode: address.zipCode,
              userId: session.user.id,
            },
          })
        : null
      addressId = snapshot?.id

      return transaction.order.create({
        data: {
          orderNumber,
          status: "PENDING",
          subtotal,
          shipping,
          total,
          paymentMethod: "BOLD",
          paymentStatus: "PENDING",
          boldPaymentLink: reference,
          boldPaymentAmount: total,
          boldPaymentCurrency: "COP",
          ...(session?.user?.id
            ? { userId: session.user.id, ...(snapshot ? { addressId: snapshot.id } : {}) }
            : {
                ...(guestDetails ? {
                  guestName: guestDetails.name.trim(),
                  guestEmail: guestDetails.email.trim().toLowerCase(),
                  guestPhone: guestDetails.phone.trim(),
                  guestAddress: guestDetails.address.trim(),
                  guestCity: guestDetails.city.trim(),
                  guestState: guestDetails.state.trim(),
                  guestZipCode: guestDetails.zipCode.trim(),
                } : {}),
                guestAccessTokenHash: hashGuestAccessToken(guestAccessToken!),
              }),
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
    orderId = order.id

    const configuration = getBoldButtonConfiguration()
    const redirectionUrl = new URL(configuration.redirectionUrl)
    if (guestAccessToken) redirectionUrl.searchParams.set("guest-token", guestAccessToken)
    const checkoutName = guestDetails?.name.trim() ?? session?.user?.name ?? ""
    const checkoutEmail = guestDetails?.email.trim().toLowerCase() ?? session?.user?.email ?? ""
    const checkoutPhone = guestDetails?.phone.trim() ?? address?.phone ?? ""
    const checkoutAddress = guestDetails?.address.trim() ?? address?.address ?? ""
    const checkoutCity = guestDetails?.city.trim() ?? address?.city ?? ""
    const checkoutState = guestDetails?.state.trim() ?? address?.state ?? ""
    const checkoutZipCode = guestDetails?.zipCode.trim() ?? address?.zipCode ?? ""
    const buttonData: BoldButtonData = {
      orderId: reference,
      amount: total,
      currency: "COP",
      identityKey: configuration.identityKey,
      integritySignature: createBoldIntegritySignature(reference, total),
      redirectionUrl: redirectionUrl.toString(),
      ...(checkoutEmail && checkoutName ? {
        customerData: {
          email: checkoutEmail,
          fullName: checkoutName,
          phone: checkoutPhone.replace(/\D/g, "").replace(/^57(?=\d{10})/, ""),
          dialCode: "+57" as const,
        },
      } : {}),
      ...(checkoutAddress && checkoutCity && checkoutState && checkoutZipCode ? {
        billingAddress: {
          address: checkoutAddress,
          zipCode: checkoutZipCode,
          city: checkoutCity,
          state: checkoutState,
          country: "CO" as const,
        },
      } : {}),
    }
    return NextResponse.json(buttonData)
  } catch (error) {
    if (orderId) await prisma.order.delete({ where: { id: orderId } }).catch(() => undefined)
    if (addressId) await prisma.address.delete({ where: { id: addressId } }).catch(() => undefined)
    if (error instanceof Error && error.message === "OUT_OF_STOCK") return errorResponse("Un producto no tiene inventario suficiente", 409)
    if (error instanceof Error && error.message === "INVALID_PRICE") return errorResponse("Producto inválido", 409)
    if (error instanceof Error && error.message === "INVALID_ITEM") return errorResponse("Carrito inválido", 400)
    console.error("Bold button preparation failed", error instanceof Error ? error.message : "unknown error")
    return errorResponse("No fue posible preparar el pago", 502)
  }
}
