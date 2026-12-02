"use client"

import { Toaster as SonnerToaster } from "sonner"
import { AlertCircle, Check, Info } from "lucide-react"

/**
 * Toasts. Sonner's base stylesheet sets a system font on the toaster element,
 * so it runs unstyled here and `toast.css` gives it the store's card, accent
 * rule and typography explicitly.
 */
export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      offset={{ bottom: 24, right: 24 }}
      mobileOffset={{ bottom: 84, right: 16, left: 16 }}
      gap={10}
      visibleToasts={3}
      closeButton={false}
      className="toaster-root z-[70]"
      icons={{
        success: <Check size={13} strokeWidth={2.8} />,
        error: <AlertCircle size={13} strokeWidth={2.4} />,
        info: <Info size={13} strokeWidth={2.4} />,
        warning: <AlertCircle size={13} strokeWidth={2.4} />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: "app-toast",
          title: "app-toast-title",
          description: "app-toast-description",
          content: "app-toast-content",
          icon: "app-toast-icon",
          actionButton: "app-toast-action",
          cancelButton: "app-toast-cancel",
        },
      }}
    />
  )
}
