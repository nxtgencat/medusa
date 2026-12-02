"use client"

import { HttpTypes } from "@medusajs/types"
import { useRouter } from "next/navigation"
import { useActionState, useState, useTransition } from "react"
import { toast } from "sonner"

import { Button } from "@modules/design/button"
import { Field, Input } from "@modules/design/field"

import { saveProfile, sendPasswordResetLink } from "../actions/account"

/**
 * Name and phone. Each block saves only the fields Medusa understands on the
 * customer record, so nothing is stored twice or invented.
 */
export function ProfileForm({ customer }: { customer: HttpTypes.StoreCustomer }) {
  const router = useRouter()
  const [firstName, setFirstName] = useState(customer.first_name ?? "")
  const [lastName, setLastName] = useState(customer.last_name ?? "")
  const [phone, setPhone] = useState(customer.phone ?? "")
  const [pending, startTransition] = useTransition()

  const save = () => {
    startTransition(async () => {
      try {
        await saveProfile({ first_name: firstName, last_name: lastName, phone })
        toast("Profile saved")
        router.refresh()
      } catch (caught) {
        toast.error(caught instanceof Error ? caught.message : "Could not save your profile.")
      }
    })
  }

  return (
    <div data-testid="profile-page-wrapper" className="space-y-4">
      <div className="rounded-[12px] border border-hairline-light bg-white p-5">
        <p className="mt-1.5 text-[12.5px] text-clay-600">
          Your email is how you sign in. Contact us to change it.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="First name">
            {({ id }) => (
              <Input
                id={id}
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                autoComplete="given-name"
                data-testid="account-name-editor"
              />
            )}
          </Field>
          <Field label="Last name">
            {({ id }) => (
              <Input
                id={id}
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                autoComplete="family-name"
              />
            )}
          </Field>
          <Field label="Email" className="sm:col-span-2">
            {({ id }) => (
              <Input
                id={id}
                value={customer.email ?? ""}
                readOnly
                disabled
                autoComplete="email"
                data-testid="account-email-editor"
              />
            )}
          </Field>
          <Field label="Phone" className="sm:col-span-2">
            {({ id }) => (
              <Input
                id={id}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                autoComplete="tel"
                data-testid="account-phone-editor"
              />
            )}
          </Field>
        </div>

        <div className="mt-5">
          <Button variant="light" onClick={save} disabled={pending} data-testid="save-button">
            {pending ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      <PasswordForm email={customer.email ?? ""} />
    </div>
  )
}

type PasswordState = { ok: boolean; message: string } | null

async function requestPasswordChange(
  _previous: PasswordState,
  formData: FormData
): Promise<PasswordState> {
  return sendPasswordResetLink({
    email: String(formData.get("email") ?? ""),
    currentPassword: String(formData.get("current") ?? ""),
  })
}

/**
 * Password change. Medusa only accepts a reset-purpose token for an update, so
 * this verifies the current password and then sends the same emailed reset link
 * the sign-in page uses. The account can never be changed without inbox access.
 */
function PasswordForm({ email }: { email: string }) {
  const [state, formAction, pending] = useActionState(requestPasswordChange, null)

  return (
    <form action={formAction} className="rounded-[12px] border border-hairline-light bg-white p-5">
      <h2 className="font-display text-[19px] text-clay-800">Password</h2>
      <p className="mt-1.5 text-[12.5px] text-clay-600">
        For your security, a new password is set from a link we email to you.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label="Account email" className="sm:col-span-2">
          {({ id }) => (
            <Input
              id={id}
              name="email"
              type="email"
              defaultValue={email}
              autoComplete="email"
              required
              data-testid="old-password-input"
            />
          )}
        </Field>
        <Field label="Current password">
          {({ id }) => (
            <Input
              id={id}
              name="current"
              type="password"
              autoComplete="current-password"
              required
              data-testid="new-password-input"
            />
          )}
        </Field>
      </div>
      {state ? (
        <p
          role="status"
          className={
            state.ok ? "mt-3 text-[12px] text-tulsi-700" : "mt-3 text-[12px] text-kumkum-500"
          }
        >
          {state.message}
        </p>
      ) : null}
      <div className="mt-4">
        <Button
          variant="light-outline"
          type="submit"
          disabled={pending}
          data-testid="save-password-button"
        >
          {pending ? "Sending…" : "Send reset link"}
        </Button>
      </div>
    </form>
  )
}
