"use client"

import { useActionState, useState } from "react"

import { login, signup, type CustomerAuthState } from "@lib/data/customer"
import { brand } from "@lib/brand"

import { Button } from "@modules/design/button"
import { Field, Input } from "@modules/design/field"
import { LocalizedLink } from "@modules/design/localized-link"

import { cn } from "@lib/design/cn"

/**
 * Sign in and register, in the template's two-column layout. Both forms post to
 * the starter's own auth actions, so verification and session handling are
 * exactly what they were.
 */
export function AuthForms({ countryCode }: { countryCode: string }) {
  const [view, setView] = useState<"sign-in" | "register">("sign-in")

  return (
    <div className="container-page py-8 md:py-10">
      <LocalizedLink
        href="/account"
        countryCode={countryCode}
        className="mb-5 inline-flex items-center gap-1.5 text-[12px] font-medium text-clay-600 hover:text-clay-800"
      >
        ← Your account
      </LocalizedLink>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-16">
        <div className="max-w-[26rem]">
          {view === "sign-in" ? (
            <SignIn countryCode={countryCode} onRegister={() => setView("register")} />
          ) : (
            <Register countryCode={countryCode} onSignIn={() => setView("sign-in")} />
          )}
        </div>

        <aside className="hidden lg:block">
          <div className="rounded-[14px] border border-hairline-light bg-sandal-50 p-6">
            <p className="font-display text-[18px] text-clay-800">Why sign in</p>
            <ul className="mt-4 flex flex-col gap-3 text-[13px] leading-relaxed text-clay-600">
              <li className="border-t border-hairline-light pt-3 first:border-0 first:pt-0">
                Orders and their dispatch status, in one place.
              </li>
              <li className="border-t border-hairline-light pt-3">
                Addresses filled in once, offered again at checkout.
              </li>
              <li className="border-t border-hairline-light pt-3">
                A record of every piece you have bought.
              </li>
            </ul>
            <p className="mt-5 border-t border-hairline-light pt-4 text-[12px] leading-relaxed text-clay-600">
              In a hurry?{" "}
              <LocalizedLink
                href="/checkout"
                countryCode={countryCode}
                className="font-medium text-kumkum-500 underline decoration-kumkum-500/30 underline-offset-2 hover:decoration-kumkum-500"
              >
                Check out as a guest
              </LocalizedLink>
              . No account needed.
            </p>
            <p className="mt-3 text-[12px] text-clay-600">{brand.support.hours}</p>
          </div>
        </aside>
      </div>
    </div>
  )
}

function StateMessage({ state }: { state: CustomerAuthState }) {
  if (!state) return null
  if (state.state === "verification_required") {
    return (
      <p
        data-testid="register-verification-message"
        className="mt-4 rounded-inner border border-gold-500/40 bg-gold-500/10 p-3 text-[12.5px] leading-snug text-gold-700"
      >
        We sent a verification link to <strong>{state.email}</strong>. Open it, then sign in.
      </p>
    )
  }
  if (state.state === "error") {
    return (
      <p
        role="alert"
        data-testid="login-error-message"
        className="mt-4 rounded-inner border border-kumkum-500/30 bg-kumkum-500/5 p-3 text-[12.5px] leading-snug text-kumkum-500"
      >
        {friendlyAuthError(state.error)}
      </p>
    )
  }
  return null
}

const friendlyAuthError = (error: string) =>
  /invalid|unauthor|401|credentials/i.test(error)
    ? "That email and password do not match."
    : /exist|already/i.test(error)
      ? "An account with that email already exists. Sign in instead."
      : error

function SignIn({
  countryCode,
  onRegister,
}: {
  countryCode: string
  onRegister: () => void
}) {
  const [state, formAction, pending] = useActionState(login, null)

  return (
    <div data-testid="login-page">
      <p className="text-[12px] font-medium text-kumkum-500">Sign in</p>
      <h1 className="mt-2 font-display text-[clamp(28px,3.6vw,40px)] leading-tight text-clay-800">
        Welcome back.
      </h1>
      <p className="mt-3 text-[14px] leading-relaxed text-clay-600">
        Your orders, addresses and the pieces you have collected.
      </p>

      <StateMessage state={state} />

      <form action={formAction} className="mt-6 flex flex-col gap-4">
        <Field label="Email">
          {({ id }) => (
            <Input
              id={id}
              name="email"
              type="email"
              autoComplete="email"
              required
              data-testid="email-input"
            />
          )}
        </Field>
        <Field label="Password">
          {({ id }) => (
            <Input
              id={id}
              name="password"
              type="password"
              autoComplete="current-password"
              required
              data-testid="password-input"
            />
          )}
        </Field>
        <Button variant="light" type="submit" disabled={pending} data-testid="sign-in-button">
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <div className="mt-4 flex flex-col gap-2 text-[12px] text-clay-600">
        <LocalizedLink
          href="/reset-password"
          countryCode={countryCode}
          className="underline decoration-hairline-light underline-offset-4"
          data-testid="forgot-password-link"
        >
          Forgot your password?
        </LocalizedLink>
        <span>
          Not a member?{" "}
          <button
            type="button"
            onClick={onRegister}
            className="font-medium text-kumkum-500 underline decoration-kumkum-500/30 underline-offset-2"
            data-testid="register-button"
          >
            Create an account
          </button>
          .
        </span>
        <p className="mt-4 border-t border-hairline-light pt-4 leading-relaxed">
          {brand.support.hours}. Write to{" "}
          <a href={`mailto:${brand.email}`} className="underline underline-offset-2">
            {brand.email}
          </a>{" "}
          if you cannot get in.
        </p>
      </div>
    </div>
  )
}

function Register({
  countryCode,
  onSignIn,
}: {
  countryCode: string
  onSignIn: () => void
}) {
  const [state, formAction, pending] = useActionState(signup, null)

  return (
    <div data-testid="register-page">
      <p className="text-[12px] font-medium text-kumkum-500">Create an account</p>
      <h1 className="mt-2 font-display text-[clamp(28px,3.6vw,40px)] leading-tight text-clay-800">
        Keep your orders together.
      </h1>
      <p className="mt-3 text-[14px] leading-relaxed text-clay-600">
        One account for orders, dispatch updates and saved addresses.
      </p>

      <StateMessage state={state} />

      <form action={formAction} className="mt-6 flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name">
            {({ id }) => (
              <Input
                id={id}
                name="first_name"
                autoComplete="given-name"
                required
                data-testid="first-name-input"
              />
            )}
          </Field>
          <Field label="Last name">
            {({ id }) => (
              <Input
                id={id}
                name="last_name"
                autoComplete="family-name"
                required
                data-testid="last-name-input"
              />
            )}
          </Field>
        </div>
        <Field label="Email">
          {({ id }) => (
            <Input
              id={id}
              name="email"
              type="email"
              autoComplete="email"
              required
              data-testid="email-input"
            />
          )}
        </Field>
        <Field label="Phone" optional>
          {({ id }) => (
            <Input
              id={id}
              name="phone"
              autoComplete="tel"
              data-testid="phone-input"
            />
          )}
        </Field>
        <Field label="Password" hint="At least eight characters.">
          {({ id, describedBy }) => (
            <Input
              id={id}
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              aria-describedby={describedBy}
              data-testid="password-input"
            />
          )}
        </Field>
        <Button variant="light" type="submit" disabled={pending} data-testid="register-button">
          {pending ? "Creating…" : "Create account"}
        </Button>
      </form>

      <p className={cn("mt-4 text-[12px] leading-relaxed text-clay-600")}>
        By creating an account you accept our{" "}
        <LocalizedLink
          href="/terms"
          countryCode={countryCode}
          className="underline underline-offset-2"
        >
          terms
        </LocalizedLink>{" "}
        and{" "}
        <LocalizedLink
          href="/privacy"
          countryCode={countryCode}
          className="underline underline-offset-2"
        >
          privacy policy
        </LocalizedLink>
        .
      </p>

      <p className="mt-4 text-[12px] text-clay-600">
        Already a member?{" "}
        <button
          type="button"
          onClick={onSignIn}
          className="font-medium text-kumkum-500 underline decoration-kumkum-500/30 underline-offset-2"
        >
          Sign in
        </button>
        .
      </p>
    </div>
  )
}
