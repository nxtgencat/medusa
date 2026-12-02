"use client"

import { HttpTypes } from "@medusajs/types"
import { useEffect, useMemo, useState } from "react"

import { Field, Input } from "@modules/design/field"
import { cn } from "@lib/design/cn"

/**
 * Address and contact. Posts the same field names the starter's `setAddresses`
 * server action reads, so the Medusa cart is updated through the existing path.
 * Saved customer addresses are offered when they are in the region.
 */
export function ShippingAddressFields({
  cart,
  customer,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
}) {
  const [form, setForm] = useState<Record<string, string>>({
    "shipping_address.first_name": cart?.shipping_address?.first_name ?? "",
    "shipping_address.last_name": cart?.shipping_address?.last_name ?? "",
    "shipping_address.address_1": cart?.shipping_address?.address_1 ?? "",
    "shipping_address.company": cart?.shipping_address?.company ?? "",
    "shipping_address.postal_code": cart?.shipping_address?.postal_code ?? "",
    "shipping_address.city": cart?.shipping_address?.city ?? "",
    "shipping_address.province": cart?.shipping_address?.province ?? "",
    "shipping_address.phone": cart?.shipping_address?.phone ?? "",
    email: cart?.email ?? customer?.email ?? "",
  })

  const countries = useMemo(
    () => cart?.region?.countries?.map((country) => country.iso_2).filter(Boolean) ?? [],
    [cart?.region]
  )

  const savedAddresses = useMemo(
    () =>
      (customer?.addresses ?? []).filter(
        (address) => address.country_code && countries.includes(address.country_code)
      ),
    [customer?.addresses, countries]
  )

  useEffect(() => {
    if (!cart) return
    setForm((previous) => ({
      ...previous,
      "shipping_address.first_name": cart.shipping_address?.first_name ?? previous["shipping_address.first_name"],
      "shipping_address.last_name": cart.shipping_address?.last_name ?? previous["shipping_address.last_name"],
      "shipping_address.address_1": cart.shipping_address?.address_1 ?? previous["shipping_address.address_1"],
      "shipping_address.postal_code": cart.shipping_address?.postal_code ?? previous["shipping_address.postal_code"],
      "shipping_address.city": cart.shipping_address?.city ?? previous["shipping_address.city"],
      "shipping_address.province": cart.shipping_address?.province ?? previous["shipping_address.province"],
      "shipping_address.phone": cart.shipping_address?.phone ?? previous["shipping_address.phone"],
      email: cart.email ?? previous.email,
    }))
  }, [cart])

  const set = (name: string) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((previous) => ({ ...previous, [name]: event.target.value }))

  const useSaved = (address: HttpTypes.StoreCustomerAddress) => {
    setForm((previous) => ({
      ...previous,
      "shipping_address.first_name": address.first_name ?? "",
      "shipping_address.last_name": address.last_name ?? "",
      "shipping_address.address_1": address.address_1 ?? "",
      "shipping_address.company": address.company ?? "",
      "shipping_address.postal_code": address.postal_code ?? "",
      "shipping_address.city": address.city ?? "",
      "shipping_address.province": address.province ?? "",
      "shipping_address.phone": address.phone ?? "",
    }))
  }

  return (
    <>
      {savedAddresses.length > 0 ? (
        <div className="mb-6 rounded-inner border border-hairline-light bg-sandal-50 p-4">
          <p className="text-[12.5px] text-clay-800">
            {customer?.first_name
              ? `Welcome back, ${customer.first_name}. Use a saved address?`
              : "Use a saved address?"}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {savedAddresses.map((address) => (
              <button
                key={address.id}
                type="button"
                onClick={() => useSaved(address)}
                className="rounded-full border border-hairline-light bg-white px-3 py-1.5 text-left text-[12px] text-clay-600 transition-colors hover:border-kumkum-500/40 hover:text-clay-800"
              >
                {address.address_1}, {address.city} {address.postal_code}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name">
          {({ id, describedBy }) => (
            <Input
              id={id}
              aria-describedby={describedBy}
              name="shipping_address.first_name"
              autoComplete="given-name"
              value={form["shipping_address.first_name"]}
              onChange={set("shipping_address.first_name")}
              data-testid="shipping-first-name-input"
            />
          )}
        </Field>
        <Field label="Last name">
          {({ id }) => (
            <Input
              id={id}
              name="shipping_address.last_name"
              autoComplete="family-name"
              value={form["shipping_address.last_name"]}
              onChange={set("shipping_address.last_name")}
              data-testid="shipping-last-name-input"
            />
          )}
        </Field>
        <Field label="Address" className="sm:col-span-2">
          {({ id }) => (
            <Input
              id={id}
              name="shipping_address.address_1"
              autoComplete="address-line1"
              value={form["shipping_address.address_1"]}
              onChange={set("shipping_address.address_1")}
              data-testid="shipping-address-input"
            />
          )}
        </Field>
        <Field label="Company" optional>
          {({ id }) => (
            <Input
              id={id}
              name="shipping_address.company"
              autoComplete="organization"
              value={form["shipping_address.company"]}
              onChange={set("shipping_address.company")}
              data-testid="shipping-company-input"
            />
          )}
        </Field>
        <Field label="Postal code">
          {({ id }) => (
            <Input
              id={id}
              name="shipping_address.postal_code"
              autoComplete="postal-code"
              inputMode="numeric"
              value={form["shipping_address.postal_code"]}
              onChange={set("shipping_address.postal_code")}
              data-testid="shipping-postal-code-input"
            />
          )}
        </Field>
        <Field label="City">
          {({ id }) => (
            <Input
              id={id}
              name="shipping_address.city"
              autoComplete="address-level2"
              value={form["shipping_address.city"]}
              onChange={set("shipping_address.city")}
              data-testid="shipping-city-input"
            />
          )}
        </Field>
        <Field label="State / Province">
          {({ id }) => (
            <Input
              id={id}
              name="shipping_address.province"
              autoComplete="address-level1"
              value={form["shipping_address.province"]}
              onChange={set("shipping_address.province")}
              data-testid="shipping-province-input"
            />
          )}
        </Field>
        <Field label="Phone">
          {({ id }) => (
            <Input
              id={id}
              name="shipping_address.phone"
              autoComplete="tel"
              value={form["shipping_address.phone"]}
              onChange={set("shipping_address.phone")}
              data-testid="shipping-phone-input"
            />
          )}
        </Field>
        <Field label="Email" hint="Order updates are sent here." className="sm:col-span-2">
          {({ id, describedBy }) => (
            <Input
              id={id}
              aria-describedby={describedBy}
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={set("email")}
              data-testid="shipping-email-input"
            />
          )}
        </Field>
      </div>

      {/* Country is fixed by the region; the field exists so the server action
          reads the same payload the starter expects. */}
      <select
        name="shipping_address.country_code"
        value={form["shipping_address.country_code"] ?? countries[0] ?? ""}
        onChange={(event) =>
          setForm((previous) => ({
            ...previous,
            "shipping_address.country_code": event.target.value,
          }))
        }
        className={cn("sr-only")}
        aria-hidden="true"
        tabIndex={-1}
        data-testid="shipping-country-select"
      >
        {countries.map((code) => (
          <option key={code} value={code}>
            {code?.toUpperCase()}
          </option>
        ))}
      </select>
      <input type="hidden" name="same_as_billing" value="on" />
    </>
  )
}
