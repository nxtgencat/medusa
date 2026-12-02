"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { acceptTransferRequest, declineTransferRequest } from "@lib/data/orders"

import { Button } from "@modules/design/button"

/** Accept or decline a Medusa order transfer, using the starter's data actions. */
export function TransferActions({ id, token }: { id: string; token: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const respond = (accept: boolean) => {
    startTransition(async () => {
      setError(null)
      const result = accept
        ? await acceptTransferRequest(id, token)
        : await declineTransferRequest(id, token)

      if (!result.success) {
        setError(result.error ?? "The request could not be processed.")
        return
      }
      router.push("/account/orders")
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Button variant="light" disabled={pending} onClick={() => respond(true)}>
          {pending ? "Working…" : "Accept the transfer"}
        </Button>
        <Button variant="light-outline" disabled={pending} onClick={() => respond(false)}>
          Decline
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-[12px] text-kumkum-500">
          {error}
        </p>
      ) : null}
    </div>
  )
}
