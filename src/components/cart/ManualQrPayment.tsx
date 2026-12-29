"use client"

import { QrCode } from "lucide-react"

const imageUrl = process.env.NEXT_PUBLIC_PAYMENT_QR_IMAGE_URL
const identity = process.env.NEXT_PUBLIC_PAYMENT_QR_IDENTITY
const label = process.env.NEXT_PUBLIC_PAYMENT_QR_LABEL || "Pago manual por transferencia"

export function ManualQrPayment() {
  if (!imageUrl || !identity) return null

  return (
    <div className="mt-6 rounded-lg border border-dashed p-4">
      <div className="flex items-center gap-2 font-medium">
        <QrCode className="h-4 w-4" />
        {label}
      </div>
      {/* The URL is configured by the store owner and should point to a local public asset. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imageUrl} alt={`Código QR para ${identity}`} className="mx-auto mt-3 h-40 w-40 object-contain" />
      <p className="mt-2 text-center text-sm font-medium">{identity}</p>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Alternativa manual: envía tu comprobante por el canal indicado. Este pago no confirma el pedido automáticamente.
      </p>
    </div>
  )
}
