import { NoticePanel } from "@modules/design/states"

export default function GlobalNotFound() {
  return (
    <main className="min-h-[70svh] bg-white">
      <NoticePanel
        eyebrow="Not found"
        title="Path not found"
        body="This page is not part of the shop. The catalogue is still where you left it."
        action={{ label: "Go to the store", href: "/" }}
      />
    </main>
  )
}
