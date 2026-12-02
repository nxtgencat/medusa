"use client"

import { useActionState } from "react"

import { requestPasswordReset, resetPassword } from "@lib/data/customer"

import { Button } from "@modules/design/button"
import { Field, Input } from "@modules/design/field"
import { LocalizedLink } from "@modules/design/localized-link"

/**
 * Password recovery, in two states decided by whether the URL carries a token.
 * Both forms post to the starter's data actions, so token rules and the neutral
 * "we sent a link" answer are unchanged.
 */
export default function ResetPasswordTemplate({
  token,
  countryCode,
}: {
  token?: string
  countryCode: string
}) {
  return (
    <div className="container-page max-w-xl py-12 md:py-16">
      <p className="text-[12px] font-medium text-kumkum-500">Your account</p>
      <h1 className="mt-2 font-display text-[clamp(28px,3.6vw,40px)] leading-tight text-clay-800">
        {token ? "Set a new password." : "Reset your password."}
      </h1>
      <p className="mt-3 text-[14px] leading-relaxed text-clay-600">
        {token
          ? "Choose a password of at least eight characters."
          : "Enter the email on your account and we will send a link."}
      </p>

      <div className="mt-6 rounded-[14px] border border-hairline-light bg-white p-5">
        {token ? (
          <CompleteReset token={token} countryCode={countryCode} />
        ) : (
          <RequestReset countryCode={countryCode} />
        )}
      </div>
    </div>
  )
}

function RequestReset({ countryCode }: { countryCode: string }) {
  const [result, formAction, pending] = useActionState(requestPasswordReset, null)

  if (result?.state === "sent") {
    return (
      <div data-testid="reset-link-sent">
        <p className="text-[13px] leading-relaxed text-clay-800">
          If an account exists for <strong>{result.email}</strong>, a reset link is on its way.
          It expires shortly, so use it soon.
        </p>
        <LocalizedLink
          href="/account"
          countryCode={countryCode}
          className="mt-4 inline-block text-[12px] text-clay-600 underline underline-offset-4"
        >
          Back to sign in
        </LocalizedLink>
      </div>
    )
  }

  return (
    <form action={formAction} className="flex flex-col gap-4" data-testid="reset-request-page">
      <Field label="Email">
        {({ id }) => (
          <Input
            id={id}
            name="email"
            type="email"
            autoComplete="email"
            required
            data-testid="reset-email-input"
          />
        )}
      </Field>
      <Button variant="light" type="submit" disabled={pending} data-testid="reset-send-button">
        {pending ? "Sending…" : "Send reset link"}
      </Button>
      <LocalizedLink
        href="/account"
        countryCode={countryCode}
        className="text-[12px] text-clay-600 underline underline-offset-4"
      >
        Back to sign in
      </LocalizedLink>
    </form>
  )
}

function CompleteReset({ token, countryCode }: { token: string; countryCode: string }) {
  const [result, formAction, pending] = useActionState(resetPassword, null)

  if (result?.success) {
    return (
      <div data-testid="reset-success">
        <p className="text-[13px] leading-relaxed text-clay-800">
          Password updated. You can sign in with it now.
        </p>
        <LocalizedLink
          href="/account"
          countryCode={countryCode}
          className="mt-4 inline-block text-[12px] font-medium text-kumkum-500 underline underline-offset-4"
        >
          Sign in
        </LocalizedLink>
      </div>
    )
  }

  return (
    <form action={formAction} className="flex flex-col gap-4" data-testid="reset-form-page">
      <input type="hidden" name="token" value={token} />
      <Field label="New password" hint="At least eight characters.">
        {({ id, describedBy }) => (
          <Input
            id={id}
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            aria-describedby={describedBy}
            data-testid="reset-password-input"
          />
        )}
      </Field>
      <Field label="Confirm password">
        {({ id }) => (
          <Input
            id={id}
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            data-testid="reset-confirm-password-input"
          />
        )}
      </Field>
      {result && !result.success ? (
        <p role="alert" className="text-[12px] text-kumkum-500" data-testid="reset-error-message">
          {result.error ?? "Could not set the password. Request a new link."}
        </p>
      ) : null}
      <Button variant="light" type="submit" disabled={pending} data-testid="reset-submit-button">
        {pending ? "Saving…" : "Set password"}
      </Button>
      <LocalizedLink
        href="/reset-password"
        countryCode={countryCode}
        className="text-[12px] text-clay-600 underline underline-offset-4"
      >
        The link expired? Request a new one
      </LocalizedLink>
    </form>
  )
}
