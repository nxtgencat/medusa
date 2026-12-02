import { NoticePanel } from "@modules/design/states"

import { TransferActions } from "@modules/order/components/transfer-actions"

/**
 * Order transfer: accepting moves ownership of the order to another customer.
 * The copy states the consequence plainly before either button is pressed.
 */
export default async function TransferPage({
  params,
}: {
  params: Promise<{ countryCode: string; id: string; token: string }>
}) {
  const { countryCode, id, token } = await params

  return (
    <div className="container-page max-w-2xl py-12 md:py-16">
      <NoticePanel
        eyebrow={`Order ${id}`}
        title="A transfer request"
        body="Someone has asked to take ownership of this order. If you accept, the new owner takes over everything associated with it. If you do not recognise the request, decline it and nothing changes."
      />
      <div className="mx-auto mt-6 max-w-md">
        <TransferActions id={id} token={token} />
      </div>
      <p className="mt-6 text-center text-[12px] text-clay-600">
        Question about this request? Write to{" "}
        <a href={`mailto:care@srishtiartlier.com`} className="underline underline-offset-2">
          care@srishtiartlier.com
        </a>
        .
      </p>
      <p className="mt-1 text-center text-[12px] text-clay-600">Country: {countryCode}</p>
    </div>
  )
}
