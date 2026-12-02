import { listCollections } from "@lib/data/collections"
import { sortCollections } from "@lib/catalog/product"

import { LocalizedLink } from "@modules/design/localized-link"

/** The "Collections" hover panel under the primary nav. */
export async function MegaPanel({ countryCode }: { countryCode: string }) {
  const { collections } = await listCollections({
    fields: "id,handle,title,metadata",
  })
  const ordered = sortCollections(collections ?? [])

  return (
    <div
      id="mega-panel"
      className="absolute inset-x-0 top-full z-40 hidden border-b border-hairline-light bg-white shadow-sandal lg:block"
    >
      <div className="container-page py-8">
        <div className="grid gap-6 md:grid-cols-4">
          {ordered.map((collection) => {
            const thumbnail = (collection as { thumbnail?: string | null }).thumbnail
            return (
              <LocalizedLink
                key={collection.id}
                href={`/collections/${collection.handle}`}
                countryCode={countryCode}
                className="group flex items-center gap-4"
              >
                <span className="crimson-velvet size-16 shrink-0 overflow-hidden rounded-full border-2 border-gold-500">
                  {thumbnail ? (
                    <img
                      src={thumbnail}
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : null}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-display text-[16px] text-clay-800 transition-colors group-hover:text-kumkum-500">
                    {collection.title}
                  </span>
                  <span className="mt-0.5 block truncate text-[12.5px] text-clay-600">
                    Explore the realm
                  </span>
                </span>
              </LocalizedLink>
            )
          })}
        </div>
      </div>
    </div>
  )
}
