import { MedusaError } from "@medusajs/framework/utils"
import { toCashfreeAmount } from "../../lib/cashfree/signature"
import type {
  CashfreeOrderStatus,
  CashfreePaymentAttempt,
} from "../../lib/cashfree/status"

const SANDBOX_BASE_URL = "https://sandbox.cashfree.com/pg"
const PRODUCTION_BASE_URL = "https://api.cashfree.com/pg"
const API_VERSION = "2026-01-01"
const REQUEST_TIMEOUT_MS = 10_000
const RETRY_DELAYS_MS = [300, 900]

export type CashfreeClientOptions = {
  environment: "sandbox" | "production"
  clientId: string
  clientSecret: string
}

export type CashfreeOrder = {
  order_id: string
  order_status: CashfreeOrderStatus
  /** What Cashfree actually collected: offers lower this below the cart total. */
  order_amount: number
  order_currency: string
  payment_session_id: string
  order_tags?: Record<string, string> | null
  payments?: CashfreePaymentAttempt[]
}

export type CashfreeRefund = {
  cf_refund_id?: string
  refund_id: string
  order_id: string
  refund_amount: number
  refund_status: "SUCCESS" | "PENDING" | "ONHOLD" | "CANCELLED" | "FAILED"
  refund_arn?: string | null
  refund_speed?: { requested?: string; processed?: string | null }
}

export type CreateCashfreeOrderInput = {
  orderId: string
  amount: number
  customer: {
    id: string
    email: string
    phone?: string | null
    name?: string | null
  }
  returnUrl: string
  notifyUrl?: string | null
  tags?: Record<string, string>
  note?: string
}

export type CreateCashfreeRefundInput = {
  refundId: string
  amount: number
  note?: string
  speed?: "STANDARD" | "INSTANT"
}

/** Network/timeout/5xx: the caller may retry or fall back. */
export class CashfreeUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "CashfreeUnavailableError"
  }
}

/**
 * Minimal Cashfree Payments v6 client. Only the calls this store needs, with
 * a hard timeout and bounded retries so checkout cannot hang on Cashfree.
 */
export class CashfreeClient {
  protected readonly baseUrl: string
  protected readonly clientId: string
  protected readonly clientSecret: string

  constructor(options: CashfreeClientOptions) {
    this.baseUrl =
      options.environment === "production"
        ? PRODUCTION_BASE_URL
        : SANDBOX_BASE_URL
    this.clientId = options.clientId
    this.clientSecret = options.clientSecret
  }

  async createOrder(input: CreateCashfreeOrderInput): Promise<CashfreeOrder> {
    const body: Record<string, unknown> = {
      order_id: input.orderId,
      order_amount: Number(toCashfreeAmount(input.amount)),
      order_currency: "INR",
      customer_details: {
        customer_id: input.customer.id,
        customer_email: input.customer.email,
        customer_phone: input.customer.phone ?? "9999999999",
        customer_name: input.customer.name ?? "",
      },
      order_meta: {
        return_url: input.returnUrl,
        ...(input.notifyUrl ? { notify_url: input.notifyUrl } : {}),
      },
      order_note: input.note ?? "",
    }

    if (input.tags && Object.keys(input.tags).length) {
      body.order_tags = input.tags
    }

    return this.request<CashfreeOrder>("POST", "/orders", body)
  }

  async fetchOrder(orderId: string): Promise<CashfreeOrder> {
    const order = await this.request<CashfreeOrder>("GET", `/orders/${orderId}`)

    // Cashfree omits attempts from the order payload. Load them so the shared
    // status mapping can tell a failed attempt from one still settling.
    if (!order.payments) {
      try {
        order.payments = await this.fetchPayments(orderId)
      } catch {
        // The order status alone is enough to authorize or capture; a payment
        // list outage must not block the payment flow.
        order.payments = []
      }
    }

    return order
  }

  async fetchPayments(orderId: string): Promise<CashfreePaymentAttempt[]> {
    return this.request<CashfreePaymentAttempt[]>(
      "GET",
      `/orders/${orderId}/payments`
    )
  }

  /** `order_status` is the only patchable field this store needs. */
  async terminateOrder(orderId: string): Promise<CashfreeOrder> {
    return this.request<CashfreeOrder>("PATCH", `/orders/${orderId}`, {
      order_status: "TERMINATED",
    })
  }

  async updateOrderAmount(
    orderId: string,
    amount: number
  ): Promise<CashfreeOrder> {
    return this.request<CashfreeOrder>("PATCH", `/orders/${orderId}`, {
      order_amount: Number(toCashfreeAmount(amount)),
    })
  }

  async createRefund(
    orderId: string,
    input: CreateCashfreeRefundInput
  ): Promise<CashfreeRefund> {
    return this.request<CashfreeRefund>("POST", `/orders/${orderId}/refunds`, {
      refund_id: input.refundId,
      refund_amount: Number(toCashfreeAmount(input.amount)),
      ...(input.note ? { refund_note: input.note } : {}),
      refund_speed: input.speed ?? "STANDARD",
    })
  }

  async fetchRefund(orderId: string, refundId: string): Promise<CashfreeRefund> {
    return this.request<CashfreeRefund>(
      "GET",
      `/orders/${orderId}/refunds/${refundId}`
    )
  }

  async listRefunds(orderId: string): Promise<CashfreeRefund[]> {
    const refunds = await this.request<CashfreeRefund[]>(
      "GET",
      `/orders/${orderId}/refunds`
    )
    return refunds ?? []
  }

  protected async request<T>(
    method: "GET" | "POST" | "PATCH",
    path: string,
    body?: unknown
  ): Promise<T> {
    let lastError: unknown

    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      try {
        return await this.requestOnce<T>(method, path, body)
      } catch (error) {
        lastError = error
        // Only transport failures, timeouts, 429 and 5xx are retried.
        // A 4xx (bad amount, duplicate id, closed order) is final.
        const retryable = error instanceof CashfreeUnavailableError

        if (!retryable || attempt === RETRY_DELAYS_MS.length) {
          throw error
        }

        await delay(RETRY_DELAYS_MS[attempt])
      }
    }

    throw lastError
  }

  protected async requestOnce<T>(
    method: "GET" | "POST" | "PATCH",
    path: string,
    body?: unknown
  ): Promise<T> {
    let response: Response

    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          "x-client-id": this.clientId,
          "x-client-secret": this.clientSecret,
          "x-api-version": API_VERSION,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
    } catch (error) {
      throw new CashfreeUnavailableError(
        `Cashfree did not respond: ${(error as Error).message}`
      )
    }

    const text = await response.text()
    const payload = text ? safeParse(text) : null

    if (!response.ok) {
      const message =
        (payload as { message?: string } | null)?.message ??
        `Cashfree returned HTTP ${response.status}`

      if (response.status === 429 || response.status >= 500) {
        throw new CashfreeUnavailableError(message)
      }

      // 4xx is a caller problem (bad amount, duplicate id, closed order).
      throw new MedusaError(MedusaError.Types.INVALID_DATA, message)
    }

    return payload as T
  }
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
