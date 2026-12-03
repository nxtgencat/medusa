import { Toaster } from "@modules/design/toaster"
import Footer from "@modules/layout/templates/footer"
import Nav from "@modules/layout/templates/nav"

/**
 * Outermost providers for every main page. The nav owns the cart provider, so
 * it receives the page as children; the footer is outside it because nothing
 * there adds to the cart.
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
      <Nav countryCode={countryCode}>{children}</Nav>
      <Footer countryCode={countryCode} />
      <Toaster />
    </>
  )
}
