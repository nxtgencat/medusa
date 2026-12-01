"use client"

import React from "react"
import Input from "@modules/common/components/input"
import AccountInfo from "../account-info"
import { HttpTypes } from "@medusajs/types"
import { updatePassword } from "@lib/data/customer"

type MyInformationProps = {
  customer: HttpTypes.StoreCustomer
}

const ProfilePassword: React.FC<MyInformationProps> = ({ customer: _customer }) => {
  const [successState, setSuccessState] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | undefined>()
  const [submitting, setSubmitting] = React.useState(false)
  const [resetSent, setResetSent] = React.useState(false)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitting(true)
    setErrorMessage(undefined)

    const result = await updatePassword(null, new FormData(event.currentTarget))

    setSubmitting(false)

    if (!result.success) {
      setErrorMessage(result.error)
      return
    }

    // The backend only accepts a new password through the emailed reset link,
    // so a successful submit means a link is on its way, not that the password
    // has already changed. Saying so avoids a customer thinking it is done.
    setResetSent(true)
    setSuccessState(true)
  }

  const clearState = () => {
    setSuccessState(false)
    setErrorMessage(undefined)
    setResetSent(true)
  }

  return (
    <form onSubmit={handleSubmit} onReset={clearState} className="w-full">
      <AccountInfo
        label="Password"
        currentInfo={
          <span>The password is not shown for security reasons</span>
        }
        isSuccess={successState}
        isError={Boolean(errorMessage)}
        errorMessage={errorMessage}
        clearState={clearState}
        data-testid="account-password-editor"
      >
        {resetSent ? (
          <p className="text-small-regular text-ui-fg-base">
            We have emailed you a link to finish setting your new password.
            Open it within 15 minutes to complete the change.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Current password"
              name="current_password"
              required
              type="password"
              autoComplete="current-password"
              data-testid="old-password-input"
            />
            <Input
              label="New password"
              type="password"
              name="new_password"
              required
              autoComplete="new-password"
              data-testid="new-password-input"
            />
            <Input
              label="Confirm password"
              type="password"
              name="confirm_password"
              required
              autoComplete="new-password"
              data-testid="confirm-password-input"
            />
            <div className="col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="txt-compact-small-plus underline"
                data-testid="save-password-button"
              >
                {submitting ? "Sending link..." : "Send reset link"}
              </button>
            </div>
          </div>
        )}
      </AccountInfo>
    </form>
  )
}

export default ProfilePassword
