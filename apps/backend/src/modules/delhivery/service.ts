import type {
  CalculateShippingOptionPriceContext,
  CalculatedShippingOptionPrice,
  CreateFulfillmentResult,
  CreateShippingOptionDTO,
  FulfillmentItemDTO,
  FulfillmentOrderDTO,
  Logger,
  MedusaContainer,
} from "@medusajs/framework/types"
import {
  AbstractFulfillmentProviderService,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  chargeableWeight,
  type ShippableItem,
} from "../../lib/delhivery/weight"
import { retailShippingAmount } from "../../lib/delhivery/pricing"
import {
  DelhiveryClient,
  DelhiveryUnavailableError,
  DelhiveryUnserviceableError,
} from "./client"

/**
 * Delhivery as a Medusa fulfillment provider, used only to quote checkout
 * shipping. Fulfilments stay manual: the admin creates them and enters the AWB
 * in Medusa, and no shipment, manifest or pickup is created through the API.
 */

const CACHE_TTL_SECONDS = 300
const CACHE_KEY_PREFIX = "delhivery"

/** The two billing modes Delhivery's calculator accepts (`md`). */
const MODES = {
  surface: {
    mode: "S",
    label: "Delhivery Surface",
    description: "Economy delivery in 4-7 business days.",
    /**
     * Only used when an option carries an unusable `md`, so the mode cannot be
     * identified. A carrier-equivalent figure, not a retail price: packaging
     * and the x9 rounding are applied to it like any live quote.
     */
    fallbackAmount: 69,
  },
  express: {
    mode: "E",
    label: "Delhivery Express",
    description: "Priority delivery in 1-3 business days.",
    fallbackAmount: 169,
  },
} as const

type ModeKey = keyof typeof MODES
type Mode = (typeof MODES)[ModeKey]

export type DelhiveryOptions = {
  token: string
  baseUrl: string
  /** Origin PIN: the warehouse checkout ships from. */
  originPin: string
  /** Flat charge used when Delhivery cannot be reached, per mode. */
  fallbackSurfaceAmount: number
  fallbackExpressAmount: number
  /**
   * Packing and handling added to every carrier cost before rounding, in
   * rupees. It is the same for all modes because a parcel needs the same box,
   * filler and time either way. Kept in env so it can change without a deploy.
   */
  packagingAmount: number
  /**
   * Extra charged for express before rounding, in rupees. Delhivery's own
   * premium on a short lane can be ₹2, which disappears once packaging and the
   * x9 rounding are applied and would leave both options priced identically.
   */
  expressPremiumAmount: number
  /** Percentage added on top of carrier + packaging. 0 leaves it unchanged. */
  markupPercent: number
  /**
   * Most that surface will ever cost, in rupees. Protects a bulky or heavy cart
   * from a quote that looks like a mistake.
   */
  maxSurfaceAmount: number
  /** Most that express will ever cost, in rupees. */
  maxExpressAmount: number
}

type InjectedDependencies = {
  logger: Logger
  [key: string]: unknown
}

type CacheLike = {
  get<T>(key: string): Promise<T | null>
  set(key: string, data: unknown, ttl?: number): Promise<void>
}

/**
 * What this provider returns for one option.
 *
 * `calculated_amount` is deliberately optional. Medusa's provider docs define
 * the contract: "if this method throws an error, or returns a result without a
 * `calculated_amount`, the shipping option's price can't be resolved" — which
 * disables the option and drops it on refresh. Returning `0` instead would be
 * read as free shipping and let an unserviceable PIN through, so the absence of
 * an amount is the correct signal even though the published type declares it
 * required.
 */
type DelhiveryPrice = {
  calculated_amount?: number
  is_calculated_price_tax_inclusive: boolean
  fallback?: boolean
  unserviceable?: boolean
  reason?: string
  /** Transit days from Delhivery's TAT API, when it answered. */
  estimated_days?: number
  /** Exact date Delhivery promises, ISO `YYYY-MM-DD`. */
  expected_delivery_date?: string
}

const modeForOption = (optionData: Record<string, unknown>): Mode | null => {
  const requested = String(optionData?.md ?? "").toUpperCase()

  return (
    Object.values(MODES).find((candidate) => candidate.mode === requested) ??
    null
  )
}

const modeKeyForOption = (
  optionData: Record<string, unknown>
): ModeKey | null => {
  const requested = String(optionData?.md ?? "").toUpperCase()
  const entry = (Object.entries(MODES) as Array<[ModeKey, Mode]>).find(
    ([, candidate]) => candidate.mode === requested
  )

  return entry?.[0] ?? null
}

const normalizePin = (value: unknown): string | null => {
  const digits = String(value ?? "").replace(/\D/g, "")
  return /^\d{6}$/.test(digits) ? digits : null
}

/**
 * Delhivery computes the promised date from the pickup date, so the estimate
 * has to start from when the parcel would actually leave: same day before the
 * warehouse cut-off, otherwise the next day. Delhivery's own format is
 * `YYYY-MM-DD HH:mm`.
 */
const PICKUP_CUTOFF_HOUR = 15

function nextPickupWindow(now: Date = new Date()): string {
  const pickup = new Date(now.getTime())

  if (pickup.getHours() >= PICKUP_CUTOFF_HOUR) {
    pickup.setDate(pickup.getDate() + 1)
  }

  const pad = (value: number) => String(value).padStart(2, "0")

  return `${pickup.getFullYear()}-${pad(pickup.getMonth() + 1)}-${pad(
    pickup.getDate()
  )} 10:00`
}

class DelhiveryFulfillmentService extends AbstractFulfillmentProviderService {
  static identifier = "delhivery"

  protected readonly logger_: Logger
  protected readonly options_: DelhiveryOptions
  protected readonly client_: DelhiveryClient
  protected readonly cache_: CacheLike | null

  constructor(container: InjectedDependencies, options: DelhiveryOptions) {
    super()

    this.logger_ = container.logger
    this.options_ = options
    this.client_ = new DelhiveryClient({
      token: options.token,
      baseUrl: options.baseUrl,
    })
    this.cache_ = resolveCache(container)
  }

  static validateOptions(options: Record<string, unknown>): void {
    for (const key of ["token", "baseUrl", "originPin"] as const) {
      if (!options[key]) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Delhivery fulfillment provider is missing "${key}". Set it in medusa-config.ts from the environment.`
        )
      }
    }
  }

  /**
   * The fulfillment options an admin picks from when building a shipping
   * option. `md` is stored on the shipping option, so the mode travels with it.
   */
  async getFulfillmentOptions(): Promise<
    Array<{ id: string; name: string; description: string; md: string }>
  > {
    return Object.entries(MODES).map(([key, mode]) => ({
      id: key,
      name: mode.label,
      description: mode.description,
      md: mode.mode,
    }))
  }

  async validateOption(data: Record<string, unknown>): Promise<boolean> {
    return modeForOption(data) !== null
  }

  async canCalculate(data: CreateShippingOptionDTO): Promise<boolean> {
    // Medusa passes the shipping option itself here; its `data` holds the mode.
    const optionData =
      (data as { data?: Record<string, unknown> }).data ??
      (data as unknown as Record<string, unknown>)

    return modeForOption(optionData) !== null
  }

  /**
   * Quote one shipping option for a cart.
   *
   * Medusa's declared return type requires `calculated_amount`, but its
   * provider contract defines a missing amount as "cannot resolve": the option
   * is disabled and dropped on refresh. Returning `0` for an unserviceable PIN
   * would instead be read as free shipping, so the narrower internal type is
   * the honest one and the cast to the framework's type stays in one place.
   */
  async calculatePrice(
    optionData: Record<string, unknown>,
    _data: Record<string, unknown>,
    context: CalculateShippingOptionPriceContext
  ): Promise<CalculatedShippingOptionPrice> {
    return (await this.quotePrice(
      optionData,
      context
    )) as unknown as CalculatedShippingOptionPrice
  }

  /**
   * Delhivery's charge is passed through, plus any configured markup. If
   * Delhivery cannot be reached the configured flat charge is returned instead:
   * blocking checkout on a carrier outage loses more orders than a slightly
   * wrong shipping price, and `fallback` lets the storefront say so.
   *
   * This never throws for a pricing problem. Medusa calculates every option in
   * one `promiseAll`, so a throw here would remove *both* shipping methods and
   * dead-end checkout.
   */
  protected async quotePrice(
    optionData: Record<string, unknown>,
    context: CalculateShippingOptionPriceContext
  ): Promise<DelhiveryPrice> {
    const modeKey = modeKeyForOption(optionData)

    if (!modeKey) {
      // A misconfigured option must still price; the admin fixes the option.
      return {
        calculated_amount: retailShippingAmount({
          carrierAmount: MODES.surface.fallbackAmount,
          packagingAmount: this.options_.packagingAmount,
          markupPercent: this.options_.markupPercent,
          maxAmount: this.options_.maxSurfaceAmount,
        }),
        is_calculated_price_tax_inclusive: true,
        fallback: true,
        reason: "unknown_mode",
      }
    }

    const mode = MODES[modeKey]
    const fallback = (): DelhiveryPrice => ({
      // No speed premium here: these figures are set by the operator, who can
      // choose the express number directly. The premium exists only to keep a
      // live express quote visibly above surface when Delhivery's own gap is a
      // rupee or two.
      calculated_amount: retailShippingAmount({
        carrierAmount: this.fallbackAmountFor(modeKey),
        packagingAmount: this.options_.packagingAmount,
        markupPercent: this.options_.markupPercent,
        maxAmount: this.maxAmountFor(modeKey),
      }),
      is_calculated_price_tax_inclusive: true,
      fallback: true,
      reason: "delhivery_unavailable",
    })

    const destinationPin = normalizePin(context?.shipping_address?.postal_code)

    if (!destinationPin) {
      // Nothing to quote without a 6-digit PIN, and a flat price would imply a
      // deliverable address. The delivery step is gated on the PIN anyway.
      return {
        is_calculated_price_tax_inclusive: true,
        unserviceable: true,
        reason: "missing_postal_code",
      }
    }

    const weight = chargeableWeight((context?.items ?? []) as ShippableItem[])

    // Always quoted as prepaid. Medusa prices shipping at the delivery step,
    // before a payment method exists, and this context carries no payment
    // collection, so a COD-specific rate could never be requested. Delhivery's
    // COD handling charge is absorbed rather than guessed at; see todo.md.
    const paymentMode = "Pre-paid" as const

    try {
      const serviceability = await this.cached(
        `serviceability:${destinationPin}`,
        () => this.client_.checkServiceability(destinationPin)
      )

      if (!serviceability.serviceable) {
        return {
          is_calculated_price_tax_inclusive: true,
          unserviceable: true,
          reason: serviceability.embargo ? "embargo" : "not_serviceable",
        }
      }

      const rate = await this.cached(
        [
          "rate",
          mode.mode,
          this.options_.originPin,
          destinationPin,
          weight.grams,
          paymentMode,
        ].join(":"),
        () =>
          this.client_.calculateRate({
            mode: mode.mode,
            originPin: this.options_.originPin,
            destinationPin,
            chargeableGrams: weight.grams,
            paymentMode,
          })
      )

      // Delhivery quotes rupees and paise. Packaging and the ₹x9 rounding are
      // applied here so the customer sees a price, not a carrier invoice; see
      // lib/delhivery/pricing.ts for why the order of those steps matters.
      const amount = retailShippingAmount({
        carrierAmount: rate.totalAmount,
        packagingAmount: this.options_.packagingAmount,
        speedPremiumAmount:
          modeKey === "express" ? this.options_.expressPremiumAmount : 0,
        markupPercent: this.options_.markupPercent,
        maxAmount:
          modeKey === "express"
            ? this.options_.maxExpressAmount
            : this.options_.maxSurfaceAmount,
      })

      // A carrier answer that cannot become a price is treated as unavailable
      // rather than as free shipping: 0 would be read as "no charge".
      if (amount <= 0) {
        return fallback()
      }

      // The transit estimate is an extra, not part of the price: when it is
      // unavailable the quote is still valid, so it must never fail the cart.
      const tat = await this.estimatedTat(mode.mode, destinationPin)

      return {
        calculated_amount: amount,
        is_calculated_price_tax_inclusive: true,
        ...(tat
          ? {
              estimated_days: tat.days,
              expected_delivery_date: tat.expectedDeliveryDate,
            }
          : {}),
      }
    } catch (error) {
      if (error instanceof DelhiveryUnserviceableError) {
        return {
          is_calculated_price_tax_inclusive: true,
          unserviceable: true,
          reason: "not_serviceable",
        }
      }

      this.logger_.warn(
        `Delhivery could not quote ${mode.mode} to ${destinationPin}: ${
          (error as Error).message
        }. Using the flat fallback charge.`
      )

      return fallback()
    }
  }

  /**
   * No Delhivery call: this store ships manually. The AWB is entered by the
   * admin in Medusa's own shipment flow, which stores it as a native
   * FulfillmentLabel; it is not this provider's to hold.
   */
  async validateFulfillmentData(
    _optionData: Record<string, unknown>,
    data: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    return data ?? {}
  }

  async createFulfillment(
    data: Record<string, unknown>,
    _items: Partial<Omit<FulfillmentItemDTO, "fulfillment">>[],
    _order: Partial<FulfillmentOrderDTO> | undefined,
    _fulfillment: Partial<unknown>,
    additionalData?: Record<string, unknown>
  ): Promise<CreateFulfillmentResult> {
    // Nothing is booked with Delhivery, so the fulfillment carries only what
    // the admin supplied. The shipping method's mode is kept so a future
    // shipment integration knows which service was sold.
    return {
      data: { ...(data ?? {}), ...(additionalData ?? {}) },
      labels: [],
    }
  }

  /** Nothing was booked with Delhivery, so there is nothing to cancel. */
  async cancelFulfillment(): Promise<Record<string, unknown>> {
    return {}
  }

  async createReturnFulfillment(): Promise<CreateFulfillmentResult> {
    return { data: {}, labels: [] }
  }

  async getFulfillmentDocuments(): Promise<never[]> {
    return []
  }

  async getReturnDocuments(): Promise<never[]> {
    return []
  }

  async getShipmentDocuments(): Promise<never[]> {
    return []
  }

  protected fallbackAmountFor(modeKey: ModeKey): number {
    return modeKey === "express"
      ? this.options_.fallbackExpressAmount
      : this.options_.fallbackSurfaceAmount
  }

  /** The ceiling for a mode, so the fallback cannot exceed it either. */
  protected maxAmountFor(modeKey: ModeKey): number {
    return modeKey === "express"
      ? this.options_.maxExpressAmount
      : this.options_.maxSurfaceAmount
  }

  /**
   * Transit days for a lane, cached like the rate. Delhivery's TAT starts at
   * hand-over, and the pickup date is passed so the promised date accounts for
   * the days before dispatch.
   *
   * Any failure returns null: a delivery estimate is a helpful extra, never a
   * reason to withhold a price or fail checkout.
   */
  protected async estimatedTat(
    mode: string,
    destinationPin: string
  ): Promise<{ days: number; expectedDeliveryDate?: string } | null> {
    try {
      return await this.cached(
        `tat:${mode}:${this.options_.originPin}:${destinationPin}`,
        async () =>
          this.client_.expectedTat({
            originPin: this.options_.originPin,
            destinationPin,
            mode,
            pickupDate: nextPickupWindow(),
          })
      )
    } catch (error) {
      this.logger_.warn(
        `Delhivery TAT unavailable for ${mode} to ${destinationPin}: ${
          (error as Error).message
        }`
      )
      return null
    }
  }

  /**
   * Delhivery's rate endpoint is metered and both routes are read-only, so a
   * short TTL is safe: prices stay stable through a checkout session without
   * going stale for long after a tariff change.
   */
  protected async cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    if (!this.cache_) {
      return load()
    }

    const cacheKey = `${CACHE_KEY_PREFIX}:${key}`

    try {
      const hit = await this.cache_.get<T>(cacheKey)
      if (hit != null) {
        return hit
      }
    } catch {
      // A cache outage must not fail a cart.
    }

    const value = await load()

    try {
      await this.cache_.set(cacheKey, value, CACHE_TTL_SECONDS)
    } catch {
      // Cache writes are best-effort.
    }

    return value
  }
}

/**
 * `container.resolve` throws for an unregistered key and the cache module is
 * optional in `medusa-config.ts`, so probing for it is the only safe read.
 */
function resolveCache(container: InjectedDependencies): CacheLike | null {
  try {
    const cache = (
      container as unknown as MedusaContainer
    ).resolve(Modules.CACHE) as CacheLike

    return typeof cache?.get === "function" ? cache : null
  } catch {
    return null
  }
}

export default DelhiveryFulfillmentService
export { DelhiveryUnavailableError }
