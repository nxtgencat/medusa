"use server"

import { revalidatePath } from "next/cache"

import {
  addCustomerAddress,
  requestPasswordReset,
  updateCustomer,
  updateCustomerAddress,
} from "@lib/data/customer"

/**
 * Adapters between the migrated forms and the starter's data functions.
 *
 * The customer functions take `(state, FormData)` because the starter drives
 * them with `useActionState`. The migrated UI keeps its state in React, so
 * these functions rebuild the same FormData and return plain results. The data
 * layer itself is untouched.
 */

const toFormData = (values: Record<string, string | undefined>) => {
  const formData = new FormData()
  for (const [key, value] of Object.entries(values)) {
    formData.set(key, value ?? "")
  }
  return formData
}

const revalidateAccount = () => revalidatePath("/", "layout")

export async function saveProfile(input: {
  first_name: string
  last_name: string
  phone: string
}) {
  await updateCustomer({
    first_name: input.first_name,
    last_name: input.last_name,
    phone: input.phone,
  })
  revalidateAccount()
}

export async function saveAddress(input: {
  id?: string
  first_name: string
  last_name: string
  address_1: string
  address_2?: string
  city: string
  province: string
  postal_code: string
  phone: string
  company?: string
  country_code: string
}) {
  const formData = toFormData({ ...input, addressId: input.id })
  const result = input.id
    ? await updateCustomerAddress({ addressId: input.id }, formData)
    : await addCustomerAddress({}, formData)

  if (!result.success) {
    throw new Error(result.error ?? "Could not save the address.")
  }
  revalidateAccount()
}

export async function sendPasswordResetLink(input: {
  email: string
  currentPassword: string
}): Promise<{ ok: boolean; message: string }> {
  const { login } = await import("@lib/data/customer")

  // Proving the current password is what makes this a change rather than a
  // stranger's request; the emailed link still has to be opened.
  const loginResult = await login(
    null,
    toFormData({ email: input.email, password: input.currentPassword })
  )

  if (loginResult?.state === "error") {
    return { ok: false, message: "That password is not correct." }
  }

  await requestPasswordReset(null, toFormData({ email: input.email }))
  return { ok: true, message: "Check your email. The link there sets a new password." }
}
