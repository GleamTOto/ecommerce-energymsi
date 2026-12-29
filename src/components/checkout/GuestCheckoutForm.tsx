"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import type { GuestCheckoutDetails } from "@/lib/bold"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type GuestCheckoutFormProps = {
  onSubmit: (details: GuestCheckoutDetails) => void
}

const guestCheckoutSchema = z.object({
  name: z.string().trim().min(2, "Ingresa tu nombre").max(100),
  email: z.string().trim().email("Ingresa un correo válido"),
  phone: z.string().trim().min(7, "Ingresa un teléfono válido").max(30),
  address: z.string().trim().min(4, "Ingresa una dirección").max(160),
  city: z.string().trim().min(2, "Ingresa una ciudad").max(80),
  state: z.string().trim().min(2, "Ingresa un departamento").max(80),
  zipCode: z.string().trim().min(3, "Ingresa un código postal").max(20),
})

export function GuestCheckoutForm({ onSubmit }: GuestCheckoutFormProps) {
  const { register, handleSubmit, formState: { errors } } = useForm<GuestCheckoutDetails>({
    resolver: zodResolver(guestCheckoutSchema),
  })

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Datos de envío</h1>
        <p className="mt-1 text-sm text-muted-foreground">Completa tus datos para continuar al pago seguro de Bold.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="guest-name">Nombre completo</Label>
        <Input id="guest-name" autoComplete="name" {...register("name")} />
        {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="guest-email">Correo electrónico</Label>
          <Input id="guest-email" type="email" autoComplete="email" {...register("email")} />
          {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="guest-phone">Teléfono</Label>
          <Input id="guest-phone" type="tel" autoComplete="tel" {...register("phone")} />
          {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="guest-address">Dirección</Label>
        <Input id="guest-address" autoComplete="street-address" {...register("address")} />
        {errors.address && <p className="text-sm text-destructive">{errors.address.message}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="guest-city">Ciudad</Label>
          <Input id="guest-city" autoComplete="address-level2" {...register("city")} />
          {errors.city && <p className="text-sm text-destructive">{errors.city.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="guest-state">Departamento</Label>
          <Input id="guest-state" autoComplete="address-level1" {...register("state")} />
          {errors.state && <p className="text-sm text-destructive">{errors.state.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="guest-zip-code">Código postal</Label>
          <Input id="guest-zip-code" autoComplete="postal-code" {...register("zipCode")} />
          {errors.zipCode && <p className="text-sm text-destructive">{errors.zipCode.message}</p>}
        </div>
      </div>
      <Button type="submit" className="w-full">Continuar al pago</Button>
    </form>
  )
}
