import { Metadata } from "next"

import { getBaseURL } from "@lib/util/env"

import MainProviders from "@modules/layout/templates/providers"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default async function PageLayout(props: {
  children: React.ReactNode
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params

  return (
    <div className="flex min-h-[100svh] flex-col bg-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[80] focus:rounded-full focus:bg-clay-800 focus:px-4 focus:py-2 focus:text-[13px] focus:text-white"
      >
        Skip to content
      </a>
      <MainProviders countryCode={countryCode}>{props.children}</MainProviders>
    </div>
  )
}
