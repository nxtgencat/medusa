import { NoticePanel } from "@modules/design/states"

export default async function CheckoutNotFound(props: {
  params?: Promise<{ countryCode: string }>
}) {
  const countryCode = (await props.params?.catch(() => undefined))?.countryCode ?? "in"

  return (
    <div className="bg-white">
      <NoticePanel
        eyebrow="Checkout"
        title="There is no cart to check out."
        body="Start with a piece from the catalogue, then come back. Your cart is saved on this device."
        action={{ label: "Browse the catalogue", href: `/${countryCode}/shop` }}
        secondary={{ label: "Go to the home page", href: `/${countryCode}` }}
      />
    </div>
  )
}
