"use client"

import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { useEffect, useRef, useState } from "react"
import { CreditCard, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useCartStore } from "@/stores/cart-store"

const BOLD_LIBRARY_URL = "https://checkout.bold.co/library/boldPaymentButton.js"

export function BoldCheckoutButton() {
  const items = useCartStore((state) => state.items)
  const { data: session, status } = useSession()
  const router = useRouter()
  const isLoading = status === "loading"
  const [buttonData, setButtonData] = useState<{
    orderId: string
    amount: number
    currency: "COP"
    identityKey: string
    integritySignature: string
    redirectionUrl: string
  } | null>(null)
  const [isPreparing, setIsPreparing] = useState(false)
  const scriptPromise = useRef<Promise<void> | null>(null)

  useEffect(() => {
    if (!buttonData || scriptPromise.current) return
    scriptPromise.current = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-bold-library="true"]')
      if (existing) {
        if (existing.dataset.boldLoaded === "true") {
          resolve()
          return
        }
        existing.addEventListener("load", () => resolve(), { once: true })
        existing.addEventListener("error", () => reject(new Error("No fue posible cargar Bold")), { once: true })
        return
      }
      const script = document.createElement("script")
      script.src = BOLD_LIBRARY_URL
      script.async = true
      script.dataset.boldLibrary = "true"
      script.onload = () => {
        script.dataset.boldLoaded = "true"
        resolve()
      }
      script.onerror = () => reject(new Error("No fue posible cargar Bold"))
      document.head.appendChild(script)
    })
    scriptPromise.current.catch((error) => {
      scriptPromise.current = null
      setButtonData(null)
      toast.error(error instanceof Error ? error.message : "No fue posible cargar Bold")
    })
  }, [buttonData])

  const handleClick = async () => {
    if (!session) {
      router.push("/login?callbackUrl=/cart")
      return
    }

    setIsPreparing(true)
    try {
      const response = await fetch("/api/checkout/bold/button", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((item) => ({ id: item.product.id, quantity: item.quantity })),
        }),
      })
      const data = (await response.json()) as { orderId?: unknown; amount?: unknown; currency?: unknown; identityKey?: unknown; integritySignature?: unknown; redirectionUrl?: unknown; error?: unknown; code?: unknown }
      if (response.status === 409 && data.code === "ADDRESS_REQUIRED") {
        router.push("/profile/addresses/new?returnTo=%2Fcart")
        return
      }
      if (!response.ok || typeof data.orderId !== "string" || typeof data.amount !== "number" || data.currency !== "COP" || typeof data.identityKey !== "string" || typeof data.integritySignature !== "string" || typeof data.redirectionUrl !== "string") {
        throw new Error(typeof data.error === "string" ? data.error : "No fue posible iniciar el pago")
      }
      setButtonData(data as NonNullable<typeof buttonData>)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No fue posible iniciar el pago")
    } finally {
      setIsPreparing(false)
    }
  }

  return (
    <div className="space-y-3">
      <Button onClick={handleClick} disabled={isLoading || isPreparing || items.length === 0} className="w-full" size="lg">
      {isLoading || isPreparing ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Cargando...
        </>
      ) : (
        <>
          <CreditCard className="mr-2 h-4 w-4" />
          Pagar con Bold
        </>
      )}
      </Button>
      {buttonData ? (
        <script
          data-bold-button="dark-M"
          data-order-id={buttonData.orderId}
          data-amount={buttonData.amount}
          data-currency={buttonData.currency}
          data-api-key={buttonData.identityKey}
          data-integrity-signature={buttonData.integritySignature}
          data-redirection-url={buttonData.redirectionUrl}
        />
      ) : null}
    </div>
  )
}
