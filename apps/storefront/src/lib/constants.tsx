import { CreditCard } from "@medusajs/icons"
import React from "react"

/* Map of payment provider_id to their title and icon. Add in any payment providers you want to use. */
export const paymentInfoMap: Record<
  string,
  { title: string; icon: React.JSX.Element }
> = {
  pp_stripe_stripe: {
    title: "Credit card",
    icon: <CreditCard />,
  },
  pp_system_default: {
    title: "Cash on delivery",
    icon: <CreditCard />,
  },
  pp_cashfree_cashfree: {
    title: "UPI, cards and netbanking",
    icon: <CreditCard />,
  },
  // Add more payment providers here
}

export const CASHFREE_PROVIDER_ID = "pp_cashfree_cashfree"

/*
 * Medusa Payments registers one provider per payment account, with the ID
 * `pp_medusa-payments_{account}`, where `{account}` is the Medusa Cloud payment account ID.
 */
const MEDUSA_PAYMENTS_PREFIX = "pp_medusa-payments_"

const medusaPaymentsInfo = {
  title: "Credit card",
  icon: <CreditCard />,
}

/*
 * Adyen registers its provider with the ID `pp_adyen_{id}`, where `{id}` is the ID set in
 * `medusa-config.ts`. Its Drop-in offers cards, Apple Pay, and Google Pay.
 */
const ADYEN_PREFIX = "pp_adyen_"

const adyenInfo = {
  title: "Card, Apple Pay, or Google Pay",
  icon: <CreditCard />,
}

/**
 * Short, honest descriptions for the payment providers the store can offer.
 * Titles and brand icons stay in the starter's payment map; this only adds the
 * one line of explanation the checkout step shows under each option.
 */
export const paymentDescription = (providerId?: string): string => {
  if (!providerId) return ""
  if (isCashfree(providerId)) return "UPI, cards, netbanking and wallets, secured by Cashfree."
  if (isStripeLike(providerId)) return "Cards and supported wallets, secured by Stripe."
  if (isAdyen(providerId)) return "Cards, Apple Pay or Google Pay, secured by Adyen."
  if (isManual(providerId)) return "Pay in cash when the courier arrives."
  return "The order is placed with this method."
}

export const getPaymentInfo = (providerId?: string) => {
  if (!providerId) {
    return undefined
  }

  if (isMedusaPayments(providerId)) {
    return medusaPaymentsInfo
  }

  if (isAdyen(providerId)) {
    return adyenInfo
  }

  return paymentInfoMap[providerId]
}

export const isAdyen = (providerId?: string) => {
  return !!providerId?.startsWith(ADYEN_PREFIX)
}

export const isMedusaPayments = (providerId?: string) => {
  return !!providerId?.startsWith(MEDUSA_PAYMENTS_PREFIX)
}

// Medusa Payments returns the Stripe account that holds the payment, which Stripe.js has to be initialized with.
// It isn't derived from the provider ID, as non-production environments take payments with a sandbox account.
export const getMedusaPaymentsAccount = (paymentSession?: {
  provider_id: string
  data?: Record<string, unknown>
}) => {
  const account = paymentSession?.data?.stripe_account
  return isMedusaPayments(paymentSession?.provider_id) &&
    typeof account === "string"
    ? account
    : undefined
}

// This only checks if it is native stripe or medusa payments for card payments, it ignores the other stripe-based providers
export const isStripeLike = (providerId?: string) => {
  return providerId?.startsWith("pp_stripe_") || isMedusaPayments(providerId)
}

export const isPaypal = (providerId?: string) => {
  return providerId?.startsWith("pp_paypal")
}
export const isManual = (providerId?: string) => {
  return providerId?.startsWith("pp_system_default")
}

/** Cashfree renders its own checkout; the storefront only opens it. */
export const isCashfree = (providerId?: string) => {
  return providerId === CASHFREE_PROVIDER_ID
}

// Add currencies that don't need to be divided by 100
export const noDivisionCurrencies = [
  "krw",
  "jpy",
  "vnd",
  "clp",
  "pyg",
  "xaf",
  "xof",
  "bif",
  "djf",
  "gnf",
  "kmf",
  "mga",
  "rwf",
  "xpf",
  "htg",
  "vuv",
  "xag",
  "xdr",
  "xau",
]
