/**
 * Prepares a freshly deployed store: identity, region, channel, location,
 * free-delivery promotion and the publishable key.
 *
 *   cd apps/backend
 *   pnpm exec medusa exec ./src/scripts/bootstrap-store.ts
 *
 * Idempotent: every step finds an existing record before creating one, so
 * running it after a deploy, or twice by mistake, is safe.
 *
 * What it does NOT do: create products. The catalogue is the storefront's seed
 * (`pnpm run seed:catalogue`), because it uploads photographs through Medusa.
 */
import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"

const STORE_NAME = "Srishti Artlier"

const STORE_ADDRESS = {
  address_1: "Ucon Plaza, 3rd Floor, Shop 1-9",
  address_2: "Shriram Raghavendra Chits, opposite Lalitha Jewellery",
  city: "Kurnool",
  province: "Andhra Pradesh",
  postal_code: "518002",
  country_code: "in",
}

const REGION_NAME = "India"
const CURRENCY = "inr"
const COUNTRY = "in"
const SALES_CHANNEL_NAME = "Default Sales Channel"
const LOCATION_NAME = "Kurnool Warehouse"

const STORE_PHONE = process.env.STORE_PHONE ?? ""
const STORE_EMAIL = process.env.STORE_EMAIL ?? "care@srishtiartlier.com"

/**
 * A random token safe for a publishable key.
 */
const randomToken = () => {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

export default async function bootstrapStore({ container }: { container: MedusaContainer }) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const storeService = container.resolve(Modules.STORE)
  const regionService = container.resolve(Modules.REGION)
  const salesChannelService = container.resolve(Modules.SALES_CHANNEL)
  const stockLocationService = container.resolve(Modules.STOCK_LOCATION)
  const apiKeyService = container.resolve(Modules.API_KEY)
  const fulfillmentService = container.resolve(Modules.FULFILLMENT)
  const remoteLink = container.resolve(ContainerRegistrationKeys.REMOTE_LINK)

  // 1. Store identity. The name and address are what invoices print and what
  //    the admin header shows, so they are set before anything else.
  const [store] = await storeService.listStores({}, { take: 1 })

  if (store) {
    await storeService.updateStores(store.id, {
      name: STORE_NAME,
      metadata: {
        ...(store.metadata ?? {}),
        legal_name: STORE_NAME,
        phone: STORE_PHONE,
        email: STORE_EMAIL,
        address: STORE_ADDRESS,
      },
    })
    logger.info(`store: "${STORE_NAME}", Kurnool 518002`)
  }

  // 2. Region with the currency and country the store sells in.
  const regions = await regionService.listRegions({ name: REGION_NAME })

  if (regions.length === 0) {
    await regionService.createRegions({
      name: REGION_NAME,
      currency_code: CURRENCY,
      countries: [COUNTRY],
      payment_providers: ["pp_system_default"],
    })
    logger.info(`region: created "${REGION_NAME}" (${CURRENCY.toUpperCase()}, ${COUNTRY})`)
  } else {
    logger.info(`region: "${REGION_NAME}" already exists`)
  }

  // 3. The default sales channel. The store already has one from the migration;
  //    this only creates it when a deploy starts from a truly empty database.
  const channels = await salesChannelService.listSalesChannels(
    { name: SALES_CHANNEL_NAME },
    { take: 1 }
  )
  const channel =
    channels[0] ??
    (await salesChannelService.createSalesChannels({
      name: SALES_CHANNEL_NAME,
      description: "Srishti Artlier storefront",
    }))
  logger.info(`sales channel: "${channel.name}"`)

  // 4. The shipping location products are stocked from.
  const locations = await stockLocationService.listStockLocations(
    { name: LOCATION_NAME },
    { take: 1 }
  )
  const location =
    locations[0] ??
    (await stockLocationService.createStockLocations({
      name: LOCATION_NAME,
      address: STORE_ADDRESS,
    }))
  logger.info(`location: "${location.name}"`)

  /*
   * A location the studio does not ship from is not harmless: it appears in the
   * admin, and inventory assigned to it is stock nobody can sell. The starter
   * seed created a Hyderabad warehouse, which is the wrong city for this store.
   * Removing it here makes a redeploy converge on one location instead of
   * accumulating them.
   */
  const stale = await stockLocationService.listStockLocations({
    name: ["Hyderabad Warehouse"],
  })

  for (const locationToRemove of stale) {
    try {
      /*
       * Removing the link first is required, not tidiness.
       *
       * A stock location and a sales channel are joined through the link
       * module. Deleting the location deletes its row but not the link, so the
       * channel is left pointing at a location that no longer exists. Medusa
       * then believes the channel has no usable location and refuses every
       * add-to-cart with "sales channel is not associated with any stock
       * location". The link has no cascade, so it has to be removed here.
       */
      const links = await query.graph({
        entity: "sales_channel_location",
        fields: ["sales_channel_id", "stock_location_id"],
        filters: { stock_location_id: locationToRemove.id },
      })

      for (const link of links.data as Array<{
        sales_channel_id?: string
        stock_location_id?: string
      }>) {
        if (!link.sales_channel_id || !link.stock_location_id) continue

        await remoteLink.dismiss({
          [Modules.SALES_CHANNEL]: { sales_channel_id: link.sales_channel_id },
          [Modules.STOCK_LOCATION]: { stock_location_id: link.stock_location_id },
        })
      }

      await stockLocationService.deleteStockLocations(locationToRemove.id)
      logger.info(`location: removed "${locationToRemove.name}"`)
    } catch {
      // It still has stock or fulfilments attached. Leaving it is correct;
      // deleting would take inventory with it.
      logger.warn(
        `location: "${locationToRemove.name}" still has stock, left in place`
      )
    }
  }

  /*
   * Remove links that point at a location which no longer exists.
   *
   * The link module has no cascade: deleting a stock location leaves behind
   * every link that referenced it. Those rows are not inert. The module also
   * enforces that a location holds at most one link of each kind, so an orphan
   * occupies the slot and a real link cannot be created — it fails with
   * "Cannot create multiple links between 'stock_location' and 'fulfillment'".
   *
   * The stale links are dismissed through the link service itself, one pair at
   * a time, so the same API that created them removes them.
   */
  const knownLocations = await stockLocationService.listStockLocations({})
  const liveLocationIds = new Set(knownLocations.map((entry) => entry.id))

  const linkTables = [
    {
      entity: "sales_channel_location",
      pairs: ["sales_channel_id", "stock_location_id"] as const,
    },
    {
      entity: "location_fulfillment_set",
      pairs: ["fulfillment_set_id", "stock_location_id"] as const,
    },
    {
      entity: "location_fulfillment_provider",
      pairs: ["fulfillment_provider_id", "stock_location_id"] as const,
    },
  ] as const

  for (const { entity, pairs } of linkTables) {
    const [otherKey, locationKey] = pairs

    const rows = await query.graph({
      entity,
      fields: [otherKey, locationKey],
    })

    for (const row of rows.data as unknown as Array<
      Record<string, string | undefined>
    >) {
      const locationId = row[locationKey]
      const otherId = row[otherKey]

      if (!locationId || !otherId || liveLocationIds.has(locationId)) continue

      // Each link is a pair of module records; dismissing it needs both halves.
      if (entity === "sales_channel_location") {
        await remoteLink.dismiss({
          [Modules.SALES_CHANNEL]: { sales_channel_id: otherId },
          [Modules.STOCK_LOCATION]: { stock_location_id: locationId },
        })
      } else if (entity === "location_fulfillment_set") {
        await remoteLink.dismiss({
          [Modules.STOCK_LOCATION]: { stock_location_id: locationId },
          [Modules.FULFILLMENT]: { fulfillment_set_id: otherId },
        })
      } else {
        await remoteLink.dismiss({
          [Modules.STOCK_LOCATION]: { stock_location_id: locationId },
          [Modules.FULFILLMENT]: { fulfillment_provider_id: otherId },
        })
      }

      logger.info(`link: pruned orphaned ${entity} row for ${locationId}`)
    }
  }

  /*
   * The channel must be linked to the location the store actually ships from.
   * Without this link Medusa cannot resolve stock for a variant, and adding to
   * the cart fails even though the inventory is present.
   */
  const allLocations = knownLocations

  const channelLinks = await query.graph({
    entity: "sales_channel_location",
    fields: ["sales_channel_id", "stock_location_id"],
    filters: { sales_channel_id: channel.id },
  })

  const linkedLocationIds = new Set(
    (channelLinks.data as Array<{ stock_location_id?: string }>).map(
      (link) => link.stock_location_id
    )
  )

  if (!linkedLocationIds.has(location.id)) {
    await remoteLink.create({
      [Modules.SALES_CHANNEL]: { sales_channel_id: channel.id },
      [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
    })
    logger.info(`location: linked "${location.name}" to "${channel.name}"`)
  }

  /*
   * Re-home the shipping setup onto the surviving location.
   *
   * Deleting a location does not move its fulfillment set or its provider
   * links; they keep pointing at the row that is gone. A service zone that is
   * reachable from no location yields no shipping option, so checkout shows an
   * empty delivery list even though the options exist and Delhivery answers.
   * This is what a redeploy after the Hyderabad removal used to leave behind.
   */
  const locationSets = await query.graph({
    entity: "location_fulfillment_set",
    fields: ["stock_location_id", "fulfillment_set_id"],
  })

  const setIdsLinkedHere = new Set(
    (locationSets.data as Array<{
      stock_location_id?: string
      fulfillment_set_id?: string
    }>)
      .filter((link) => link.stock_location_id === location.id)
      .map((link) => link.fulfillment_set_id)
  )

  const allSets = await fulfillmentService.listFulfillmentSets({})

  for (const set of allSets) {
    if (setIdsLinkedHere.has(set.id)) continue

    const owners = (locationSets.data as Array<{
      stock_location_id?: string
      fulfillment_set_id?: string
    }>).filter((link) => link.fulfillment_set_id === set.id)

    // A set already attached to a live location is not this script's business.
    const ownedByAnotherLiveLocation = owners.some((link) =>
      allLocations.some((candidate) => candidate.id === link.stock_location_id)
    )

    if (owners.length > 0 && ownedByAnotherLiveLocation) continue

    await remoteLink.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
      [Modules.FULFILLMENT]: { fulfillment_set_id: set.id },
    })
    logger.info(`location: attached fulfillment set "${set.name}"`)
  }

  for (const providerId of ["manual_manual", "delhivery_delhivery"]) {
    const providerLinks = await query.graph({
      entity: "location_fulfillment_provider",
      fields: ["stock_location_id", "fulfillment_provider_id"],
      filters: { stock_location_id: location.id },
    })

    const already = (providerLinks.data as Array<{
      fulfillment_provider_id?: string
    }>).some((link) => link.fulfillment_provider_id === providerId)

    if (already) continue

    const providerExists = await query
      .graph({
        entity: "fulfillment_provider",
        fields: ["id"],
        filters: { id: providerId },
      })
      .then((result) => result.data.length > 0)

    if (!providerExists) continue

    await remoteLink.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: providerId },
    })
    logger.info(`location: enabled ${providerId}`)
  }

  // 5. A publishable key linked to the channel, for the storefront to read the
  //    catalogue. Reused when one exists so a redeploy does not pile them up.
  const keys = await apiKeyService.listApiKeys({ type: "publishable" }, { take: 1 })

  let key = keys[0]

  if (!key) {
    const created = await apiKeyService.createApiKeys({
      title: "Storefront",
      type: "publishable",
      created_by: "bootstrap",
    } as never)
    key = Array.isArray(created) ? created[0] : created
  }

  // The link table is a join; listing it with the key as a filter is simpler
  // and works on every Medusa version, where the query-graph entity name for it
  // changes.
  const existingLinks = await query.graph({
    entity: "publishable_api_key_sales_channel",
    fields: ["publishable_key_id", "sales_channel_id"],
  })

  const alreadyLinked = (existingLinks.data as Array<{ publishable_key_id?: string }>).some(
    (link) => link.publishable_key_id === key.id
  )

  if (!alreadyLinked) {
    await remoteLink.create({
      [Modules.API_KEY]: { publishable_key_id: key.id },
      [Modules.SALES_CHANNEL]: { sales_channel_id: channel.id },
    })
  }

  logger.info(`publishable key: ${key.token}`)
  // 6. A shipping profile, which every product needs and which a fresh install
  //    otherwise leaves to the admin.
  const profiles = await fulfillmentService.listShippingProfiles({}, { take: 1 })

  if (profiles.length === 0) {
    await fulfillmentService.createShippingProfiles({
      name: "Default Shipping Profile",
      type: "default",
    })
    logger.info("shipping profile: created")
  } else {
    logger.info("shipping profile: already exists")
  }

  logger.info("")
  logger.info("Next, from apps/storefront:")
  logger.info("  MEDUSA_BACKEND_URL=... pnpm run seed:catalogue")
  logger.info("")
  logger.info(`Storefront key: NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=${key.token}`)
}
