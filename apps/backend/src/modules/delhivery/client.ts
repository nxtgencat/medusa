/**
 * Minimal Delhivery client: the two read-only calls checkout needs.
 *
 * Delhivery answers with a surprising mix, so the parsing here is deliberately
 * strict — verified against the live API:
 *   - success: a JSON object (`delivery_codes`) or a JSON array (rate slab)
 *   - throttle: **HTTP 200** with an XML body mentioning "Request was throttled"
 *   - bad PIN / bad token: HTTP 400 / 401 with a JSON or plain-text error
 *   - embargo: a serviceable PIN whose `remarks` says "Embargo"
 *
 * A 200 is therefore not proof of success, and the caller must never treat an
 * unparseable body as a rate of zero.
 */
const DEFAULT_TIMEOUT_MS = 6000
const RETRY_DELAYS_MS = [400, 1200]

export type DelhiveryClientOptions = {
  token: string
  baseUrl: string
}

export type DelhiveryServiceability = {
  serviceable: boolean
  /** Delhivery's temporary non-serviceable flag, surfaced so it can be explained. */
  embargo: boolean
  cod: boolean
  stateCode?: string
  district?: string
}

export type DelhiveryRateInput = {
  /** `S` surface, `E` express. */
  mode: string
  originPin: string
  destinationPin: string
  chargeableGrams: number
  /** `Pre-paid` or `COD`; Delhivery bills a COD handling charge. */
  paymentMode: "Pre-paid" | "COD"
  length?: number
  width?: number
  height?: number
}

export type DelhiveryRate = {
  /** What Delhivery quoted, including GST. This is the figure passed through. */
  totalAmount: number
  /** The weight Delhivery actually billed for, which may exceed what we sent. */
  chargedWeightGrams: number
  zone?: string
}

export type DelhiveryTatInput = {
  originPin: string
  destinationPin: string
  /** `S` surface, `E` express. */
  mode: string
  /** `YYYY-MM-DD HH:mm`; Delhivery computes the date from it when given. */
  pickupDate?: string
}

export type DelhiveryTat = {
  /** Transit days from hand-over. */
  days: number
  /** Exact date Delhivery promises, already adjusted for Sundays and holidays. */
  expectedDeliveryDate?: string
}

/** Network failure, timeout, throttle or 5xx: the caller may retry or fall back. */
export class DelhiveryUnavailableError extends Error {
  /**
   * Some failures are final for this request (a rejected PIN, a malformed
   * shipment) and must not be retried, while still triggering the flat-rate
   * fallback rather than a thrown error.
   */
  readonly retryable: boolean

  constructor(message: string, options: { retryable?: boolean } = {}) {
    super(message)
    this.name = "DelhiveryUnavailableError"
    this.retryable = options.retryable ?? true
  }
}

/** The PIN is definitively not serviceable. Not an outage, so not retried. */
export class DelhiveryUnserviceableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "DelhiveryUnserviceableError"
  }
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export class DelhiveryClient {
  protected readonly token: string
  protected readonly baseUrl: string

  constructor(options: DelhiveryClientOptions) {
    this.token = options.token
    this.baseUrl = options.baseUrl.replace(/\/+$/, "")
  }

  /**
   * Whether Delhivery can deliver to a PIN code.
   *
   * An empty `delivery_codes` list is Delhivery's documented "not serviceable"
   * answer, while `remarks: "Embargo"` is a temporary hold. Both mean checkout
   * must not offer this destination, but only the first is permanent.
   */
  async checkServiceability(pin: string): Promise<DelhiveryServiceability> {
    const payload = await this.request<{
      delivery_codes?: Array<{
        postal_code?: {
          remarks?: string
          cod?: string
          pre_paid?: string
          state_code?: string
          district?: string
        }
      }>
    }>(`/c/api/pin-codes/json/?filter_codes=${encodeURIComponent(pin)}`)

    const entry = payload?.delivery_codes?.[0]?.postal_code

    if (!entry) {
      return { serviceable: false, embargo: false, cod: false }
    }

    const remarks = (entry.remarks ?? "").toLowerCase()
    const embargo = remarks.includes("embargo")

    return {
      serviceable: !embargo,
      embargo,
      cod: entry.cod === "Y",
      stateCode: entry.state_code,
      district: entry.district,
    }
  }

  /**
   * The estimated delivery window for one lane.
   *
   * Delhivery's TAT starts when the shipment is handed over, and the response
   * carries both the day count and an exact date (holidays and Sundays are
   * already skipped). `mot` must be the mode of transport: `S` surface, `E`
   * express. A `success: false` answer means the lane has no TAT (for example a
   * PIN that is not serviceable), which is not an outage.
   */
  async expectedTat(input: DelhiveryTatInput): Promise<DelhiveryTat | null> {
    const params = new URLSearchParams({
      origin_pin: input.originPin,
      destination_pin: input.destinationPin,
      mot: input.mode,
      pdt: "B2C",
    })

    if (input.pickupDate) {
      params.set("expected_pickup_date", input.pickupDate)
    }

    const payload = await this.request<{
      success?: boolean
      msg?: string
      data?: { tat?: number; expected_delivery_date?: string } | ""
    }>(`/api/dc/expected_tat?${params.toString()}`)

    if (!payload?.success || !payload.data) {
      return null
    }

    const days = Number(payload.data.tat)

    if (!Number.isFinite(days) || days <= 0) {
      return null
    }

    return {
      days: Math.round(days),
      expectedDeliveryDate: payload.data.expected_delivery_date,
    }
  }

  /**
   * The estimated shipping charge for one shipment.
   *
   * Delhivery's calculator takes the whole shipment as one `cgm` (chargeable
   * grams). It applies its own slab floor, so a 300 g parcel is billed at the
   * minimum slab.
   */
  async calculateRate(input: DelhiveryRateInput): Promise<DelhiveryRate> {
    const params = new URLSearchParams({
      md: input.mode,
      ss: "Delivered",
      o_pin: input.originPin,
      d_pin: input.destinationPin,
      cgm: String(Math.max(1, Math.round(input.chargeableGrams))),
      pt: input.paymentMode,
    })

    if (input.length && input.width && input.height) {
      params.set("l", String(Math.round(input.length)))
      params.set("b", String(Math.round(input.width)))
      params.set("h", String(Math.round(input.height)))
      params.set("ipkg_type", "box")
    }

    const payload = await this.request<
      Array<{ total_amount?: number; charged_weight?: number; zone?: string }>
    >(`/api/kinko/v1/invoice/charges/.json?${params.toString()}`)

    const slab = Array.isArray(payload) ? payload[0] : undefined
    const totalAmount = Number(slab?.total_amount)

    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      throw new DelhiveryUnavailableError(
        "Delhivery returned no shipping charge for this shipment"
      )
    }

    return {
      totalAmount,
      chargedWeightGrams: Number(slab?.charged_weight) || input.chargeableGrams,
      zone: slab?.zone,
    }
  }

  protected async request<T>(path: string): Promise<T> {
    let lastError: unknown

    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      try {
        return await this.requestOnce<T>(path)
      } catch (error) {
        lastError = error

        if (
          !(error instanceof DelhiveryUnavailableError) ||
          !error.retryable ||
          attempt === RETRY_DELAYS_MS.length
        ) {
          throw error
        }

        await delay(RETRY_DELAYS_MS[attempt])
      }
    }

    throw lastError
  }

  protected async requestOnce<T>(path: string): Promise<T> {
    let response: Response

    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: "GET",
        headers: { Authorization: `Token ${this.token}` },
        signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
      })
    } catch (error) {
      throw new DelhiveryUnavailableError(
        `Delhivery did not respond: ${(error as Error).message}`
      )
    }

    const text = await (response.text?.() ?? Promise.resolve(""))

    // Delhivery throttles with HTTP 200 and an XML body. Checking the status
    // first would treat that as a successful, empty quote.
    if (isThrottled(text)) {
      throw new DelhiveryUnavailableError("Delhivery rate limit reached")
    }

    if (response.status === 401 || response.status === 403) {
      throw new DelhiveryUnavailableError(
        "Delhivery rejected the API token",
        { retryable: false }
      )
    }

    if (response.status >= 500) {
      throw new DelhiveryUnavailableError(
        `Delhivery is unavailable (HTTP ${response.status})`
      )
    }

    const payload = parseJson(text)

    if (response.status === 400) {
      // A syntactically valid but unserviceable PIN is Delhivery's 400. The
      // serviceability call is the source of truth, so this is an outage of
      // the rating endpoint rather than a customer-facing "unserviceable".
      throw new DelhiveryUnavailableError(
        `Delhivery rejected the request (HTTP 400): ${errorText(payload, text)}`,
        { retryable: false }
      )
    }

    if (!response.ok) {
      throw new DelhiveryUnavailableError(
        `Delhivery returned HTTP ${response.status}: ${errorText(payload, text)}`,
        { retryable: false }
      )
    }

    if (payload === null) {
      // A 200 that is not JSON is either an error page or an unannounced
      // throttle; either way there is no quote to read.
      throw new DelhiveryUnavailableError(
        `Delhivery returned an unreadable response: ${errorText(null, text)}`
      )
    }

    if (
      !Array.isArray(payload) &&
      typeof (payload as { error?: unknown }).error === "string"
    ) {
      throw new DelhiveryUnavailableError(
        `Delhivery error: ${(payload as { error: string }).error}`,
        { retryable: false }
      )
    }

    return payload as T
  }
}

function isThrottled(text: string): boolean {
  return /request was throttled/i.test(text)
}

function parseJson(text: string): unknown | null {
  if (!text) {
    return null
  }

  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function errorText(payload: unknown, raw: string): string {
  if (payload && typeof (payload as { error?: unknown }).error === "string") {
    return (payload as { error: string }).error
  }

  const compact = raw.replace(/\s+/g, " ").trim()
  return compact.length > 200 ? `${compact.slice(0, 200)}...` : compact
}

/** Empty list = Delhivery does not serve the PIN at all. */
export function isNotServiceable(
  serviceability: DelhiveryServiceability
): boolean {
  return !serviceability.serviceable
}
