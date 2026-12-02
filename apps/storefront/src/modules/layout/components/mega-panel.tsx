import { listCollections } from "@lib/data/collections"
import { collectionMeta, sortCollections } from "@lib/catalog/product"

import { LocalizedLink } from "@modules/design/localized-link"

/**
 * The "Collections" hover panel under the primary nav.
 *
 * Medusa collections have no thumbnail field: the cover lives in the
 * collection's metadata, written by the catalogue seed, so the panel reads it
 * the same way the home page's medallions do.
 */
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
            const meta = collectionMeta(collection)
            return (
              <LocalizedLink
                key={collection.id}
                href={`/collections/${collection.handle}`}
                countryCode={countryCode}
                className="group flex items-center gap-4"
              >
                <span className="crimson-velvet size-16 shrink-0 overflow-hidden rounded-full border-2 border-gold-500">
                  {meta.cover ? (
                    <img
                      src={meta.cover}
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
                    {meta.line || "Explore the realm"}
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
