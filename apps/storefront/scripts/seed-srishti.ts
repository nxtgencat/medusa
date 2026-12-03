/**
 * Creates the Srishti Artlier catalogue in the running Medusa backend.
 *
 * The backend is not modified by this migration, and its initial seed creates
 * apparel demo products only. This script is the storefront's own data step: it
 * talks to the Admin API and creates the four collections and twelve products
 * the UI is designed for, with the source UI's prices and copy.
 *
 *   cd apps/storefront
 *   MEDUSA_ADMIN_EMAIL=... MEDUSA_ADMIN_PASSWORD=... pnpm run seed:catalogue
 *
 * Re-running it is safe: every record is matched by handle, and existing ones
 * are updated rather than duplicated.
 */
import fs from "node:fs"
import path from "node:path"

const BACKEND = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const EMAIL = process.env.MEDUSA_ADMIN_EMAIL
const PASSWORD = process.env.MEDUSA_ADMIN_PASSWORD
const PUBLIC_DIR = path.resolve(process.cwd(), "public")

/*
 * Where uploaded photographs are expected to live.
 *
 * The backend is the one that decides this: when S3_ENDPOINT is unset it falls
 * back to the local file provider and returns `<BACKEND_URL>/static/...` URLs
 * instead. Those URLs are served from the backend's own disk, which a
 * production image does not keep, so a catalogue seeded that way is born with
 * broken photographs. Comparing the returned URL against this base is how the
 * seed notices it uploaded into the wrong place.
 */
const FILE_URL = (process.env.S3_FILE_URL ?? "").replace(/\/+$/, "")
const BUCKET = (process.env.S3_BUCKET ?? "srishti-media").trim()
/*
 * The address this process can reach the bucket on. The public URL is served
 * by the bucket behind a reverse proxy, and that name often does not resolve
 * from inside a container, so the read-back check goes straight to the bucket.
 */
const INTERNAL_ENDPOINT = (
  process.env.S3_INTERNAL_ENDPOINT ??
  process.env.S3_PROBE_URL ??
  ""
).replace(/\/+$/, "")

type CollectionSeed = {
  handle: string
  title: string
  metadata: {
    line: string
    shortName: string
    order: number
    description: string
  }
  /** Cover and three thumbnail handles, from the source catalogue. */
  cover: string
  thumbs: [string, string, string]
}

type ProductSeed = {
  handle: string
  title: string
  collection: string
  /** Whole rupees; GST inclusive, matching the source catalogue. */
  price: number
  subtitle?: string
  badge?: string
  description: string
  featured: boolean
  heroOrder?: number
  devaName?: string
  stock: number
  weight: number
  dimensions: { length: number; width: number; height: number }
}

const FINISH_NOTE =
  "Printed in resin with fine temple detail, then hand-finished in a warm bronze tone. Crown, ornament and base detail are printed at 0.2 mm resolution."
const CARE_NOTE =
  "Dust with a dry, soft cloth. Keep away from direct sun and standing water."

const COLLECTIONS: CollectionSeed[] = [
  {
    handle: "lord-shiva",
    title: "Lord Shiva",
    cover: "nataraja",
    thumbs: ["aadi-yogi", "adhikara-nandi", "nataraja"],
    metadata: {
      line: "The destroyer, the dancer, the first yogi.",
      shortName: "Shiva",
      order: 1,
      description:
        "Adiyogi in meditation, Nataraja mid-dance, and Adhikara Nandi carrying the divine couple. Each piece is printed with fine crown and ornament detail, then inspected by hand.",
    },
  },
  {
    handle: "devi-shakti",
    title: "Devi Shakti",
    cover: "durga-ammavaru",
    thumbs: ["dandanatha-varahi", "kanakadhara-lakshmi", "durga-ammavaru"],
    metadata: {
      line: "The mother, in her many forms.",
      shortName: "Devi",
      order: 2,
      description:
        "Durga on her lion, Lakshmi with her overflowing pots, Varahi commanding the divine forces. Radiant halos and weapon detail, printed at scale.",
    },
  },
  {
    handle: "vishnu-bhakti",
    title: "Vishnu & Bhakti",
    cover: "kaliya-krishna",
    thumbs: ["sri-hanuman", "hayagriva", "sri-venkateswara-swamy"],
    metadata: {
      line: "Preservation, devotion and play.",
      shortName: "Vishnu",
      order: 3,
      description:
        "Krishna triumphant over Kaliya, Hanuman in devotion, Hayagriva with the sacred book, Venkateswara of Tirumala. The bhakti line, in miniature.",
    },
  },
  {
    handle: "temple-art",
    title: "Temple Art",
    cover: "indrajith",
    thumbs: ["yelli", "indrajith", "yelli"],
    metadata: {
      line: "Architecture, carried home.",
      shortName: "Temple",
      order: 4,
      description:
        "A two-in-one gopuram tower and the mythical Yali guardian. Compact pieces of temple architecture, printed on carved bases.",
    },
  },
]

const PRODUCTS: ProductSeed[] = [
  {
    handle: "aadi-yogi",
    title: "Aadi Yogi",
    collection: "lord-shiva",
    price: 3000,
    badge: "Signature Piece",
    description:
      "Serene bust of Adiyogi Shiva with the crescent moon, flowing jata locks and the coiled serpent at his shoulder.",
    featured: true,
    heroOrder: 2,
    devaName: "आदियोगी",
    stock: 8,
    weight: 900,
    dimensions: { length: 22, width: 18, height: 26 },
  },
  {
    handle: "adhikara-nandi",
    title: "Adhikara Nandi",
    collection: "lord-shiva",
    price: 2000,
    description:
      "Adhikara Nandi in a graceful dancing stance, carrying Lord Shiva and Parvati on his shoulders, on a lotus pedestal.",
    featured: false,
    heroOrder: 4,
    stock: 8,
    weight: 850,
    dimensions: { length: 24, width: 16, height: 22 },
  },
  {
    handle: "nataraja",
    title: "Nataraja",
    collection: "lord-shiva",
    price: 2000,
    badge: "Cover Piece",
    description:
      "Lord Shiva as the cosmic dancer, framed by the flaming Prabhavali ring and standing on a tiered temple base.",
    featured: true,
    heroOrder: 1,
    devaName: "नटराज",
    stock: 8,
    weight: 950,
    dimensions: { length: 24, width: 12, height: 30 },
  },
  {
    handle: "kaliya-krishna",
    title: "Kaliya Krishna",
    collection: "vishnu-bhakti",
    price: 2000,
    description:
      "Young Krishna dancing victoriously on the many hoods of the serpent Kaliya, full of movement and detail.",
    featured: true,
    heroOrder: 3,
    stock: 8,
    weight: 900,
    dimensions: { length: 20, width: 20, height: 24 },
  },
  {
    handle: "dandanatha-varahi",
    title: "Dandanatha Varahi",
    collection: "devi-shakti",
    price: 2000,
    description:
      "Goddess Varahi, commander of the Divine Mother's forces, seated on a lotus throne holding her sacred weapons.",
    featured: false,
    heroOrder: 6,
    stock: 8,
    weight: 880,
    dimensions: { length: 20, width: 18, height: 24 },
  },
  {
    handle: "sri-hanuman",
    title: "Sri Hanuman",
    collection: "vishnu-bhakti",
    price: 1500,
    description:
      "Sri Hanuman with a tall temple crown, seated on a rocky mount in a pose of devotion and strength.",
    featured: false,
    devaName: "श्री हनुमान",
    stock: 10,
    weight: 700,
    dimensions: { length: 18, width: 14, height: 26 },
  },
  {
    handle: "durga-ammavaru",
    title: "Durga Ammavaru",
    collection: "devi-shakti",
    price: 1500,
    description:
      "Durga Ammavaru riding her lion, holding the trishul and sword, crowned with a radiant halo.",
    featured: true,
    heroOrder: 5,
    devaName: "దుర్గ అమ్మవారు",
    stock: 10,
    weight: 780,
    dimensions: { length: 22, width: 16, height: 22 },
  },
  {
    handle: "kanakadhara-lakshmi",
    title: "Kanakadhara Lakshmi",
    collection: "devi-shakti",
    price: 1500,
    description:
      "Goddess Lakshmi seated on a lotus, flanked by overflowing pots of gold, the giver of abundance.",
    featured: true,
    heroOrder: 7,
    devaName: "ಕನಕಧಾರಾ ಲಕ್ಷ್ಮಿ",
    stock: 10,
    weight: 760,
    dimensions: { length: 20, width: 16, height: 20 },
  },
  {
    handle: "hayagriva",
    title: "Hayagriva",
    collection: "vishnu-bhakti",
    price: 1500,
    description:
      "Lord Hayagriva, the deity of knowledge and learning, seated with the conch, chakra and sacred book.",
    featured: false,
    stock: 10,
    weight: 720,
    dimensions: { length: 18, width: 14, height: 22 },
  },
  {
    handle: "yelli",
    title: "Yelli",
    collection: "temple-art",
    price: 600,
    description:
      "The mythical temple guardian Yali (Yelli), a lion-like creature with an ornate saddle and curling tail.",
    featured: false,
    stock: 12,
    weight: 420,
    dimensions: { length: 16, width: 10, height: 14 },
  },
  {
    handle: "sri-venkateswara-swamy",
    title: "Sri Venkateswara Swamy",
    collection: "vishnu-bhakti",
    price: 500,
    description:
      "Lord Venkateswara of Tirumala with his tall kireetam, flanked by the sacred shankha and chakra.",
    featured: false,
    heroOrder: 8,
    devaName: "శ్రీ వేంకటేశ్వర స్వామి",
    stock: 12,
    weight: 380,
    dimensions: { length: 16, width: 10, height: 20 },
  },
  {
    handle: "indrajith",
    title: "Indrajith",
    collection: "temple-art",
    price: 350,
    subtitle: "2 in 1 Temple Gopuram",
    description:
      "A 2-in-1 temple gopuram with a golden multi-tier tower on a carved black base, a compact piece of temple architecture.",
    featured: false,
    heroOrder: 9,
    stock: 12,
    weight: 360,
    dimensions: { length: 14, width: 10, height: 18 },
  },
]

const requireEnv = (name: string, value: string | undefined) => {
  if (!value) {
    throw new Error(
      `${name} is required. Pass it in the environment, e.g. ${name}=... pnpm run seed:catalogue`
    )
  }
  return value
}

async function main() {
  requireEnv("MEDUSA_ADMIN_EMAIL", EMAIL)
  requireEnv("MEDUSA_ADMIN_PASSWORD", PASSWORD)

  /*
   * S3_ENDPOINT without S3_FILE_URL is not a working combination: the S3
   * provider concatenates the public base onto every key, so a missing base
   * yields URLs like `/srishti-media/...` that no browser can resolve. Catching
   * it before the first upload keeps the catalogue and the message honest.
   */
  if (process.env.S3_ENDPOINT?.trim() && !FILE_URL) {
    throw new Error(
      "S3_ENDPOINT is set but S3_FILE_URL is empty. S3_FILE_URL must be the public " +
        "address the bucket is served from, e.g. https://media.srishtiartlier.com"
    )
  }

  const login = await fetch(`${BACKEND}/auth/user/emailpass`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  })

  if (!login.ok) {
    throw new Error(
      `Admin login failed (${login.status}). Create a user with \`medusa user\` in apps/backend first.`
    )
  }

  const { token } = (await login.json()) as { token: string }
  const headers = {
    "content-type": "application/json",
    authorization: `Bearer ${token}`,
  }

  const call = async <T>(method: string, route: string, body?: unknown): Promise<T> => {
    const response = await fetch(`${BACKEND}${route}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    })
    if (!response.ok) {
      const text = await response.text()
      throw new Error(`${method} ${route} failed (${response.status}): ${text.slice(0, 400)}`)
    }
    return (await response.json()) as T
  }

  // Reference data the catalogue needs.
  const { sales_channels } = await call<{ sales_channels: { id: string; name: string }[] }>(
    "GET",
    "/admin/sales-channels?limit=1"
  )
  const salesChannelId = sales_channels[0]?.id
  if (!salesChannelId) throw new Error("No sales channel found")

  const { store } = await call<{ store: { default_shipping_profile_id?: string } }>(
    "GET",
    "/admin/stores?limit=1"
  ).catch(() => ({ store: {} }))

  const { shipping_profiles } = await call<{ shipping_profiles: { id: string; type: string }[] }>(
    "GET",
    "/admin/shipping-profiles"
  )
  const shippingProfileId =
    shipping_profiles.find((profile) => profile.type === "default")?.id ??
    shipping_profiles[0]?.id
  if (!shippingProfileId) throw new Error("No shipping profile found")

  const { stock_locations } = await call<{ stock_locations: { id: string }[] }>(
    "GET",
    "/admin/stock-locations"
  )
  const stockLocationId = stock_locations[0]?.id
  if (!stockLocationId) throw new Error("No stock location found")
  void store

  // Collections: create or update by handle.
  const existing = await call<{
    collections: { id: string; handle: string }[]
  }>("GET", "/admin/collections?limit=100")

  const collectionIds = new Map<string, string>()
  for (const seed of COLLECTIONS) {
    const found = existing.collections.find((c) => c.handle === seed.handle)
    const payload = {
      title: seed.title,
      handle: seed.handle,
      metadata: {
        ...seed.metadata,
        cover: `/media/products/${seed.cover}.jpg`,
        thumbs: seed.thumbs
          .map((handle) => `/media/products/${handle}.jpg`)
          .join(","),
      },
    }
    if (found) {
      await call("POST", `/admin/collections/${found.id}`, payload)
      collectionIds.set(seed.handle, found.id)
    } else {
      const created = await call<{ collection: { id: string } }>(
        "POST",
        "/admin/collections",
        payload
      )
      collectionIds.set(seed.handle, created.collection.id)
    }
  }

  // The source catalogue has no variants. Medusa needs one option and one
  // variant per product, so a single "Format" option with a single value is
  // created jointly; the storefront never shows it as a selector.
  const optionTitle = "Format"
  const optionValue = "Sculpture"

  // Products: create or update by handle, then price, stock and media.
  const syncVariant = async (productId: string, seed: ProductSeed) => {
    const detail = await call<{
      product: {
        variants: {
          id: string
          inventory_items?: { id: string; inventory_item_id?: string }[]
        }[]
      }
    }>("GET", `/admin/products/${productId}?fields=*variants,*variants.inventory_items`)

    const variant = detail.product.variants[0]
    if (!variant) return

    await call("POST", `/admin/products/${productId}/variants/${variant.id}`, {
      prices: [{ currency_code: "inr", amount: seed.price }],
      weight: seed.weight,
      length: seed.dimensions.length,
      width: seed.dimensions.width,
      height: seed.dimensions.height,
    })

    const inventoryItemId =
      variant.inventory_items?.[0]?.inventory_item_id ?? variant.inventory_items?.[0]?.id
    if (!inventoryItemId) return

    const levelBody = { location_id: stockLocationId, stocked_quantity: seed.stock }
    const levels = await call<{
      inventory_levels: { id: string; location_id: string }[]
    }>("GET", `/admin/inventory-items/${inventoryItemId}/location-levels`)
    const existingLevel = levels.inventory_levels.find(
      (level) => level.location_id === stockLocationId
    )

    if (existingLevel) {
      await call(
        "POST",
        `/admin/inventory-items/${inventoryItemId}/location-levels/${existingLevel.location_id}`,
        { stocked_quantity: seed.stock }
      )
    } else {
      await call(
        "POST",
        `/admin/inventory-items/${inventoryItemId}/location-levels`,
        levelBody
      )
    }
  }

/**
 * Upload one photograph through Medusa's File Module and return its stored URL.
 *
 * The bytes belong in the catalogue, not in the storefront repository: a
 * product that points at `/media/...` breaks the moment the front end is
 * deployed without that folder, and the admin cannot replace the picture.
 *
 * Medusa's upload route takes multipart with the field name `files`; a JSON
 * base64 body is rejected as "request entity too large".
 */
const uploadImage = async (absolutePath: string, handle: string): Promise<string> => {
  const bytes = await fs.promises.readFile(absolutePath)
  const form = new FormData()
  form.append("files", new Blob([bytes], { type: "image/jpeg" }), `${handle}.jpg`)

  const response = await fetch(`${BACKEND}/admin/uploads`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: form,
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(
      `Image upload failed for ${handle} (${response.status}): ${text.slice(0, 300)}. ` +
        "Is the object store running and the bucket created?"
    )
  }

  const { files } = (await response.json()) as { files?: { id?: string; url?: string }[] }
  const stored = files?.[0]

  if (!stored?.url) {
    throw new Error(`Image upload for ${handle} returned no URL`)
  }

  /*
   * `id` is the provider's file key (`name-ULID.ext`), not a database id. The
   * read-back check needs it: the object lives at `/<bucket>/<key>` on the
   * bucket itself, while the public URL may have a different path prefix.
   */
  const fileKey = stored.id

  /*
   * Refuse a URL the storefront cannot load.
   *
   * When S3_* is unset the backend silently uses the local file provider and
   * answers with `<BACKEND_URL>/static/...`. That path is written to the
   * backend container's disk, which is not part of the production image and is
   * not reachable from the storefront, so every product would ship with a 404
   * for a photograph. Failing here names the cause instead of leaving a
   * catalogue that looks seeded and renders empty.
   */
  if (FILE_URL && !stored.url.startsWith(FILE_URL)) {
    throw new Error(
      `The backend stored ${handle} at ${stored.url}, which is not under S3_FILE_URL (${FILE_URL}). ` +
        "S3_ENDPOINT is probably unset, so Medusa fell back to local disk. " +
        "Set S3_ENDPOINT, S3_FILE_URL, S3_BUCKET and the credentials, then redeploy."
    )
  }

  /*
   * Read the object back twice, because the two addresses fail differently.
   *
   * The internal probe proves the bytes reached the bucket: bucket exists,
   * policy allows reads, credentials work.
   *
   * The public probe is the one that matters to a shopper. When the public base
   * is wrong — the usual mistake is leaving the bucket name out of S3_FILE_URL
   * — the object is stored correctly and every <img> still fails, and the
   * internal probe cannot see that because it never uses the public path.
   */
  const probeUrl =
    INTERNAL_ENDPOINT && fileKey
      ? `${INTERNAL_ENDPOINT}/${BUCKET}/${fileKey
          .split("/")
          .map(encodeURIComponent)
          .join("/")}`
      : undefined

  const assertReadable = async (address: string, what: string) => {
    let target: string
    try {
      target = new URL(address).href
    } catch {
      throw new Error(
        `The backend returned ${stored.url} for ${handle}, which is not an absolute URL. ` +
          "Set S3_FILE_URL to the bucket's public address, including the bucket name, " +
          "e.g. https://media.srishtiartlier.com/srishti-media"
      )
    }

    const response = await fetch(target, { method: "GET" })
    if (!response.ok) {
      throw new Error(
        `The ${what} for ${handle} is not readable (HTTP ${response.status}) at ${target}. ` +
          (what === "public URL"
            ? "Check that S3_FILE_URL includes the bucket name and that the bucket is public."
            : "Check that the storage service is running and its credentials are correct.")
      )
    }
  }

  if (probeUrl) {
    await assertReadable(probeUrl, "stored object")
  }

  /*
   * The public check is only meaningful when the public host is a real one.
   *
   * `localhost` and loopback addresses mean the process asking, not the bucket,
   * so from inside a container that check can never pass and would reject a
   * perfectly good local setup. A real domain — the only thing that ships — is
   * verified end to end.
   */
  let publicIsLoopback = false
  try {
    const host = new URL(stored.url).hostname
    publicIsLoopback =
      host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "0.0.0.0"
  } catch {
    publicIsLoopback = false
  }

  if (!publicIsLoopback) {
    await assertReadable(stored.url, "public URL")
  }

  return stored.url
}

  for (const seed of PRODUCTS) {
    const absoluteImage = path.join(PUBLIC_DIR, "media", "products", `${seed.handle}.jpg`)
    if (!fs.existsSync(absoluteImage)) {
      throw new Error(`Missing product photograph: ${absoluteImage}`)
    }

    const search = await call<{
      products: { id: string; handle: string; thumbnail?: string | null }[]
    }>("GET", `/admin/products?handle=${encodeURIComponent(seed.handle)}`)

    const existing = search.products[0]

    /*
     * Upload only when the product has no usable photograph yet.
     *
     * Medusa names an upload after its content hash, so uploading the same file
     * again stores a second object and leaves the first orphaned. A redeploy
     * would grow the bucket by every product image each time. Reusing the
     * stored URL keeps the bucket flat; delete the product's thumbnail in the
     * admin to force a fresh upload.
     *
     * A thumbnail is only reusable when it is served by the bucket. A product
     * seeded before the bucket was configured points at the backend's local
     * disk; keeping it would leave a permanent 404, so it is replaced.
     */
    /*
     * A stored thumbnail is only reusable when it is a live object under the
     * configured public base. Prefix matching alone is not enough: it accepts
     * `https://host/file.jpg` when the base is `https://host`, and that missing
     * bucket segment is exactly the misconfiguration that serves 400s. The
     * seed therefore trusts a stored URL only when it also contains the bucket,
     * and any doubt sends it back through an upload, which is verified.
     */
    const reusable =
      existing?.thumbnail && existing.thumbnail.startsWith("http")
        ? existing.thumbnail
        : undefined
    const isInBucket = Boolean(
      reusable && FILE_URL && reusable.startsWith(FILE_URL) && reusable.includes(`/${BUCKET}/`)
    )

    const imageUrl = isInBucket ? (reusable as string) : await uploadImage(absoluteImage, seed.handle)

    const metadata = {
      subtitle: seed.subtitle ?? "",
      badge: seed.badge ?? "",
      devaName: seed.devaName ?? "",
      line: seed.subtitle ?? seed.description.split(".")[0] + ".",
      story: seed.description,
      materialNotes: FINISH_NOTE,
      careNotes: CARE_NOTE,
      featured: seed.featured ? "true" : "false",
      heroOrder: seed.heroOrder ? String(seed.heroOrder) : "",
    }

    let productId = existing?.id
    const body = {
      title: seed.title,
      handle: seed.handle,
      description: seed.description,
      status: "published",
      collection_id: collectionIds.get(seed.collection),
      shipping_profile_id: shippingProfileId,
      sales_channels: [{ id: salesChannelId }],
      metadata,
      images: [{ url: imageUrl }],
      options: [{ title: optionTitle, values: [optionValue] }],
      variants: [
        {
          title: optionValue,
          sku: `SRISHTI-${seed.handle.toUpperCase()}`,
          manage_inventory: true,
          options: { [optionTitle]: optionValue },
          prices: [{ currency_code: "inr", amount: seed.price }],
          weight: seed.weight,
          length: seed.dimensions.length,
          width: seed.dimensions.width,
          height: seed.dimensions.height,
        },
      ],
    }

    if (productId) {
      // Options are create-time only in Medusa 2.16+: an update that includes
      // `options` is rejected. Variant options are left untouched on re-runs.
      //
      // `thumbnail` is set explicitly because an update ignores `images`, so a
      // product that was seeded before the bucket existed would keep its old
      // local-disk URL forever.
      const { options: _options, variants: _variants, ...updateBody } = body
      await call("POST", `/admin/products/${productId}`, {
        ...updateBody,
        thumbnail: imageUrl,
      })
      await syncVariant(productId, seed)
    } else {
      const created = await call<{ product: { id: string } }>(
        "POST",
        "/admin/products",
        { ...body, thumbnail: imageUrl }
      )
      productId = created.product.id
      await syncVariant(productId, seed)
    }

    console.log(`  ${seed.handle}: ${seed.title} at ₹${seed.price}`)
  }

  console.log(`\nCatalogue ready: ${COLLECTIONS.length} collections, ${PRODUCTS.length} products.`)

  // The backend's own seed creates apparel demo products for a different
  // storefront. They would appear beside the sculptures, so they are set back
  // to draft. Nothing is deleted: setting status back to "published" restores
  // them, and the handles are listed here so the change is auditable.
  const STARTER_DEMO_HANDLES = ["t-shirt", "sweatshirt", "sweatpants", "shorts"]
  const allProducts = await call<{ products: { id: string; handle: string; status: string }[] }>(
    "GET",
    "/admin/products?limit=200"
  )
  const toHide = allProducts.products.filter(
    (product) =>
      STARTER_DEMO_HANDLES.includes(product.handle) || product.handle.startsWith("demo-")
  )
  const hidden: string[] = []
  for (const product of toHide) {
    if (product.status === "draft") continue
    await call("POST", `/admin/products/${product.id}`, { status: "draft" })
    hidden.push(product.handle)
  }

  if (hidden.length) {
    console.log(`Unpublished ${hidden.length} starter demo products (status set to draft):`)
    console.log(`  ${hidden.join(", ")}`)
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? (error.stack ?? error.message) : error)
  const cause = error instanceof Error ? (error as { cause?: unknown }).cause : undefined
  if (cause) console.error("cause:", cause)
  process.exit(1)
})
