"use client"

import { HttpTypes } from "@medusajs/types"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { deleteCustomerAddress } from "@lib/data/customer"
import { saveAddress } from "../actions/account"

import { Button } from "@modules/design/button"
import { Dialog, DialogContent, DialogTitle } from "@modules/design/dialog"
import { Field, Input } from "@modules/design/field"
import { EmptyState } from "@modules/design/states"

type AddressForm = {
  first_name: string
  last_name: string
  address_1: string
  address_2: string
  city: string
  province: string
  postal_code: string
  phone: string
  company: string
}

const empty: AddressForm = {
  first_name: "",
  last_name: "",
  address_1: "",
  address_2: "",
  city: "",
  province: "",
  postal_code: "",
  phone: "",
  company: "",
}

/**
 * The address book, backed by Medusa's customer addresses. Every mutation is the
 * starter's own server action; the list refreshes from the server afterwards.
 */
export function AddressBook({
  addresses,
  countryCode,
}: {
  addresses: HttpTypes.StoreCustomerAddress[]
  countryCode: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<HttpTypes.StoreCustomerAddress | null>(null)
  const [form, setForm] = useState<AddressForm>(empty)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const startNew = () => {
    setEditing(null)
    setForm(empty)
    setError(null)
    setOpen(true)
  }

  const startEdit = (address: HttpTypes.StoreCustomerAddress) => {
    setEditing(address)
    setForm({
      first_name: address.first_name ?? "",
      last_name: address.last_name ?? "",
      address_1: address.address_1 ?? "",
      address_2: address.address_2 ?? "",
      city: address.city ?? "",
      province: address.province ?? "",
      postal_code: address.postal_code ?? "",
      phone: address.phone ?? "",
      company: address.company ?? "",
    })
    setError(null)
    setOpen(true)
  }

  const save = () => {
    if (!form.first_name.trim() || !form.address_1.trim() || !form.city.trim() || !form.postal_code.trim()) {
      setError("Fill in the name, street, city and PIN code.")
      return
    }
    startTransition(async () => {
      try {
        await saveAddress({
          ...form,
          id: editing?.id,
          country_code: countryCode,
        })
        toast(editing ? "Address updated" : "Address saved")
        setOpen(false)
        router.refresh()
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not save the address.")
      }
    })
  }

  const remove = (id: string) => {
    startTransition(async () => {
      try {
        await deleteCustomerAddress(id)
        toast("Address removed")
        router.refresh()
      } catch (caught) {
        toast.error(caught instanceof Error ? caught.message : "Could not remove the address.")
      }
    })
  }

  const set = (key: keyof AddressForm) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((previous) => ({ ...previous, [key]: event.target.value }))

  return (
    <div data-testid="addresses-page-wrapper">
      <div className="flex items-baseline justify-end">
        <Button variant="light" size="sm" onClick={startNew} data-testid="add-address-button">
          <Plus size={13} strokeWidth={1.8} />
          Add address
        </Button>
      </div>

      <div className="mt-4 space-y-3">
        {addresses.length === 0 ? (
          <EmptyState
            title="No saved addresses"
            body="Add one here and it will be offered at checkout."
            action={{ label: "Add an address", onClick: startNew }}
          />
        ) : (
          addresses.map((address) => (
            <div
              key={address.id}
              data-testid="address-container"
              className="rounded-[12px] border border-hairline-light bg-white p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[13.5px] text-clay-800" data-testid="address-name">
                    {address.first_name} {address.last_name}
                    {address.phone ? ` · ${address.phone}` : ""}
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-clay-600">
                    {address.address_1}
                    {address.address_2 ? `, ${address.address_2}` : ""}
                    <br />
                    {address.city}, {address.province} {address.postal_code}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => startEdit(address)}
                    className="grid size-8 place-items-center rounded-full text-clay-600 hover:bg-sandal-100 hover:text-clay-800"
                    aria-label={`Edit the address in ${address.city}`}
                    data-testid="address-edit-button"
                  >
                    <Pencil size={13} strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(address.id)}
                    disabled={pending}
                    className="grid size-8 place-items-center rounded-full text-clay-600 hover:bg-sandal-100 hover:text-kumkum-500"
                    aria-label={`Delete the address in ${address.city}`}
                    data-testid="address-delete-button"
                  >
                    <Trash2 size={13} strokeWidth={1.6} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle className="font-display text-[22px] text-clay-800">
            {editing ? "Edit address" : "New address"}
          </DialogTitle>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="First name">
              {({ id }) => (
                <Input id={id} value={form.first_name} onChange={set("first_name")} data-testid="first-name-input" />
              )}
            </Field>
            <Field label="Last name">
              {({ id }) => (
                <Input id={id} value={form.last_name} onChange={set("last_name")} data-testid="last-name-input" />
              )}
            </Field>
            <Field label="Address" className="sm:col-span-2">
              {({ id }) => (
                <Input id={id} value={form.address_1} onChange={set("address_1")} data-testid="address-1-input" />
              )}
            </Field>
            <Field label="Apartment, suite, etc." optional className="sm:col-span-2">
              {({ id }) => (
                <Input id={id} value={form.address_2} onChange={set("address_2")} data-testid="address-2-input" />
              )}
            </Field>
            <Field label="Postal code">
              {({ id }) => (
                <Input id={id} inputMode="numeric" value={form.postal_code} onChange={set("postal_code")} data-testid="postal-code-input" />
              )}
            </Field>
            <Field label="City">
              {({ id }) => (
                <Input id={id} value={form.city} onChange={set("city")} data-testid="city-input" />
              )}
            </Field>
            <Field label="State / Province">
              {({ id }) => (
                <Input id={id} value={form.province} onChange={set("province")} data-testid="state-input" />
              )}
            </Field>
            <Field label="Phone">
              {({ id }) => (
                <Input id={id} value={form.phone} onChange={set("phone")} data-testid="phone-input" />
              )}
            </Field>
          </div>

          {error ? (
            <p role="alert" className="mt-3 text-[12px] text-kumkum-500" data-testid="address-error">
              {error}
            </p>
          ) : null}

          <div className="mt-5 flex gap-2">
            <Button variant="light" onClick={save} disabled={pending} data-testid="save-button">
              {pending ? "Saving…" : "Save address"}
            </Button>
            <Button variant="light-outline" onClick={() => setOpen(false)} data-testid="cancel-button">
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
