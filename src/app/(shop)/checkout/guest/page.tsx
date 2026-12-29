"use client"

import Link from "next/link"
import { useState } from "react"
import { GuestCheckoutForm } from "@/components/checkout/GuestCheckoutForm"
import { BoldCheckoutButton } from "@/components/cart/BoldCheckoutButton"
import { useCartStore } from "@/stores/cart-store"
import type { GuestCheckoutDetails } from "@/lib/bold"

export default function GuestCheckoutPage() {
  const items = useCartStore((state) => state.items)
  const [guestDetails, setGuestDetails] = useState<GuestCheckoutDetails | null>(null)

  if (items.length === 0) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Tu carrito está vacío</h1>
        <Link href="/products" className="mt-4 inline-block text-primary underline-offset-4 hover:underline">Explorar productos</Link>
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-xl px-4 py-10">
      <div className="rounded-lg border bg-card p-6">
        {!guestDetails ? (
          <GuestCheckoutForm onSubmit={setGuestDetails} />
        ) : (
          <div className="space-y-4 text-center">
            <h1 className="text-xl font-semibold">Continúa con Bold</h1>
            <p className="text-sm text-muted-foreground">Revisa tus datos y usa el botón de Bold para completar el pago.</p>
            <BoldCheckoutButton guestDetails={guestDetails} />
            <button type="button" className="text-sm text-muted-foreground underline-offset-4 hover:underline" onClick={() => setGuestDetails(null)}>
              Editar datos de envío
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
