import { Metadata } from "next"

import { StaticPage } from "@modules/content/templates/static-page"

export const metadata: Metadata = {
  title: "Privacy",
}

export default async function Page(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  return <StaticPage page="privacy" countryCode={countryCode} />
}