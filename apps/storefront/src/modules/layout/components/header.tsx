"use client"

import { usePathname } from "next/navigation"
import { Menu, Search, ShoppingBag, User } from "lucide-react"
import { useEffect, useState } from "react"

import { cn } from "@lib/design/cn"

import { LocalizedLink, LocalizedNavLink } from "@modules/design/localized-link"
import { useCartCount } from "../hooks/use-cart-count"

const primaryNav = [
  { label: "Shop", href: "/shop" },
  { label: "Collections", href: "/shop", mega: true },
  { label: "Our story", href: "/craft" },
]

/**
 * The white header bar. Navigation, search, account, cart count and the mobile
 * menu button; the mega panel is rendered by the server component beside it.
 */
export function Header({
  countryCode,
  initialCartCount,
  megaPanel,
}: {
  countryCode: string
  initialCartCount: number
  megaPanel?: React.ReactNode
}) {
  const pathname = usePathname()
  // The server renders the initial count; the hook keeps it current after a
  // cart mutation without waiting for a full navigation.
  const { count: cartCount } = useCartCount(initialCartCount)
  const [megaOpen, setMegaOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  const isActive = (href: string) =>
    href === "/shop"
      ? pathname === `/${countryCode}/shop` ||
        pathname.startsWith(`/${countryCode}/collections`)
      : pathname.startsWith(`/${countryCode}${href}`)

  return (
    <header
      className="relative z-40 border-b border-hairline-light bg-white"
      onMouseLeave={() => setMegaOpen(false)}
    >
      <div className="container-page">
        <div className="flex h-[72px] items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <LocalizedLink
              href="/"
              countryCode={countryCode}
              className="group inline-flex items-center"
              aria-label="Srishti Artlier, home"
            >
              <img
                src="/media/brand/wordmark.png"
                alt="Srishti Artlier"
                width={280}
                height={96}
                className="h-8 w-auto transition-opacity duration-200 group-hover:opacity-80"
              />
            </LocalizedLink>

            <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
              {primaryNav.map((item) =>
                item.mega ? (
                  <button
                    key={item.label}
                    type="button"
                    className={cn(
                      "relative py-2 text-[13.5px] font-medium transition-colors",
                      megaOpen ? "text-kumkum-500" : "text-clay-600 hover:text-clay-800"
                    )}
                    onMouseEnter={() => setMegaOpen(true)}
                    onFocus={() => setMegaOpen(true)}
                    onClick={() => setMegaOpen((open) => !open)}
                    aria-expanded={megaOpen}
                    aria-controls="mega-panel"
                  >
                    {item.label}
                  </button>
                ) : (
                  <LocalizedNavLink
                    key={item.label}
                    href={item.href}
                    countryCode={countryCode}
                    active={isActive(item.href)}
                    className="relative py-2 text-[13.5px] font-medium text-clay-600 transition-colors hover:text-clay-800"
                    activeClassName="text-kumkum-500"
                  >
                    {item.label}
                  </LocalizedNavLink>
                )
              )}
            </nav>
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("srishti:open-search"))}
              className="grid size-10 place-items-center rounded-full text-clay-600 transition-colors hover:bg-sandal-100 hover:text-clay-800"
              aria-label="Search"
              data-testid="nav-search-button"
            >
              <Search size={17} strokeWidth={1.8} />
            </button>

            <LocalizedLink
              href="/account"
              countryCode={countryCode}
              className="grid size-10 place-items-center rounded-full text-clay-600 transition-colors hover:bg-sandal-100 hover:text-clay-800 sm:hidden"
              aria-label="Account"
            >
              <User size={17} strokeWidth={1.8} />
            </LocalizedLink>
            <LocalizedLink
              href="/account"
              countryCode={countryCode}
              className="hidden size-10 place-items-center rounded-full text-clay-600 transition-colors hover:bg-sandal-100 hover:text-clay-800 sm:grid"
              aria-label="Account"
            >
              <User size={17} strokeWidth={1.8} />
            </LocalizedLink>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("srishti:open-cart"))}
              className="relative grid size-10 place-items-center rounded-full text-clay-600 transition-colors hover:bg-sandal-100 hover:text-clay-800"
              aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
              data-testid="nav-cart-link"
            >
              <ShoppingBag size={17} strokeWidth={1.8} />
              {cartCount > 0 ? (
                <span
                  className="num absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-kumkum-500 px-1 text-[10.5px] font-semibold leading-[18px] text-white"
                  aria-hidden="true"
                >
                  {cartCount > 9 ? "9+" : cartCount}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="grid size-10 place-items-center rounded-full text-clay-600 transition-colors hover:bg-sandal-100 hover:text-clay-800 lg:hidden"
              aria-label="Open menu"
              data-testid="nav-menu-button"
            >
              <Menu size={19} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </div>

      {megaOpen ? megaPanel : null}
      {menuOpen ? (
        <MobileMenu
          countryCode={countryCode}
          onClose={() => setMenuOpen(false)}
        />
      ) : null}

      <div className="sr-only" aria-live="polite">
        {cartCount > 0 ? `${cartCount} items in cart` : ""}
      </div>
    </header>
  )
}

const menuLinks = [
  { label: "Shop all", href: "/shop" },
  { label: "Our story", href: "/craft" },
  { label: "Your account", href: "/account" },
]

const menuCollections = [
  { label: "Lord Shiva", href: "/collections/lord-shiva" },
  { label: "Devi Shakti", href: "/collections/devi-shakti" },
  { label: "Vishnu & Bhakti", href: "/collections/vishnu-bhakti" },
  { label: "Temple Art", href: "/collections/temple-art" },
]

function MobileMenu({
  countryCode,
  onClose,
}: {
  countryCode: string
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = previous
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 bg-white lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      data-testid="nav-menu-popup"
    >
      <div className="container-page flex h-full flex-col">
        <div className="flex h-[72px] items-center justify-between">
          <img
            src="/media/brand/wordmark.png"
            alt="Srishti Artlier"
            width={280}
            height={96}
            className="h-9 w-auto"
          />
          <button
            type="button"
            onClick={onClose}
            className="grid size-11 place-items-center rounded-full border border-hairline-light text-clay-600"
            aria-label="Close menu"
            data-testid="close-menu-button"
          >
            <svg viewBox="0 0 14 14" className="size-3.5" aria-hidden="true">
              <path
                d="M2 2l10 10M12 2L2 12"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <nav className="flex flex-col gap-0.5 pt-5" aria-label="Mobile">
          {menuLinks.map((link) => (
            <LocalizedLink
              key={link.href}
              href={link.href}
              countryCode={countryCode}
              onClick={onClose}
              className="font-display text-[clamp(26px,6.4vw,36px)] leading-[1.3] text-clay-800 transition-colors hover:text-kumkum-500"
            >
              {link.label}
            </LocalizedLink>
          ))}
        </nav>

        <div className="mt-8 border-t border-hairline-light pt-5">
          <p className="text-[12px] font-medium text-clay-600">Collections</p>
          <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
            {menuCollections.map((collection) => (
              <LocalizedLink
                key={collection.href}
                href={collection.href}
                countryCode={countryCode}
                onClick={onClose}
                className="py-1.5 text-[14px] text-clay-600 transition-colors hover:text-clay-800"
              >
                {collection.label}
              </LocalizedLink>
            ))}
          </div>
        </div>

        <div className="mt-auto pb-8 pt-5">
          <a
            href="https://wa.me/910000000000"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[14px] font-medium text-kumkum-500"
          >
            Message the studio
          </a>
          <LocalizedLink
            href="/account"
            countryCode={countryCode}
            onClick={onClose}
            className="mt-3 block text-[14px] text-clay-600"
          >
            Your account
          </LocalizedLink>
        </div>
      </div>
    </div>
  )
}
