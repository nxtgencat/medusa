import { Metadata } from "next"
import { Suspense } from "react"

import { VerifyAccount } from "@modules/account/components/verify-account"

export const metadata: Metadata = {
  title: "Verify your email",
  robots: { index: false, follow: false },
}

export default async function VerifyAccountPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params

  return (
    <Suspense
      fallback={
        <p className="container-page py-12 text-[14px] text-clay-600">Verifying your email…</p>
      }
    >
      <VerifyAccount countryCode={countryCode} />
    </Suspense>
  )
}
