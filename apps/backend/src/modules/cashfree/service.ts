import {
  AbstractPaymentProvider,
  BigNumber,
  MedusaError,
  PaymentSessionStatus,
} from "@medusajs/framework/utils"
import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  ProviderWebhookPayload,
  RefundPaymentOutput,
  RefundPaymentInput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types"
import { collectedFrom } from "../../lib/cashfree/resolve-payment-state"
import {
  canStartNewAttempt,
  toPaymentSessionStatus,
  toSessionStatus,
  type CashfreeOrderLike,
} from "../../lib/cashfree/status"
import {
  computeRefundCap,
  verifyWebhookSignature,
} from "../../lib/cashfree/signature"
import {
  CashfreeClient,
  CashfreeUnavailableError,
  type CashfreeOrder,
} from "./client"

export type CashfreeOptions = {
  environment: "sandbox" | "production"
  clientId: string
  clientSecret: string
  returnUrl: string
  webhookUrl?: string
}

type InjectedDependencies = {
  logger: {
    info: (message: string) => void
    warn: (message: string) => void
    error: (message: string) => void
  }
}

/** Everything the provider remembers between calls, stored on the session. */
type CashfreeSessionData = {
  cashfree_order_id?: string
  payment_session_id?: string
  session_id?: string
  attempt?: number
  /** What Cashfree actually collected: an offer lowers this below the cart. */
  order_amount?: number
  order_status?: string
  last_refund_id?: string
  last_refund_status?: string
  last_refund_amount?: number
}

/**
 * Cashfree as a Medusa payment provider.
 *
 * Cashfree captures on a successful payment, so `authorizePayment` returns
 * `captured` and Medusa records the full cart total. A Cashfree-funded offer
 * lowers what Cashfree collects; that figure is kept only for the refund cap.
 */
class CashfreePaymentService extends AbstractPaymentProvider<CashfreeOptions> {
  static identifier = "cashfree"

  protected readonly logger_: InjectedDependencies["logger"]
  protected readonly options_: CashfreeOptions
  protected readonly client_: CashfreeClient

  constructor(container: InjectedDependencies, options: CashfreeOptions) {
    super(container as never, options)
    this.logger_ = container.logger
    this.options_ = options
    this.client_ = new CashfreeClient({
      environment: options.environment,
      clientId: options.clientId,
      clientSecret: options.clientSecret,
    })
  }

  static validateOptions(options: Record<string, unknown>): void {
    for (const key of ["clientId", "clientSecret", "returnUrl"] as const) {
      if (!options[key]) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Cashfree payment provider is missing "${key}". Set it in medusa-config.ts from the environment.`
        )
      }
    }
  }

  /**
   * One Cashfree order per Medusa payment session. The id is derived from the
   * session, so a retried or duplicated initiate reuses the same order rather
   * than creating a second payable one.
   */
  async initiatePayment(
    input: InitiatePaymentInput
  ): Promise<InitiatePaymentOutput> {
    const data = input.data as CashfreeSessionData
    const sessionId = data.session_id ?? ""

    if (!sessionId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Cashfree needs the Medusa payment session id to create its order."
      )
    }

    const existing = await this.fetchOrderOrNull(cashfreeOrderId(sessionId))

    if (existing && !canStartNewAttempt(existing.order_status)) {
      return {
        id: existing.order_id,
        data: sessionData(existing, sessionId, data),
      }
    }

    const order = await this.createOrder(input, sessionId, data.attempt ?? 0)

    return { id: order.order_id, data: sessionData(order, sessionId, data) }
  }

  /**
   * A cart refresh re-prices the session. The gateway order follows the cart
   * total while it is still ACTIVE. A new order is created only after the
   * previous one can no longer be paid, so there is never a second payable
   * order and never a second charge path.
   */
  async updatePayment(
    input: UpdatePaymentInput
  ): Promise<UpdatePaymentOutput> {
    const data = input.data as CashfreeSessionData
    const sessionId = data.session_id ?? ""

    if (!data.cashfree_order_id) {
      const created = await this.initiatePayment(
        input as unknown as InitiatePaymentInput
      )
      return { data: created.data }
    }

    const order = await this.fetchOrderOrNull(data.cashfree_order_id)

    if (!order) {
      const created = await this.initiatePayment(
        input as unknown as InitiatePaymentInput
      )
      return { data: created.data }
    }

    if (order.order_status === "PAID") {
      return { data: sessionData(order, sessionId, data) }
    }

    if (canStartNewAttempt(order.order_status)) {
      const attempt = (data.attempt ?? 0) + 1
      const replacement = await this.createOrder(input, sessionId, attempt)
      return {
        data: { ...sessionData(replacement, sessionId, data), attempt },
      }
    }

    if (Number(order.order_amount) !== Number(input.amount)) {
      const updated = await this.client_.updateOrderAmount(
        order.order_id,
        Number(input.amount)
      )
      return { data: sessionData(updated, sessionId, data) }
    }

    return { data: sessionData(order, sessionId, data) }
  }

  /**
   * A successful Cashfree payment is captured at the gateway, so Medusa is
   * told `captured`. A still-settling payment becomes `pending_authorization`,
   * which Medusa natively turns into an order awaiting payment.
   */
  async authorizePayment(
    input: AuthorizePaymentInput
  ): Promise<AuthorizePaymentOutput> {
    const data = input.data as CashfreeSessionData
    const order = await this.requireOrder(data)
    const status = toSessionStatus(order)
    const sessionId = data.session_id ?? ""

    if (status === "failed") {
      throw new MedusaError(
        MedusaError.Types.PAYMENT_AUTHORIZATION_ERROR,
        "The payment was not completed. The cart is saved, so you can try again."
      )
    }

    return {
      status: toPaymentSessionStatus(status),
      data: {
        ...sessionData(order, sessionId, data),
        captured: status === "captured",
      },
    }
  }

  /** Cashfree has no separate capture step for a paid order. */
  async capturePayment(
    input: CapturePaymentInput
  ): Promise<CapturePaymentOutput> {
    return { data: input.data }
  }

  /**
   * Order cancellation: a dead gateway order is left alone, an ACTIVE one is
   * terminated so it can never be paid.
   *
   * A PAID order is deliberately NOT refunded here. Medusa calls this method
   * both for a real order cancellation and as compensation when cart
   * completion fails, and in the compensation case the money may already back
   * a successfully created order. Refunds only ever happen through the
   * explicit `refundPayment` flow, so money is never returned implicitly.
   */
  async cancelPayment(
    input: CancelPaymentInput
  ): Promise<CancelPaymentOutput> {
    const data = input.data as CashfreeSessionData
    const order = await this.fetchOrderOrNull(data.cashfree_order_id ?? "")

    if (!order) {
      return { data: input.data }
    }

    if (order.order_status === "ACTIVE") {
      const terminated = await this.client_.terminateOrder(order.order_id)
      return {
        data: {
          ...input.data,
          ...sessionData(terminated, data.session_id ?? "", data),
        },
      }
    }

    if (order.order_status === "PAID") {
      this.logger_.warn(
        `Cashfree order ${order.order_id} is paid; a refund must be issued explicitly from the admin.`
      )
    }

    return { data: input.data }
  }

  async deletePayment(
    input: DeletePaymentInput
  ): Promise<DeletePaymentOutput> {
    const data = input.data as CashfreeSessionData
    const orderId = data.cashfree_order_id

    if (orderId) {
      const order = await this.fetchOrderOrNull(orderId)
      if (order?.order_status === "ACTIVE") {
        await this.client_.terminateOrder(orderId).catch((error) => {
          this.logger_.warn(
            `Could not terminate Cashfree order ${orderId}: ${(error as Error).message}`
          )
        })
      }
    }

    return { data: input.data }
  }

  /**
   * Refund with the offer-funded cap enforced before Cashfree is called.
   * Cashfree collected `order_amount`; refunds may never exceed it.
   */
  async refundPayment(
    input: RefundPaymentInput
  ): Promise<RefundPaymentOutput> {
    const data = input.data as CashfreeSessionData
    const order = await this.requireOrder(data)

    // Re-read both at refund time: the gateway is the source of truth.
    const [refunds, freshOrder] = await Promise.all([
      this.client_.listRefunds(order.order_id),
      this.client_.fetchOrder(order.order_id),
    ])

    const collected = collectedFrom(freshOrder).collected
    const otherRefunds = refunds.map((refund) => ({
      amount: Number(refund.refund_amount),
      status: refund.refund_status,
    }))
    const cap = computeRefundCap({ collectedAmount: collected, refunds: otherRefunds })
    const alreadyRefunded = Math.round((collected - cap) * 100) / 100
    // Medusa passes the refund's raw amount, which is `{ value, precision }`
    // for big-number columns, not a plain number.
    const requested = toMajorUnits(input.amount)

    if (requested > cap) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Cashfree recorded ${formatInr(collected)} for this payment, so you can refund up to ${formatInr(cap)} (${formatInr(alreadyRefunded)} already refunded).`
      )
    }

    const refundId =
      (input.context?.idempotency_key as string | undefined) ??
      `refund_${order.order_id}_${Date.now()}`

    const refund = await this.client_.createRefund(order.order_id, {
      refundId,
      amount: requested,
      note: "Refund from admin",
    })

    if (
      refund.refund_status === "FAILED" ||
      refund.refund_status === "CANCELLED"
    ) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Cashfree rejected the refund (${refund.refund_status}). Nothing was returned to the customer.`
      )
    }

    this.logger_.info(
      `Cashfree refund ${refund.refund_id} (${refund.refund_status}) for order ${order.order_id}`
    )

    // Medusa replaces the Payment record's data with this response wholesale,
    // so it must still carry the order id for the next refund or cancel.
    return {
      data: {
        ...data,
        last_refund_id: refund.refund_id,
        last_refund_status: refund.refund_status,
        last_refund_amount: Number(refund.refund_amount),
      },
    }
  }

  async retrievePayment(
    input: RetrievePaymentInput
  ): Promise<RetrievePaymentOutput> {
    const data = input.data as CashfreeSessionData
    const order = await this.fetchOrderOrNull(data.cashfree_order_id ?? "")
    return { data: order ? { ...input.data, ...order } : input.data }
  }

  async getPaymentStatus(
    input: GetPaymentStatusInput
  ): Promise<GetPaymentStatusOutput> {
    const data = input.data as CashfreeSessionData
    const order = await this.fetchOrderOrNull(data.cashfree_order_id ?? "")

    if (!order) {
      return { status: PaymentSessionStatus.PENDING }
    }

    return { status: toPaymentSessionStatus(toSessionStatus(order)) }
  }

  /**
   * Webhook ingress. Medusa has already answered Cashfree by the time this
   * runs, so an invalid signature throws and never reaches the payment flow.
   */
  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    const rawBody = toRawBodyString(payload.rawData)
    const headers = (payload.headers ?? {}) as Record<
      string,
      string | string[] | undefined
    >

    const valid = verifyWebhookSignature({
      signature: headerValue(headers["x-webhook-signature"]),
      timestamp: headerValue(headers["x-webhook-timestamp"]),
      rawBody,
      secret: this.options_.clientSecret,
    })

    if (!valid) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Invalid Cashfree webhook signature"
      )
    }

    const event = parseEvent(rawBody)

    // Refund bookkeeping belongs to the refund subscriber: the payment session
    // state machine must not move on a refund event.
    if (event?.type === "REFUND_STATUS_WEBHOOK") {
      return notSupported(0)
    }

    const orderId = event?.data?.order?.order_id

    if (!orderId) {
      return notSupported(0)
    }

    // Prefer the tag Cashfree echoes back; fall back to the deterministic id
    // convention so a webhook can never be dropped for a missing tag.
    const sessionId =
      event?.data?.order?.order_tags?.session_id ?? sessionIdFromOrderId(orderId)

    if (!sessionId) {
      return notSupported(0)
    }

    const order = await this.client_.fetchOrder(orderId)
    const amount = new BigNumber(order.order_amount)
    const status = toSessionStatus(
      order as unknown as CashfreeOrderLike
    )

    switch (status) {
      case "captured":
        return { action: "captured", data: { session_id: sessionId, amount } }
      case "canceled":
        return { action: "canceled", data: { session_id: sessionId, amount } }
      case "failed":
        return { action: "failed", data: { session_id: sessionId, amount } }
      default:
        return { action: "pending", data: { session_id: sessionId, amount } }
    }
  }

  protected async createOrder(
    input: InitiatePaymentInput | UpdatePaymentInput,
    sessionId: string,
    attempt: number
  ): Promise<CashfreeOrder> {
    const orderId = cashfreeOrderId(sessionId, attempt)

    return this.client_.createOrder({
      orderId,
      amount: Number(input.amount),
      customer: {
        id: input.context?.customer?.id ?? sessionId,
        email: input.context?.customer?.email ?? "customer@example.com",
        phone: input.context?.customer?.phone,
        name: [
          input.context?.customer?.first_name,
          input.context?.customer?.last_name,
        ]
          .filter(Boolean)
          .join(" "),
      },
      returnUrl: appendOrderId(this.options_.returnUrl, orderId),
      notifyUrl: this.options_.webhookUrl,
      tags: { session_id: sessionId },
    })
  }

  protected async requireOrder(
    data: CashfreeSessionData
  ): Promise<CashfreeOrder> {
    const order = await this.fetchOrderOrNull(data.cashfree_order_id ?? "")

    if (!order) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "The Cashfree order for this payment no longer exists."
      )
    }

    return order
  }

  /** A missing order is a state, not an outage: `null` says so. */
  protected async fetchOrderOrNull(
    orderId: string
  ): Promise<CashfreeOrder | null> {
    if (!orderId) {
      return null
    }

    try {
      return await this.client_.fetchOrder(orderId)
    } catch (error) {
      if (error instanceof CashfreeUnavailableError) {
        throw error
      }

      const notFound = /404|not found|does not exist|invalid order/i.test(
        (error as Error).message
      )
      if (notFound) {
        return null
      }

      throw error
    }
  }
}

/** Stable id: one session maps to one payable order per attempt. */
function cashfreeOrderId(sessionId: string, attempt = 0): string {
  return attempt === 0 ? `mds_${sessionId}` : `mds_${sessionId}_r${attempt}`
}

/** Recovers the Medusa session id from an order id built by `cashfreeOrderId`. */
function sessionIdFromOrderId(orderId: string): string | undefined {
  const match = /^mds_(.+?)(?:_r\d+)?$/.exec(orderId)
  return match?.[1]
}

function sessionData(
  order: CashfreeOrder,
  sessionId: string,
  previous: CashfreeSessionData
): CashfreeSessionData {
  return {
    ...previous,
    cashfree_order_id: order.order_id,
    payment_session_id: order.payment_session_id,
    session_id: sessionId,
    order_amount: Number(order.order_amount),
    order_status: order.order_status,
  }
}

function appendOrderId(returnUrl: string, orderId: string): string {
  const url = new URL(returnUrl)
  url.searchParams.set("order_id", orderId)
  return url.toString()
}

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount)
}

/**
 * Medusa's big-number columns reach a provider as `{ value, precision }` or as
 * a numeric string. Both mean major units here, so no scaling is applied.
 */
function toMajorUnits(amount: unknown): number {
  if (typeof amount === "number") {
    return amount
  }
  if (typeof amount === "string") {
    return Number(amount)
  }
  if (amount && typeof amount === "object" && "value" in amount) {
    return Number((amount as { value: string | number }).value)
  }
  return Number.NaN
}

function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function toRawBodyString(raw: unknown): string {
  if (typeof raw === "string") {
    return raw
  }
  if (Buffer.isBuffer(raw)) {
    return raw.toString("utf8")
  }
  if (raw && typeof raw === "object" && "type" in raw) {
    const bufferLike = raw as { type?: string; data?: number[] }
    if (bufferLike.type === "Buffer" && Array.isArray(bufferLike.data)) {
      return Buffer.from(bufferLike.data).toString("utf8")
    }
  }
  return typeof raw === "object" ? JSON.stringify(raw) : String(raw ?? "")
}

type CashfreeWebhookEvent = {
  type?: string
  data?: {
    order?: {
      order_id?: string
      order_tags?: Record<string, string> | null
      order_amount?: number
    }
    payment?: { payment_status?: string }
  }
}

function parseEvent(rawBody: string): CashfreeWebhookEvent | null {
  try {
    return JSON.parse(rawBody) as CashfreeWebhookEvent
  } catch {
    return null
  }
}

function notSupported(amount: number): WebhookActionResult {
  return {
    action: "not_supported",
    data: { session_id: "", amount: new BigNumber(amount) },
  }
}

export default CashfreePaymentService
