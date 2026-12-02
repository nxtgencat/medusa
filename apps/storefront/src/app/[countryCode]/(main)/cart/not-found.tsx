import { Metadata } from "next"

import { NoticePanel } from "@modules/design/states"

export const metadata: Metadata = {
  title: "Cart not found",
  robots: { index: false, follow: false },
}

export default function NotFound() {
  return (
    <div className="bg-white">
      <NoticePanel
        eyebrow="Your cart"
        title="That cart does not exist"
        body="It may have expired or already been ordered. Start from the catalogue and the cart will be rebuilt."
        action={{ label: "Browse the catalogue", href: "/in/shop" }}
        secondary={{ label: "Go to the home page", href: "/in" }}
      />
    </div>
  )
}
