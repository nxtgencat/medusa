import { brand } from "@lib/brand"

import { LocalizedLink } from "@modules/design/localized-link"

type PageKey =
  | "faq"
  | "shipping"
  | "returns"
  | "refund"
  | "care"
  | "terms"
  | "privacy"
  | "help"

type Section = { heading: string; body: string }

const pages: Record<PageKey, { title: string; lead: string; sections: Section[] }> = {
  faq: {
    title: "Questions",
    lead: "The short answers, kept short.",
    sections: [
      {
        heading: "How is each piece made?",
        body: "Modelled in three dimensions, printed at 0.2 mm resolution so the crown and ornament survive, then sanded, sealed and hand-finished in a warm bronze tone.",
      },
      {
        heading: "What does it feel like in the hand?",
        body: "A printed resin body with a bronze finish. Warm to the touch, lighter than cast metal, and with a slight variation in tone between pieces.",
      },
      {
        heading: "How is it packed?",
        body: "Sleeved, cushioned in a fitted insert and double-boxed. Loose parts travel separately. This is standard on every order, not an add-on.",
      },
      {
        heading: "Returns",
        body: `Unused pieces can be returned within ${brand.returns.windowDays} days in the original packing. Damaged pieces are replaced.`,
      },
      {
        heading: "Looking after it",
        body: "Dust with a dry, soft cloth. Keep away from direct sun and standing water. Do not polish the recesses, they are darkened on purpose.",
      },
    ],
  },
  shipping: {
    title: "Shipping and packing",
    lead: "Fragile, by nature. Packed for it.",
    sections: [
      {
        heading: "Packing",
        body: "Each object is sleeved, cushioned in a fitted insert and double-boxed. Loose parts are packed separately. This is standard on every order.",
      },
      {
        heading: "Dispatch",
        body: `In-stock pieces dispatch within ${brand.shipping.dispatchDays} working days. Made-to-order pieces take four to six working days.`,
      },
      {
        heading: "Delivery",
        body: `Standard delivery is ${brand.shipping.standardDays[0]}–${brand.shipping.standardDays[1]} working days. Express is ${brand.shipping.expressDays[0]}–${brand.shipping.expressDays[1]} working days where available. Rates are calculated at checkout from your PIN code through ${brand.shipping.courier}.`,
      },
      {
        heading: "Charges",
        body: `Standard delivery is quoted live by the courier at checkout. Cash on delivery carries a ${"₹75"} fee and is limited to ${"₹10,000"} per order.`,
      },
    ],
  },
  returns: {
    title: "Returns",
    lead: "If it arrives wrong, we replace it.",
    sections: [
      {
        heading: "Damaged on arrival",
        body: `Photograph the outer carton and the object within 48 hours and write to ${brand.email}. We replace damaged pieces.`,
      },
      {
        heading: "Change of mind",
        body: `Unused pieces in the original packing can be returned within ${brand.returns.windowDays} days. Made-to-order pieces are excluded.`,
      },
      {
        heading: "Refunds",
        body: "Refunds return to the original payment method within five to seven working days of the piece reaching us. The full policy is on the Refund and Cancellation page.",
      },
    ],
  },
  refund: {
    title: "Refund and Cancellation Policy",
    lead: "How a cancellation is handled, and when the money comes back.",
    sections: [
      {
        heading: "Cancelling before dispatch",
        body: `Write to ${brand.email} or message the studio on WhatsApp with your order number. An order that has not left the studio is cancelled and refunded in full, including any delivery charge. In-stock pieces are usually dispatched within ${brand.shipping.dispatchDays} working days, so a cancellation is simplest before that.`,
      },
      {
        heading: "Cancelling after dispatch",
        body: `Once a piece has left the studio it cannot be recalled in transit. It can still be returned: refuse the parcel, or accept it and follow the returns process within ${brand.returns.windowDays} days of delivery.`,
      },
      {
        heading: "Returning an item",
        body: `Unused pieces in their original packing may be returned within ${brand.returns.windowDays} days of delivery. Write to ${brand.email} first so the return is expected; the piece must be shipped back packed the way it arrived. Made-to-order pieces are excluded from return unless they arrived damaged or incorrect.`,
      },
      {
        heading: "Damaged or incorrect items",
        body: `Photograph the outer carton and the piece within 48 hours of delivery and write to ${brand.email}. We arrange a replacement or a full refund, including the delivery charge. Return shipping is on us in this case.`,
      },
      {
        heading: "Refund method and timing",
        body: `Approved refunds are made to the original payment method only, never to a different account. Once the returned piece reaches us and is checked, the refund is initiated within 2 working days and typically credits within ${brand.returns.refundDays[0]} to ${brand.returns.refundDays[1]} working days, depending on the bank or payment provider. A partial refund applies if the returned piece is used, damaged, or missing parts, or if the original packing is missing.`,
      },
      {
        heading: "Cash on delivery orders",
        body: `Cash on delivery orders are refunded by bank transfer or UPI to an account in the customer's name, since there is no card to credit. We ask for those details after the return is approved.`,
      },
      {
        heading: "Non-refundable charges",
        body: `Return shipping is deducted from the refund unless the piece arrived damaged or incorrect. Cash on delivery handling fees are not refundable once the order has been delivered.`,
      },
      {
        heading: "Orders we cancel",
        body: "We may cancel an order if the piece is out of stock, a price was listed in error, or the delivery address is not serviceable by our courier. In every such case the full amount is refunded, including delivery charges.",
      },
      {
        heading: "How long a refund takes",
        body: "The store initiates every refund promptly. The remaining days are the payment provider's or your bank's settlement time, which the store cannot shorten.",
      },
      {
        heading: "Questions about a refund",
        body: `Write to ${brand.email} or call the studio on ${brand.phone} with the order number. Include the order number and, for a damaged piece, the photographs.`,
      },
    ],
  },
  care: {
    title: "Care",
    lead: "A dry cloth goes a long way.",
    sections: [
      {
        heading: "Placement",
        body: "Keep pieces out of direct sun and away from water. A shelf at chest height, clear of a doorway swing, is kind to a lamp.",
      },
      {
        heading: "Cleaning",
        body: "Dust with a dry, soft cloth. Do not use water on the finish. Do not polish the recesses, they are darkened on purpose.",
      },
      {
        heading: "Moving",
        body: "Carry a piece by its base, never by a crown or a raised arm. Lift a temple miniature from the plinth, not the roof.",
      },
    ],
  },
  terms: {
    title: "Terms",
    lead: "The terms this store runs on.",
    sections: [
      {
        heading: "Prices",
        body: "All prices are in Indian rupees and include GST. Prices may change without notice; the price at the time of order is what applies.",
      },
      {
        heading: "Orders",
        body: "An order is confirmed when payment is authorised. We may cancel and refund an order if a piece is out of stock or a delivery address is not serviceable.",
      },
      {
        heading: "Delivery",
        body: `Delivery is arranged through ${brand.shipping.courier}. Tracking is sent by email when the piece leaves the studio.`,
      },
      {
        heading: "Contact",
        body: `Questions about these terms go to ${brand.email}.`,
      },
    ],
  },
  privacy: {
    title: "Privacy",
    lead: "What this store keeps, and where.",
    sections: [
      {
        heading: "What is stored",
        body: "Your cart, addresses, orders and account are held by the store's Medusa backend. Your cart is linked to a cookie on this device; signing in moves it to your account.",
      },
      {
        heading: "Payment details",
        body: "Card and UPI details are handled by the payment provider. No card number or UPI handle is stored by this store after an order is placed.",
      },
      {
        heading: "Contact",
        body: `For anything about your data, write to ${brand.email}.`,
      },
    ],
  },
  help: {
    title: "Help",
    lead: "Where to look first.",
    sections: [
      {
        heading: "An order",
        body: "Open your account, then Orders. Each order has a status timeline and the pieces in it.",
      },
      {
        heading: "A damaged piece",
        body: "See Returns for the photographs we need.",
      },
      {
        heading: "A question about a finish",
        body: `Write to ${brand.email} with the piece name and what you are considering.`,
      },
    ],
  },
}

/** One template for the policy and help pages; the copy lives above, once. */
export function StaticPage({
  page,
  countryCode,
  deliveryOffer,
}: {
  page: PageKey
  countryCode: string
  /** The live free-delivery sentence, when a promotion is active. */
  deliveryOffer?: string | null
}) {
  const entry = pages[page]

  return (
    <div className="bg-white" data-testid="policy-page">
      <div className="container-page py-14 md:py-20">
        <div className="max-w-3xl">
          <p className="text-[12px] font-medium text-kumkum-500">{brand.name}</p>
          <h1 className="mt-2 font-display text-[clamp(32px,4.6vw,52px)] leading-[1.05] text-clay-800">
            {entry.title}
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-clay-600">{entry.lead}</p>
          <hr className="gold-rule my-10" />
          <div className="space-y-9">
            {entry.sections.map((section) => (
              <section key={section.heading}>
                <h2 className="font-display text-[21px] text-clay-800">{section.heading}</h2>
                <p className="mt-2 max-w-xl text-[14px] leading-[1.75] text-clay-600">
                  {section.body}
                </p>
                {section.heading === "Charges" && deliveryOffer ? (
                  <p className="mt-2 max-w-xl text-[14px] leading-[1.75] text-clay-600">
                    {deliveryOffer}
                  </p>
                ) : null}
              </section>
            ))}
          </div>
          <p className="mt-12 border-t border-hairline-light pt-6 text-[12.5px] text-clay-600">
            Something not answered here?{" "}
            <LocalizedLink
              href="/contact"
              countryCode={countryCode}
              className="font-medium text-kumkum-500 underline decoration-kumkum-500/30 underline-offset-2 hover:decoration-kumkum-500"
            >
              Contact the studio
            </LocalizedLink>
            .
          </p>
        </div>
      </div>
    </div>
  )
}

export type { PageKey }
