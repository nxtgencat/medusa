"use client"

import { requestPasswordReset, resetPassword } from "@lib/data/customer"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import Link from "next/link"
import { useActionState } from "react"

/**
 * Password recovery, in one route with two states.
 *
 * Without `?token` it asks for an email address and sends a link. With a token
 * it asks for the new password. Keeping them together means the emailed link
 * is the only URL a customer ever needs, and there is no second page to get
 * out of sync.
 */
export default function ResetPasswordPage({
  token,
  countryCode,
}: {
  token?: string
  countryCode: string
}) {
  return (
    <div className="flex flex-col items-center justify-center px-8 py-16">
      <div className="max-w-sm w-full flex flex-col items-center">
        {token ? (
          <SetNewPassword token={token} countryCode={countryCode} />
        ) : (
          <RequestLink />
        )}
      </div>
    </div>
  )
}

function RequestLink() {
  const [result, formAction] = useActionState(requestPasswordReset, null)

  if (result?.state === "sent") {
    return (
      <div className="w-full text-center" data-testid="reset-link-sent">
        <h1 className="text-large-semi uppercase mb-6">Check your email</h1>
        <p className="text-base-regular text-ui-fg-base mb-4">
          If an account exists for <strong>{result.email}</strong>, we have sent
          it a link to reset the password.
        </p>
        <p className="text-small-regular text-ui-fg-muted mb-8">
          The link expires in 15 minutes and can be used once.
        </p>
        <Link href="/account" className="underline text-small-regular">
          Back to sign in
        </Link>
      </div>
    )
  }

  return (
    <div className="w-full" data-testid="reset-request-page">
      <h1 className="text-large-semi uppercase mb-6 text-center">
        Forgot your password?
      </h1>
      <p className="text-center text-base-regular text-ui-fg-base mb-8">
        Enter the email you use for this store and we will send you a link to
        choose a new password.
      </p>
      <form className="w-full" action={formAction}>
        <Input
          label="Email"
          name="email"
          type="email"
          title="Enter a valid email address."
          autoComplete="email"
          required
          data-testid="reset-email-input"
        />
        <SubmitButton className="w-full mt-6" data-testid="reset-send-button">
          Send reset link
        </SubmitButton>
      </form>
      <div className="text-center mt-6">
        <Link href="/account" className="underline text-small-regular">
          Back to sign in
        </Link>
      </div>
    </div>
  )
}

function SetNewPassword({
  token,
  countryCode,
}: {
  token: string
  countryCode: string
}) {
  const [result, formAction] = useActionState(resetPassword, null)

  if (result?.success) {
    return (
      <div className="w-full text-center" data-testid="reset-success">
        <h1 className="text-large-semi uppercase mb-6">Password updated</h1>
        <p className="text-base-regular text-ui-fg-base mb-8">
          Your password has been changed. You can sign in with it now.
        </p>
        <Link
          href={`/${countryCode}/account`}
          className="underline text-small-regular"
        >
          Sign in
        </Link>
      </div>
    )
  }

  return (
    <div className="w-full" data-testid="reset-form-page">
      <h1 className="text-large-semi uppercase mb-6 text-center">
        Choose a new password
      </h1>
      <form className="w-full" action={formAction}>
        <input type="hidden" name="token" value={token} />
        <div className="flex flex-col w-full gap-y-2">
          <Input
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            data-testid="reset-password-input"
          />
          <Input
            label="Confirm password"
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            required
            data-testid="reset-confirm-password-input"
          />
        </div>
        <ErrorMessage
          error={result?.success === false ? result.error : null}
          data-testid="reset-error-message"
        />
        <SubmitButton className="w-full mt-6" data-testid="reset-submit-button">
          Set new password
        </SubmitButton>
      </form>
      <div className="text-center mt-6">
        <Link href="/reset-password" className="underline text-small-regular">
          Request a new link
        </Link>
      </div>
    </div>
  )
}
