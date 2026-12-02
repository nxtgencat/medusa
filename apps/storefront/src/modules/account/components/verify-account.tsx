"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

import { confirmEmailVerification } from "@lib/data/customer"

import { Button } from "@modules/design/button"
import { LocalizedLink } from "@modules/design/localized-link"

/** Email verification landing page. Confirms the token, then points at sign-in. */
export function VerifyAccount({ countryCode }: { countryCode: string }) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [state, setState] = useState<"working" | "ok" | "error">("working")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const run = async () => {
      const token = searchParams.get("token") ?? ""
      if (!token) {
        setState("error")
        setError("This link has no verification code.")
        return
      }
      const result = await confirmEmailVerification(token)
      if (result.success) {
        setState("ok")
      } else {
        setState("error")
        setError(result.error ?? "This link is not valid any more.")
      }
    }
    void run()
  }, [searchParams])

  return (
    <div className="container-page max-w-xl py-12 md:py-16" data-testid="verify-account-page">
      <p className="text-[12px] font-medium text-kumkum-500">Your account</p>
      <h1 className="mt-2 font-display text-[clamp(28px,3.6vw,40px)] leading-tight text-clay-800">
        {state === "ok"
          ? "Email verified."
          : state === "error"
            ? "That link did not work."
            : "Verifying your email…"}
      </h1>
      <p className="mt-3 text-[14px] leading-relaxed text-clay-600">
        {state === "ok"
          ? "You can sign in now."
          : state === "error"
            ? (error ?? "Request a new link by signing in again.")
            : "One moment while we confirm the link."}
      </p>
      {state === "ok" ? (
        <LocalizedLink
          href="/account"
          countryCode={countryCode}
          className="mt-6 inline-flex h-11 items-center rounded-full bg-kumkum-500 px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-kumkum-700"
        >
          Sign in
        </LocalizedLink>
      ) : state === "error" ? (
        <Button variant="light" className="mt-6" onClick={() => router.push(`/${countryCode}/account`)}>
          Go to sign in
        </Button>
      ) : null}
    </div>
  )
}
