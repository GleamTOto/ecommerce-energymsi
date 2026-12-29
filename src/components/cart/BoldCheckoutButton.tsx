"use client"

import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { useEffect, useRef, useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { useCartStore } from "@/stores/cart-store"

const BOLD_LIBRARY_URL = "https://checkout.bold.co/library/boldPaymentButton.js"

export function BoldCheckoutButton() {
  const items = useCartStore((state) => state.items)
  const { data: session, status } = useSession()
  const { push } = useRouter()
  const isLoading = status === "loading"
  const userId = session?.user?.id
  const itemsPayload = JSON.stringify(items.map((item) => ({ id: item.product.id, quantity: item.quantity })))
  const hasItems = itemsPayload !== "[]"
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
  const preparationStarted = useRef(false)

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

  useEffect(() => {
    if (status !== "authenticated" || !userId || !hasItems || preparationStarted.current) return
    preparationStarted.current = true
    let cancelled = false

    const preparePayment = async () => {
      setIsPreparing(true)
      try {
        const response = await fetch("/api/checkout/bold/button", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: JSON.parse(itemsPayload) as Array<{ id: string; quantity: number }>,
          }),
        })
        const data = (await response.json()) as { orderId?: unknown; amount?: unknown; currency?: unknown; identityKey?: unknown; integritySignature?: unknown; redirectionUrl?: unknown; error?: unknown; code?: unknown }
        if (response.status === 409 && data.code === "ADDRESS_REQUIRED") {
          push("/profile/addresses/new?returnTo=%2Fcart")
          return
        }
        if (!response.ok || typeof data.orderId !== "string" || typeof data.amount !== "number" || data.currency !== "COP" || typeof data.identityKey !== "string" || typeof data.integritySignature !== "string" || typeof data.redirectionUrl !== "string") {
          throw new Error(typeof data.error === "string" ? data.error : "No fue posible iniciar el pago")
        }
        if (!cancelled) setButtonData(data as NonNullable<typeof buttonData>)
      } catch (error) {
        if (!cancelled) toast.error(error instanceof Error ? error.message : "No fue posible iniciar el pago")
      } finally {
        if (!cancelled) setIsPreparing(false)
      }
    }

    void preparePayment()
    return () => {
      cancelled = true
    }
  }, [hasItems, itemsPayload, push, status, userId])

  return (
    <div className="flex min-h-12 items-center justify-center">
      {isLoading || isPreparing ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Cargando Bold" /> : null}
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
