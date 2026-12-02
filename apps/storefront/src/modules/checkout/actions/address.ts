"use server"

import { revalidatePath } from "next/cache"

import { setAddresses as medusaSetAddresses } from "@lib/data/cart"

/**
 * The address step. Wraps the starter's own server action, which posts the
 * address and email to the Medusa cart and redirects to the delivery step.
 * Kept as one function so the UI never composes the cart payload itself.
 */
export async function submitAddressStep(
  previous: unknown,
  formData: FormData
): Promise<string | null> {
  const result = await medusaSetAddresses(previous, formData)
  revalidatePath("/", "layout")
  return typeof result === "string" ? result : null
}
