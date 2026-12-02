import { NoticePanel } from "@modules/design/states"

export default async function MainNotFound(props: {
  params?: Promise<{ countryCode: string }>
}) {
  const countryCode = (await props.params?.catch(() => undefined))?.countryCode ?? "in"

  return (
    <div className="bg-white" data-testid="not-found">
      <NoticePanel
        eyebrow="Not found"
        title="Path not found"
        body="This page is not part of the shop. The catalogue is still where you left it."
        action={{ label: "Browse the objects", href: `/${countryCode}/shop` }}
        secondary={{ label: "Go to the home page", href: `/${countryCode}` }}
      />
    </div>
  )
}
