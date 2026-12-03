import { Metadata } from "next"

import { StaticPage } from "@modules/content/templates/static-page"

/*
 * Payment providers require a reachable refund and cancellation policy at a
 * predictable address, separate from the general returns page. This route is
 * that address: /{countryCode}/refund-cancellation.
 */
export const metadata: Metadata = {
  title: "Refund and Cancellation Policy",
}

export default async function Page(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  return <StaticPage page="refund" countryCode={countryCode} />
}
