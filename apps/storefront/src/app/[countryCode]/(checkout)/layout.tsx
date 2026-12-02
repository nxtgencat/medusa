import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default function CheckoutLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ countryCode: string }>
}) {
  return (
    <div className="relative w-full bg-white small:min-h-screen">
      <div className="h-[72px] border-b border-hairline-light bg-white">
        <nav className="container-page flex h-full items-center justify-between">
          <LocalizedClientLink
            href="/cart"
            className="flex flex-1 basis-0 items-center gap-2 text-[12px] font-semibold text-clay-600 transition-colors hover:text-clay-800"
            data-testid="back-to-cart-link"
          >
            <svg viewBox="0 0 16 16" className="size-3.5 rotate-90" aria-hidden="true" fill="none">
              <path
                d="M4 6l4 4 4-4"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Back to cart
          </LocalizedClientLink>
          <LocalizedClientLink
            href="/"
            className="inline-flex items-center"
            aria-label="Srishti Artlier, home"
            data-testid="store-link"
          >
            <img
              src="/media/brand/wordmark.png"
              alt="Srishti Artlier"
              width={280}
              height={96}
              className="h-8 w-auto"
            />
          </LocalizedClientLink>
          <div className="flex-1 basis-0" />
        </nav>
      </div>
      <div className="relative" data-testid="checkout-container">
        {children}
      </div>
      <div className="border-t border-hairline-light py-4 text-center text-[12px] text-clay-600">
        Secure checkout · Free standard delivery over ₹12,000
      </div>
    </div>
  )
}
