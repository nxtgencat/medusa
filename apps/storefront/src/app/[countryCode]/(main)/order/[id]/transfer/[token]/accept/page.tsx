import { acceptTransferRequest } from "@lib/data/orders"
import { NoticePanel } from "@modules/design/states"

export default async function TransferResultPage({
  params,
}: {
  params: Promise<{ id: string; token: string }>
}) {
  const { id, token } = await params
  const { success, error } = await acceptTransferRequest(id, token)

  return (
    <div className="container-page max-w-2xl py-12 md:py-16">
      <NoticePanel
        eyebrow={`Order ${id}`}
        title={success ? "Order transferred" : "That did not work"}
        body={
          success
            ? "The order now belongs to the new owner."
            : (error ?? "The request may have expired. Open your account to check the order.")
        }
        action={{ label: "Go to your orders", href: "/account/orders" }}
      />
    </div>
  )
}
