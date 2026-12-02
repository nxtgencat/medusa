import { Toaster } from "@modules/design/toaster"
import Footer from "@modules/layout/templates/footer"
import Nav from "@modules/layout/templates/nav"

/**
 * Outermost providers for every main page. Toasts live here so both the cart
 * and the account pages can raise them.
 */
export default async function MainProviders({
  children,
  countryCode,
}: {
  children: React.ReactNode
  countryCode: string
}) {
  return (
    <>
      <Nav countryCode={countryCode} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer countryCode={countryCode} />
      <Toaster />
    </>
  )
}
