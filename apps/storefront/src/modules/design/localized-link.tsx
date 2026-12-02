"use client"

import Link from "next/link"

import { cn } from "@lib/design/cn"

/**
 * Every internal link in the store needs the country segment, or region
 * routing redirects. One component owns that rule.
 */
export function LocalizedLink({
  href,
  countryCode,
  children,
  className,
  prefetch,
  onClick,
  ...rest
}: {
  href: string
  countryCode: string
  children: React.ReactNode
  className?: string
  prefetch?: boolean
  onClick?: () => void
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className" | "onClick">) {
  const prefix = `/${countryCode}`
  const isExternal =
    href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("tel:")
  const isHash = href.startsWith("#")
  const path = isExternal || isHash ? href : href.startsWith(prefix) ? href : `${prefix}${href}`

  if (isExternal) {
    return (
      <a
        href={href}
        className={className}
        target={href.startsWith("http") ? "_blank" : undefined}
        rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
        onClick={onClick}
        {...rest}
      >
        {children}
      </a>
    )
  }

  return (
    <Link href={path} prefetch={prefetch} className={className} onClick={onClick} {...rest}>
      {children}
    </Link>
  )
}

/** The same link, announced as the current page when `active`. */
export function LocalizedNavLink({
  href,
  countryCode,
  active,
  children,
  className,
  activeClassName,
}: {
  href: string
  countryCode: string
  active?: boolean
  children: React.ReactNode
  className?: string
  activeClassName?: string
}) {
  return (
    <LocalizedLink
      href={href}
      countryCode={countryCode}
      aria-current={active ? "page" : undefined}
      className={cn(className, active && activeClassName)}
    >
      {children}
    </LocalizedLink>
  )
}
