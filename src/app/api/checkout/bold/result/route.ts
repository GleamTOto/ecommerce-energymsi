import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "No autorizado" }, { status: 401 })

  const reference = request.nextUrl.searchParams.get("bold-order-id")
  if (typeof reference !== "string" || !/^LNK_[A-Z0-9_-]{8,100}$/.test(reference)) {
    return NextResponse.json({ error: "Referencia inválida" }, { status: 400 })
  }

  const order = await prisma.order.findFirst({
    where: { boldPaymentLink: reference, userId: session.user.id },
    select: { status: true, paymentStatus: true },
  })
  if (!order) return NextResponse.json({ error: "Referencia no encontrada" }, { status: 404 })

  return NextResponse.json({
    orderStatus: order.status,
    paymentStatus: order.paymentStatus,
  })
}
