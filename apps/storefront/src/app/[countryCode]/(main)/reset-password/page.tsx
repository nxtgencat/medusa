import ResetPasswordTemplate from "@modules/account/templates/reset-password-template"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Reset your password",
  description: "Choose a new password for your account.",
}

/**
 * Password recovery.
 *
 * The reset link is `/in/reset-password?token=...`, so the token arrives as a
 * search param rather than a route segment: it is a JWT, and its dots and
 * padding do not belong in a path.
 *
 * This route is deliberately reachable while signed in, because a customer can
 * start a change from their profile too.
 */
export default async function ResetPassword({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ token?: string }>
}) {
  const { countryCode } = await params
  const { token } = await searchParams

  return <ResetPasswordTemplate token={token} countryCode={countryCode} />
}
