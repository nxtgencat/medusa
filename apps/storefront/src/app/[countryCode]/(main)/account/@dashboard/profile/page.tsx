import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import { ProfileForm } from "@modules/account/components/profile-form"

export const metadata: Metadata = {
  title: "Your profile",
  robots: { index: false, follow: false },
}

export default async function AccountProfilePage() {
  const customer = await retrieveCustomer().catch(() => null)
  if (!customer) notFound()

  return <ProfileForm customer={customer} />
}
