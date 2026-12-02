"use client"

import { usePathname } from "next/navigation"

import { cn } from "@lib/design/cn"
import { LocalizedLink } from "@modules/design/localized-link"

import { SignOutButton } from "./sign-out-button"

const links = [
  { href: "/account", label: "Overview", end: true },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/profile", label: "Profile" },
]

/**
 * The account shell. Only pages Medusa can back are listed; the active item is
 * read from the pathname, so no page has to pass it.
 */
export function AccountShell({
  countryCode,
  email,
  firstName,
  children,
}: {
  countryCode: string
  email: string
  firstName: string | null
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const base = `/${countryCode}`
  const activePath = pathname.startsWith(base) ? pathname.slice(base.length) : pathname
  const isOverview = activePath === "/account"

  return (
    <div className="container-page py-8 md:py-10" data-testid="account-page">
      {isOverview ? (
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12px] text-clay-600">
          <LocalizedLink href="/" countryCode={countryCode} className="hover:text-clay-800">
            Home
          </LocalizedLink>
          <span aria-hidden="true">/</span>
          <span className="text-clay-800">Account</span>
        </nav>
      ) : (
        <LocalizedLink
          href="/account"
          countryCode={countryCode}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-clay-600 hover:text-clay-800"
        >
          ← Your account
        </LocalizedLink>
      )}

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-4">
        <h1
          className="font-display text-[clamp(28px,3.6vw,42px)] leading-tight text-clay-800"
          data-testid={isOverview ? "welcome-message" : undefined}
          data-value={firstName ?? undefined}
        >
          {isOverview ? (firstName ? `Namaste, ${firstName}` : "Your account") : headingFor(activePath)}
        </h1>
        <p className="text-[12.5px] text-clay-600">{email}</p>
      </div>

      <div className="mt-7 grid gap-7 lg:grid-cols-[200px_1fr] lg:gap-12">
        <nav
          aria-label="Account"
          data-testid="account-nav"
          className="-mx-1 flex gap-1 overflow-x-auto pb-2 lg:sticky lg:top-24 lg:mx-0 lg:h-fit lg:flex-col lg:overflow-visible lg:pb-0"
        >
          {links.map((link) => {
            const active = link.end
              ? activePath === link.href
              : activePath.startsWith(link.href)
            return (
              <LocalizedLink
                key={link.href}
                href={link.href}
                countryCode={countryCode}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-inner px-3 py-2 text-[13.5px] transition-colors",
                  active
                    ? "bg-sandal-100 font-medium text-clay-800"
                    : "text-clay-600 hover:bg-sandal-100 hover:text-clay-800"
                )}
              >
                {link.label}
              </LocalizedLink>
            )
          })}
          <SignOutButton />
        </nav>

        <div className="min-w-0">{children}</div>
      </div>
    </div>
  )
}

const headingFor = (path: string) => {
  if (path.startsWith("/account/orders")) return "Orders"
  if (path.startsWith("/account/addresses")) return "Addresses"
  if (path.startsWith("/account/profile")) return "Profile"
  return "Your account"
}
