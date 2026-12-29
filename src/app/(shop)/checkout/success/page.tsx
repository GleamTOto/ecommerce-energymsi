"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Suspense, useEffect, useState } from "react"
import { CheckCircle, ShieldCheck, ArrowRight, CircleAlert, Clock3 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

function CheckoutSuccessContent() {
  const searchParams = useSearchParams()
  const status = searchParams.get("bold-tx-status")?.toLowerCase()
  const reference = searchParams.get("bold-order-id")
  const guestToken = searchParams.get("guest-token")
  const validReference = typeof reference === "string" && /^LNK_[A-Z0-9_-]{8,100}$/.test(reference)
  const [verifiedStatus, setVerifiedStatus] = useState<string | null>(null)

  useEffect(() => {
    if (!validReference || !reference) return
    let cancelled = false
    const tokenQuery = guestToken ? `&guest-token=${encodeURIComponent(guestToken)}` : ""
    fetch(`/api/checkout/bold/result?bold-order-id=${encodeURIComponent(reference)}${tokenQuery}`)
      .then(async (response) => (response.ok ? (await response.json()) as { paymentStatus?: string } : null))
      .then((result) => {
        if (!cancelled) setVerifiedStatus(result?.paymentStatus?.toLowerCase() ?? "unknown")
      })
      .catch(() => {
        if (!cancelled) setVerifiedStatus("unknown")
      })
    return () => { cancelled = true }
  }, [guestToken, reference, validReference])

  const approved = status === "approved"
  const verifiedApproval = approved && verifiedStatus === "approved"
  const effectiveStatus = verifiedApproval ? "approved" : approved ? "pending" : status
  const knownStatus = effectiveStatus === "approved" || effectiveStatus === "rejected" || effectiveStatus === "abandoned" || effectiveStatus === "pending" || effectiveStatus === "invalid-amount"
  const title = effectiveStatus === "approved" ? "Pago recibido" : effectiveStatus === "rejected" ? "Pago rechazado" : effectiveStatus === "abandoned" ? "Pago abandonado" : effectiveStatus === "invalid-amount" ? "Monto inválido" : "Pago pendiente de verificación"
  const Icon = effectiveStatus === "approved" ? CheckCircle : effectiveStatus === "pending" ? Clock3 : effectiveStatus && knownStatus ? CircleAlert : ShieldCheck
  return (
    <div className="container max-w-lg py-12">
      <Card className="text-center">
        <CardHeader className="pb-4">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Icon className="h-10 w-10 text-primary" />
          </div>
          <CardTitle className="text-2xl">{title}</CardTitle>
          <CardDescription>
            {knownStatus && validReference ? "Recibimos tu regreso desde Bold. La confirmación final depende del webhook de pago." : "No pudimos validar el estado informado por Bold. No se ha confirmado ningún pago."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-lg bg-muted p-4">
            <div className="flex items-center justify-center gap-2 text-sm">
              <ShieldCheck className="h-4 w-4" />
              <span>El regreso del navegador no confirma el pago; espera la confirmación del webhook.</span>
            </div>
          </div>

          <div className="space-y-3">
            <Button asChild className="w-full">
              <Link href="/profile/orders">
                Ver mis pedidos
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" asChild className="w-full">
              <Link href="/products">
                Seguir comprando
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div className="container max-w-lg py-12" />}>
      <CheckoutSuccessContent />
    </Suspense>
  )
}
