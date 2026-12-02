"use client"

import { useParams, useRouter } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"

import { signout } from "@lib/data/customer"

/** Ends the Medusa session and returns to the account sign-in page. */
export function SignOutButton() {
  const router = useRouter()
  const { countryCode } = useParams<{ countryCode: string }>()
  const [pending, startTransition] = useTransition()

  return (
    <button
      type="button"
      data-testid="logout-button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await signout(countryCode ?? "in")
          toast("Signed out")
          router.push(`/${countryCode ?? "in"}/account`)
          router.refresh()
        })
      }
      className="shrink-0 rounded-inner px-3 py-2 text-left text-[13.5px] text-clay-600 transition-colors hover:bg-sandal-100 hover:text-clay-800 disabled:opacity-50"
    >
      {pending ? "Signing out…" : "Sign out"}
    </button>
  )
}
