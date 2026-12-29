import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { hashGuestAccessToken } from "@/lib/bold"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  const session = await auth()

  const reference = request.nextUrl.searchParams.get("bold-order-id")
  if (typeof reference !== "string" || !/^LNK_[A-Z0-9_-]{8,100}$/.test(reference)) {
    return NextResponse.json({ error: "Referencia inválida" }, { status: 400 })
  }
  const guestToken = request.nextUrl.searchParams.get("guest-token")
  if (!session?.user?.id && (!guestToken || !/^[a-f0-9]{64}$/.test(guestToken))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  }

  const order = await prisma.order.findFirst({
    where: session?.user?.id
      ? { boldPaymentLink: reference, userId: session.user.id }
      : { boldPaymentLink: reference, guestAccessTokenHash: hashGuestAccessToken(guestToken!) },
    select: { status: true, paymentStatus: true },
  })
  if (!order) return NextResponse.json({ error: "Referencia no encontrada" }, { status: 404 })

  return NextResponse.json({
    orderStatus: order.status,
    paymentStatus: order.paymentStatus,
  })
}
