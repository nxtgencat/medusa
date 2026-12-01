import {
  orderCanceledEmail,
  orderPlacedEmail,
  paymentConfirmedEmail,
  paymentFailedEmail,
  paymentPendingEmail,
  refundIssuedEmail,
  shipmentEmail,
  type OrderEmailInput,
} from "../templates"

const input: OrderEmailInput = {
  orderNumber: "12",
  email: "buyer@example.com",
  items: [
    { name: "Medusa T-Shirt", variant: "S / Black", quantity: 1, amount: "₹1,299.00" },
  ],
  subtotal: "₹1,299.00",
  shipping: "₹45.68",
  total: "₹1,344.68",
  shippingMethod: "Delhivery Surface",
  paymentLabel: "Paid",
  address: {
    first_name: "Ravi",
    last_name: "Kumar",
    address_1: "12 Test Road",
    city: "Bengaluru",
    province: "Karnataka",
    postal_code: "560001",
    country_code: "in",
  },
  orderUrl: "https://shop.example.com/in/order/order_1/confirmed",
  expectedDelivery: "Sat, 5 Dec",
}

describe("order emails", () => {
  it("puts the order number in every subject", () => {
    expect(orderPlacedEmail(input).subject).toContain("#12")
    expect(paymentPendingEmail({ ...input, amount: "₹1,344.68" }).subject).toContain("#12")
    expect(paymentConfirmedEmail(input).subject).toContain("#12")
    expect(paymentFailedEmail({ ...input, reason: "Declined" }).subject).toContain("#12")
    expect(orderCanceledEmail(input).subject).toContain("#12")
    expect(shipmentEmail({ ...input, awb: "1234567890123" }).subject).toContain("#12")
  })

  it("shows items, totals and the delivery address on a confirmation", () => {
    const email = orderPlacedEmail(input)

    expect(email.text).toContain("Medusa T-Shirt")
    expect(email.text).toContain("₹1,299.00")
    expect(email.text).toContain("₹45.68")
    expect(email.text).toContain("₹1,344.68")
    expect(email.text).toContain("Delhivery Surface")
    expect(email.text).toContain("560001")
    expect(email.text).toContain("Sat, 5 Dec")
  })

  it("does not double-count shipping in the summary lines", () => {
    // Medusa v2's `subtotal` includes shipping; the email builds the lines from
    // the goods figure so items + shipping equals the total.
    const email = orderPlacedEmail(input)

    expect(email.text).toContain("Items: ₹1,299.00")
    expect(email.text).toContain("Shipping: ₹45.68")
    expect(email.text).toContain("Total: ₹1,344.68")
    expect(email.text).not.toContain("Subtotal: ₹1,344.68")
  })

  it("tells a pending payment not to pay again", () => {
    const email = paymentPendingEmail({ ...input, amount: "₹1,344.68" })

    expect(email.text).toContain("do not pay again")
    expect(email.text).toContain("₹1,344.68")
  })

  it("gives a failed payment a reason and a retry link", () => {
    const email = paymentFailedEmail({
      ...input,
      reason: "The payment was declined by the bank.",
      retryUrl: "https://shop.example.com/in/checkout",
    })

    expect(email.text).toContain("declined by the bank")
    expect(email.text).toContain("https://shop.example.com/in/checkout")
    expect(email.text).toContain("cart is saved")
  })

  it("does not promise a refund on cancellation unless one is noted", () => {
    const plain = orderCanceledEmail(input)
    expect(plain.text).not.toContain("refund is issued")

    const withNote = orderCanceledEmail({
      ...input,
      refundNote: "any refund is issued separately",
    })
    expect(withNote.text).toContain("issued separately")
  })

  it("carries the AWB and a tracking link on a shipment", () => {
    const email = shipmentEmail({
      ...input,
      awb: "1234567890123",
      trackingUrl: "https://www.delhivery.com/track/package/1234567890123",
      carrier: "Delhivery",
    })

    expect(email.text).toContain("1234567890123")
    expect(email.text).toContain("Delhivery")
    expect(email.text).toContain("https://www.delhivery.com/track/package/1234567890123")
  })

  it("still sends a shipment email when no AWB was entered", () => {
    const email = shipmentEmail(input)

    expect(email.subject).toContain("#12")
    expect(email.text).toContain("on its way")
    expect(email.text).not.toContain("Tracking number")
  })
})

describe("refund email", () => {
  it("states the amount and the timeline", () => {
    const email = refundIssuedEmail({
      orderNumber: "12",
      amount: 1344.68,
      method: "your original payment method",
      timeline: "5–7 working days",
    })

    expect(email.subject).toContain("#12")
    expect(email.text).toContain("₹1,344.68")
    expect(email.text).toContain("5–7 working days")
  })

  it("explains an offer-funded shortfall so the figure is not confusing", () => {
    const email = refundIssuedEmail({
      orderNumber: "12",
      amount: 1978,
      method: "your original payment method",
      timeline: "5–7 working days",
      note: "₹100.00 of the order total was never charged to you.",
    })

    expect(email.text).toContain("₹1,978.00")
    expect(email.text).toContain("never charged")
  })
})
