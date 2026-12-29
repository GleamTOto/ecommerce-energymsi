"use client"

import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { useEffect, useRef, useState } from "react"
import { Loader2 } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"
import { useCartStore } from "@/stores/cart-store"
import type { GuestCheckoutDetails } from "@/lib/bold"

const BOLD_LIBRARY_URL = "https://checkout.bold.co/library/boldPaymentButton.js"

export function BoldCheckoutButton({ guestDetails }: { guestDetails?: GuestCheckoutDetails | null }) {
  const items = useCartStore((state) => state.items)
  const { data: session, status } = useSession()
  const { push } = useRouter()
  const isLoading = status === "loading"
  const userId = session?.user?.id
  const itemsPayload = JSON.stringify(items.map((item) => ({ id: item.product.id, quantity: item.quantity })))
  const hasItems = itemsPayload !== "[]"
  const guestPayload = guestDetails ? JSON.stringify(guestDetails) : ""
  const [buttonData, setButtonData] = useState<{
    orderId: string
    amount: number
    currency: "COP"
    identityKey: string
    integritySignature: string
    redirectionUrl: string
    customerData: {
      email: string
      fullName: string
      phone: string
      dialCode: "+57"
    }
    billingAddress: {
      address: string
      zipCode: string
      city: string
      state: string
      country: "CO"
    }
  } | null>(null)
  const [isPreparing, setIsPreparing] = useState(false)
  const preparationStarted = useRef(false)

  useEffect(() => {
    if (!hasItems || (!userId && !guestDetails) || (status === "loading") || preparationStarted.current) return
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
            ...(guestDetails && !userId ? { guest: JSON.parse(guestPayload) as GuestCheckoutDetails } : {}),
          }),
        })
        const data = (await response.json()) as { orderId?: unknown; amount?: unknown; currency?: unknown; identityKey?: unknown; integritySignature?: unknown; redirectionUrl?: unknown; customerData?: unknown; billingAddress?: unknown; error?: unknown; code?: unknown }
        if (response.status === 409 && data.code === "ADDRESS_REQUIRED") {
          push("/profile/addresses/new?returnTo=%2Fcart")
          return
        }
        if (!response.ok || typeof data.orderId !== "string" || typeof data.amount !== "number" || data.currency !== "COP" || typeof data.identityKey !== "string" || typeof data.integritySignature !== "string" || typeof data.redirectionUrl !== "string" || !data.customerData || !data.billingAddress) {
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
  }, [guestDetails, guestPayload, hasItems, itemsPayload, push, status, userId])

  useEffect(() => {
    if (!buttonData || document.querySelector('script[data-bold-library="true"]')) return

    const library = document.createElement("script")
    library.src = BOLD_LIBRARY_URL
    library.async = true
    library.dataset.boldLibrary = "true"
    library.onload = () => {
      library.dataset.boldLoaded = "true"
    }
    library.onerror = () => {
      toast.error("No fue posible cargar Bold")
    }
    document.head.appendChild(library)
  }, [buttonData])

  return (
    <div className="flex min-h-12 items-center justify-center">
      {status !== "loading" && !userId && !guestDetails && (
        <Link href="/checkout/guest" className="text-center text-sm font-medium text-primary underline-offset-4 hover:underline">
          Continuar como invitado
        </Link>
      )}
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
          data-customer-data={JSON.stringify(buttonData.customerData)}
          data-billing-address={JSON.stringify(buttonData.billingAddress)}
        />
      ) : null}
    </div>
  )
}
