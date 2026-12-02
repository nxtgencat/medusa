import { retrieveCustomer } from "@lib/data/customer"
import { Toaster } from "@modules/design/toaster"

import { AccountShell } from "@modules/account/templates/account-shell"

/** Resolves the customer once, then renders either the dashboard or sign-in. */
export default async function AccountLayout({
  dashboard,
  login,
  params,
}: {
  dashboard?: React.ReactNode
  login?: React.ReactNode
  params: Promise<{ countryCode: string }>
}) {
  const [{ countryCode }, customer] = await Promise.all([
    params,
    retrieveCustomer().catch(() => null),
  ])

  return (
    <>
      {customer ? (
        <AccountShell
          countryCode={countryCode}
          email={customer.email ?? ""}
          firstName={customer.first_name ?? null}
        >
          {dashboard}
        </AccountShell>
      ) : (
        login
      )}
      <Toaster />
    </>
  )
}
