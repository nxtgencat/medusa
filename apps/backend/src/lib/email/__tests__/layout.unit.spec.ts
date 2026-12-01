import { formatINR, formatINRShipping, renderEmail } from "../layout"

describe("formatINR", () => {
  it("formats with Indian digit grouping", () => {
    // 1,00,000 is the Indian grouping, not 100,000.
    expect(formatINR(100000)).toBe("₹1,00,000.00")
    expect(formatINR(1499)).toBe("₹1,499.00")
    expect(formatINR(45.68)).toBe("₹45.68")
  })

  it("handles strings and missing values without throwing", () => {
    expect(formatINR("1299")).toBe("₹1,299.00")
    expect(formatINR(null)).toBe("₹0.00")
    expect(formatINR(undefined)).toBe("₹0.00")
    expect(formatINR("not a number")).toBe("₹0.00")
  })
})

describe("formatINRShipping", () => {
  it("drops paise so a price does not read like a billed cost", () => {
    expect(formatINRShipping(79)).toBe("₹79")
    expect(formatINRShipping(119)).toBe("₹119")
    expect(formatINRShipping(199)).toBe("₹199")
  })

  it("keeps Indian digit grouping at higher amounts", () => {
    expect(formatINRShipping(1269)).toBe("₹1,269")
  })

  it("handles strings and missing values without throwing", () => {
    expect(formatINRShipping("79")).toBe("₹79")
    expect(formatINRShipping(null)).toBe("₹0")
    expect(formatINRShipping(undefined)).toBe("₹0")
    expect(formatINRShipping("not a number")).toBe("₹0")
  })
})

describe("renderEmail", () => {
  const email = renderEmail({
    subject: "Order #12 confirmed",
    preheader: "We have your order.",
    blocks: [
      { type: "heading", text: "Thanks" },
      { type: "paragraph", text: "Order #12 is confirmed." },
      {
        type: "items",
        items: [{ name: "Medusa T-Shirt", variant: "S / Black", quantity: 2, amount: "₹2,598.00" }],
      },
      { type: "lines", lines: [{ label: "Total", value: "₹2,643.68" }] },
      { type: "button", label: "View your order", href: "https://example.com/order/12" },
    ],
    storeName: "Medusa Store",
  })

  it("keeps the subject", () => {
    expect(email.subject).toBe("Order #12 confirmed")
  })

  it("produces a plain-text alternative covering every block", () => {
    expect(email.text).toContain("Thanks")
    expect(email.text).toContain("Order #12 is confirmed.")
    expect(email.text).toContain("Medusa T-Shirt")
    expect(email.text).toContain("S / Black")
    expect(email.text).toContain("x2")
    expect(email.text).toContain("₹2,598.00")
    expect(email.text).toContain("Total: ₹2,643.68")
    expect(email.text).toContain("https://example.com/order/12")
  })

  it("produces HTML with the same content", () => {
    expect(email.html).toContain("Order #12 is confirmed.")
    expect(email.html).toContain("Medusa T-Shirt")
    expect(email.html).toContain("₹2,643.68")
    expect(email.html).toContain('href="https://example.com/order/12"')
  })

  it("is a complete document with a viewport and an explicit background", () => {
    expect(email.html).toContain("<!DOCTYPE html>")
    expect(email.html).toContain('name="viewport"')
    expect(email.html).toContain("background:#f5f5f4")
    // A fixed dark ink keeps contrast if a client inverts colours.
    expect(email.html).toContain("color:#1b1b1f")
  })

  it("escapes customer-supplied text instead of injecting it", () => {
    const hostile = renderEmail({
      subject: "Test",
      blocks: [
        {
          type: "paragraph",
          text: '<script>alert("x")</script> & "quotes"',
        },
      ],
    })

    expect(hostile.html).not.toContain("<script>")
    expect(hostile.html).toContain("&lt;script&gt;")
    expect(hostile.html).toContain("&amp;")
  })

  it("hides the preheader from the body but keeps it for the inbox", () => {
    expect(email.html).toContain("We have your order.")
    expect(email.html).toContain("display:none")
  })
})
