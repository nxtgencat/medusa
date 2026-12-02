import { declineTransferRequest } from "@lib/data/orders"
import { NoticePanel } from "@modules/design/states"

export default async function TransferResultPage({
  params,
}: {
  params: Promise<{ id: string; token: string }>
}) {
  const { id, token } = await params
  const { success, error } = await declineTransferRequest(id, token)

  return (
    <div className="container-page max-w-2xl py-12 md:py-16">
      <NoticePanel
        eyebrow={`Order ${id}`}
        title={success ? "Transfer declined" : "That did not work"}
        body={
          success
            ? "The order stays yours. Nothing has changed."
            : (error ?? "The request may have expired. Open your account to check the order.")
        }
        action={{ label: "Go to your orders", href: "/account/orders" }}
      />
    </div>
  )
}
