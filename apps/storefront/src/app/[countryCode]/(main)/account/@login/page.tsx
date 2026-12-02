import { AuthForms } from "@modules/account/templates/auth-forms"

/** The `@login` slot renders when there is no customer. */
export default async function LoginPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  return <AuthForms countryCode={countryCode} />
}
