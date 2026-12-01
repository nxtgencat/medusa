import {
  formatINR,
  renderEmail,
  type EmailBlock,
  type EmailItem,
  type RenderedEmail,
} from "./layout"

/**
 * Every customer email, built from the shared blocks in `layout.ts`.
 *
 * Rules applied to all of them:
 *  - the subject carries the order number, so it is findable later;
 *  - one purpose, one action;
 *  - amounts in ₹, never a gateway code or an internal id;
 *  - no marketing, no upsell.
 */

export type OrderEmailAddress = {
  first_name?: string | null
  last_name?: string | null
  company?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
}

export type OrderEmailItem = EmailItem

export type OrderEmailInput = {
  orderNumber: string
  email: string
  items: OrderEmailItem[]
  subtotal: string
  shipping: string
  discount?: string
  total: string
  shippingMethod?: string | null
  paymentLabel: string
  address?: OrderEmailAddress | null
  orderUrl?: string
  expectedDelivery?: string | null
}

const addressLines = (address?: OrderEmailAddress | null): string[] => {
  if (!address) {
    return []
  }

  return [
    [address.first_name, address.last_name].filter(Boolean).join(" "),
    address.company,
    address.address_1,
    address.address_2,
    [address.postal_code, address.city].filter(Boolean).join(" "),
    [address.province, (address.country_code ?? "").toUpperCase()]
      .filter(Boolean)
      .join(", "),
  ].filter((line): line is string => Boolean(line && line.trim()))
}

const addressBlock = (address?: OrderEmailAddress | null): EmailBlock[] => {
  const lines = addressLines(address)

  if (!lines.length) {
    return []
  }

  return [
    { type: "heading", text: "Delivery address" },
    { type: "paragraph", text: lines.join("\n") },
  ]
}

/**
 * The summary lines for an order.
 *
 * Medusa v2's `subtotal` already **includes** shipping, so using it next to a
 * shipping line double-counts and makes the arithmetic look wrong. The goods
 * figure is `item_total`; the lines are built so subtotal + shipping − discount
 * equals the total.
 */
const summaryBlocks = (input: OrderEmailInput): EmailBlock[] => {
  const lines = [{ label: "Items", value: input.subtotal }]

  if (input.discount) {
    lines.push({ label: "Discount", value: input.discount })
  }

  lines.push(
    { label: "Shipping", value: input.shipping },
    { label: "Total", value: input.total }
  )

  return [{ type: "lines", lines }, { type: "items", items: input.items }]
}

const methodBlocks = (input: OrderEmailInput): EmailBlock[] => [
  { type: "heading", text: "Delivery" },
  {
    type: "lines",
    lines: [
      { label: "Method", value: input.shippingMethod ?? "Standard" },
      { label: "Payment", value: input.paymentLabel },
      ...(input.expectedDelivery
        ? [{ label: "Expected", value: input.expectedDelivery }]
        : []),
    ],
  },
]

/** Order placed, whether paid up front or cash on delivery. */
export function orderPlacedEmail(input: OrderEmailInput): RenderedEmail {
  return renderEmail({
    subject: `Order #${input.orderNumber} confirmed`,
    preheader: `We have your order #${input.orderNumber}.`,
    blocks: [
      { type: "heading", text: "Thanks, your order is confirmed" },
      {
        type: "paragraph",
        text: `Order #${input.orderNumber} is with us and being prepared.`,
      },
      ...summaryBlocks(input),
      ...methodBlocks(input),
      { type: "divider" },
      ...addressBlock(input.address),
      {
        type: "note",
        text: "We will email you again as soon as your parcel is on its way.",
      },
      ...(input.orderUrl
        ? [
            {
              type: "button" as const,
              label: "View your order",
              href: input.orderUrl,
            },
          ]
        : []),
    ],
  })
}

/** Payment is still settling; the customer must not pay again. */
export function paymentPendingEmail(
  input: OrderEmailInput & { amount: string }
): RenderedEmail {
  return renderEmail({
    subject: `Order #${input.orderNumber}: payment is being confirmed`,
    preheader: "Your payment is still being confirmed. Please do not pay again.",
    blocks: [
      { type: "heading", text: "Payment is being confirmed" },
      {
        type: "paragraph",
        text: `We have received your order #${input.orderNumber}, and your payment of ${input.amount} is still being confirmed by the bank.`,
      },
      { type: "note", text: "Please do not pay again." },
      {
        type: "paragraph",
        text: "This usually takes a few minutes. We will email you the moment it clears, and your order is already reserved.",
      },
      ...summaryBlocks(input),
      ...(input.orderUrl
        ? [
            {
              type: "button" as const,
              label: "View your order",
              href: input.orderUrl,
            },
          ]
        : []),
    ],
  })
}

/** Payment that cleared after checkout (UPI/bank settlement). */
export function paymentConfirmedEmail(input: OrderEmailInput): RenderedEmail {
  return renderEmail({
    subject: `Order #${input.orderNumber}: payment confirmed`,
    preheader: "Your payment cleared and your order is confirmed.",
    blocks: [
      { type: "heading", text: "Payment confirmed" },
      {
        type: "paragraph",
        text: `Your payment for order #${input.orderNumber} has cleared, so there is nothing more to do. We are preparing your order.`,
      },
      ...summaryBlocks(input),
      ...methodBlocks(input),
      {
        type: "note",
        text: "You will get another email when your parcel leaves our warehouse.",
      },
      ...(input.orderUrl
        ? [
            {
              type: "button" as const,
              label: "View your order",
              href: input.orderUrl,
            },
          ]
        : []),
    ],
  })
}

/** Order cancelled by the store or the customer. */
export function orderCanceledEmail(
  input: OrderEmailInput & { refundNote?: string }
): RenderedEmail {
  return renderEmail({
    subject: `Order #${input.orderNumber} has been cancelled`,
    preheader: `Order #${input.orderNumber} has been cancelled.`,
    blocks: [
      { type: "heading", text: "Your order has been cancelled" },
      {
        type: "paragraph",
        text: `Order #${input.orderNumber} has been cancelled and will not be shipped.`,
      },
      ...(input.refundNote
        ? [{ type: "note" as const, text: input.refundNote }]
        : []),
      { type: "items", items: input.items },
      {
        type: "lines",
        lines: [
          { label: "Order total", value: input.total },
          { label: "Payment", value: input.paymentLabel },
        ],
      },
    ],
  })
}

/** Parcel handed to the carrier; includes the AWB and tracking link. */
export function shipmentEmail(
  input: OrderEmailInput & {
    awb?: string | null
    trackingUrl?: string | null
    carrier?: string
  }
): RenderedEmail {
  const carrier = input.carrier ?? "Delhivery"

  return renderEmail({
    subject: `Order #${input.orderNumber} is on its way`,
    preheader: input.awb
      ? `Your ${carrier} tracking number is ${input.awb}.`
      : `Order #${input.orderNumber} has been shipped.`,
    blocks: [
      { type: "heading", text: "Your order is on its way" },
      {
        type: "paragraph",
        text: `Order #${input.orderNumber} has left our warehouse with ${carrier}.`,
      },
      ...(input.awb
        ? [
            {
              type: "lines" as const,
              lines: [
                { label: "Carrier", value: carrier },
                { label: "Tracking number", value: input.awb },
                ...(input.expectedDelivery
                  ? [{ label: "Expected", value: input.expectedDelivery }]
                  : []),
              ],
            },
          ]
        : []),
      {
        type: "paragraph",
        text: "These are the items in this shipment:",
      },
      { type: "items", items: input.items },
      { type: "divider" },
      ...addressBlock(input.address),
      ...(input.trackingUrl
        ? [
            {
              type: "button" as const,
              label: "Track your parcel",
              href: input.trackingUrl,
            },
          ]
        : []),
    ],
  })
}

/** Delivered; how to get help. */
export function deliveredEmail(input: OrderEmailInput): RenderedEmail {
  return renderEmail({
    subject: `Order #${input.orderNumber} was delivered`,
    preheader: `Order #${input.orderNumber} has been delivered.`,
    blocks: [
      { type: "heading", text: "Your order has been delivered" },
      {
        type: "paragraph",
        text: `Order #${input.orderNumber} has been delivered. We hope everything is as expected.`,
      },
      { type: "items", items: input.items },
      {
        type: "note",
        text: "If something is not right, reply to this email with your order number and we will sort it out. Unused items can be returned as per our return policy.",
      },
    ],
  })
}

/** A return has been requested (approved) or received back. */
export function returnEmail(
  input: OrderEmailInput & {
    stage: "requested" | "received"
    refundNote?: string
  }
): RenderedEmail {
  const requested = input.stage === "requested"

  return renderEmail({
    subject: requested
      ? `Order #${input.orderNumber}: return requested`
      : `Order #${input.orderNumber}: return received`,
    preheader: requested
      ? "We have your return request."
      : "Your returned items have reached us.",
    blocks: [
      {
        type: "heading",
        text: requested ? "We have your return request" : "Return received",
      },
      {
        type: "paragraph",
        text: requested
          ? `We have received your return request for order #${input.orderNumber}.`
          : `We have received the returned items from order #${input.orderNumber}.`,
      },
      {
        type: "items",
        items: input.items,
      },
      {
        type: "note",
        text: requested
          ? "We will email you again when the items reach us and the refund is processed."
          : input.refundNote ??
            "We are checking the items and will email you once the refund is processed.",
      },
    ],
  })
}

/** Money returned. The exact figure, which matters when an offer applied. */
export function refundIssuedEmail(
  input: {
    orderNumber: string
    amount: number
    method: string
    timeline: string
    note?: string
    orderUrl?: string
  }
): RenderedEmail {
  return renderEmail({
    subject: `Refund issued for order #${input.orderNumber}`,
    preheader: `${formatINR(input.amount)} is on its way back to you.`,
    blocks: [
      { type: "heading", text: "Your refund has been issued" },
      {
        type: "paragraph",
        text: `We have issued a refund of ${formatINR(
          input.amount
        )} for order #${input.orderNumber}.`,
      },
      {
        type: "lines",
        lines: [
          { label: "Refunded", value: formatINR(input.amount) },
          { label: "Back to", value: input.method },
          { label: "Expected", value: input.timeline },
        ],
      },
      ...(input.note ? [{ type: "note" as const, text: input.note }] : []),
      ...(input.orderUrl
        ? [
            {
              type: "button" as const,
              label: "View your order",
              href: input.orderUrl,
            },
          ]
        : []),
    ],
  })
}

/*
 * Account email. It is about access, not orders, so it shares the shell but
 * none of the order blocks.
 *
 * There is deliberately no "password changed" notice: Medusa only emits
 * `auth.password_reset` and `auth.verification_requested`, so there is no event
 * to hang one on. Wire it to a real event before advertising it.
 */

/** Password reset request. The only email that carries a credential. */
export function passwordResetEmail(input: {
  resetUrl: string
  expiresInMinutes: number
}): RenderedEmail {
  return renderEmail({
    subject: "Reset your password",
    preheader: "Use the link to choose a new password. It expires shortly.",
    blocks: [
      { type: "heading", text: "Reset your password" },
      {
        type: "paragraph",
        text: "We received a request to reset the password for your account. Choose a new one with the button below.",
      },
      { type: "button", label: "Choose a new password", href: input.resetUrl },
      {
        type: "note",
        text: `This link can be used once and expires in ${input.expiresInMinutes} minutes.`,
      },
      { type: "divider" },
      {
        type: "note",
        text: "If you did not ask for this, you can ignore this email. Your password will not change until the link is used.",
      },
    ],
  })
}

