import { MedusaContainer } from "@medusajs/framework";
import { DEFAULT_REGION_STORE_POLICIES } from "../lib/region-store-policies";
import {
  ContainerRegistrationKeys,
  ModuleRegistrationName,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow,
  createCollectionsWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductOptionsWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  createStoresWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows";

/** India only: one region, one currency, one country. */
const COUNTRY_CODE = "in";
const CURRENCY_CODE = "inr";

/**
 * Per-product shipping weight (grams) and dimensions (cm).
 *
 * These must differ per product, not be one shared value: a calculated rate is
 * derived from chargeable weight, so identical weights make every product quote
 * the same shipping price, which reads as "shipping is not calculated at all".
 * Every value here is a plausible packed parcel for that garment.
 */
const PRODUCT_SHIPPING: Record<
  string,
  { weight: number; length: number; width: number; height: number }
> = {
  // Light: a folded tee in a mailer.
  tshirt: { weight: 300, length: 25, width: 20, height: 4 },
  // Heavier and bulkier: a folded sweatshirt.
  sweatshirt: { weight: 550, length: 30, width: 24, height: 6 },
  // Heavier still, and the bulkiest of the apparel.
  sweatpants: { weight: 650, length: 32, width: 26, height: 7 },
  // Small and light: a cap or a mug.
  merch: { weight: 200, length: 20, width: 15, height: 10 },
}

const DEFAULT_SHIPPING = { weight: 300, length: 20, width: 15, height: 5 }

/**
 * Delhivery is seeded as the shipping provider. The module stores a provider as
 * `<identifier>_<id>`, the same shape as the built-in `manual_manual`.
 */
const DELHIVERY_PROVIDER_ID = "delhivery_delhivery"

/**
 * The two Delhivery billing modes. `data.md` is what the provider reads back
 * to decide which service to quote, so it must match the provider's MODES map.
 */
const DELHIVERY_SURFACE = {
  name: "Delhivery Surface",
  mode: "S",
  code: "delhivery-surface",
  typeLabel: "Standard",
  description: "Economy delivery in 4-7 business days.",
}

const DELHIVERY_EXPRESS = {
  name: "Delhivery Express",
  mode: "E",
  code: "delhivery-express",
  typeLabel: "Express",
  description: "Priority delivery in 1-3 business days.",
}

const PRODUCT_IMAGES = {
  tshirt: [
    "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-black-front.png",
    "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-black-back.png",
    "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-white-front.png",
    "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-white-back.png",
  ],
  sweatshirt: [
    "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatshirt-vintage-front.png",
    "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatshirt-vintage-back.png",
  ],
  sweatpants: [
    "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatpants-gray-front.png",
    "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatpants-gray-back.png",
  ],
  shorts: [
    "https://medusa-public-images.s3.eu-west-1.amazonaws.com/shorts-vintage-front.png",
    "https://medusa-public-images.s3.eu-west-1.amazonaws.com/shorts-vintage-back.png",
  ],
};

/**
 * Shipping defaults for one product. Medusa needs all four values on every
 * variant, so they are resolved from the per-product table above and fall back
 * to a generic parcel rather than leaving a field unset.
 */
const shippingFor = (handle: string) => ({
  ...(PRODUCT_SHIPPING[handle] ?? DEFAULT_SHIPPING),
});

export default async function initial_data_seed({
  container,
}: {
  container: MedusaContainer;
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const link = container.resolve(ContainerRegistrationKeys.LINK);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const fulfillmentModuleService = container.resolve(
    ModuleRegistrationName.FULFILLMENT
  );

  logger.info("Seeding store data...");
  const {
    result: [defaultSalesChannel],
  } = await createSalesChannelsWorkflow(container).run({
    input: {
      salesChannelsData: [
        {
          name: "Default Sales Channel",
          description: "Created by Medusa",
        },
      ],
    },
  });

  const {
    result: [publishableApiKey],
  } = await createApiKeysWorkflow(container).run({
    input: {
      api_keys: [
        {
          title: "Default Publishable API Key",
          type: "publishable",
          created_by: "",
        },
      ],
    },
  });

  await linkSalesChannelsToApiKeyWorkflow(container).run({
    input: {
      id: publishableApiKey.id,
      add: [defaultSalesChannel.id],
    },
  });

  const {
    result: [store],
  } = await createStoresWorkflow(container).run({
    input: {
      stores: [
        {
          name: "Default Store",
          supported_currencies: [
            {
              currency_code: CURRENCY_CODE,
              is_default: true,
            },
          ],
          default_sales_channel_id: defaultSalesChannel.id,
        },
      ],
    },
  });

  logger.info("Seeding region data...");
  const { result: regionResult } = await createRegionsWorkflow(container).run({
    input: {
      regions: [
        {
          name: "India",
          currency_code: CURRENCY_CODE,
          countries: [COUNTRY_CODE],
          // Cashfree is only registered when its keys are set, and naming a
          // provider that is not registered fails the migration. The manual
          // provider is always there.
          payment_providers: process.env.CASHFREE_CLIENT_ID
            ? ["pp_system_default", "pp_cashfree_cashfree"]
            : ["pp_system_default"],
          metadata: DEFAULT_REGION_STORE_POLICIES,
        },
      ],
    },
  });
  const region = regionResult[0];
  logger.info("Finished seeding regions.");

  logger.info("Seeding tax regions...");
  // India uses the system provider. The default rate stays at 0%: GST is
  // destination-state dependent and this catalog does not break it out.
  await createTaxRegionsWorkflow(container).run({
    input: [{ country_code: COUNTRY_CODE, provider_id: "tp_system" }],
  });
  logger.info("Finished seeding tax regions.");

  logger.info("Seeding stock location data...");
  const { result: stockLocationResult } = await createStockLocationsWorkflow(
    container
  ).run({
    input: {
      locations: [
        {
          // The studio ships from Kurnool and nowhere else. Delhivery quotes
          // rates from this PIN, so the origin has to be the real one.
          name: "Kurnool Warehouse",
          address: {
            address_1: "Ucon Plaza, 3rd Floor, Shop 1-9",
            address_2: "Shriram Raghavendra Chits, opposite Lalitha Jewellery",
            city: "Kurnool",
            province: "Andhra Pradesh",
            postal_code: "518002",
            country_code: "IN",
            phone: process.env.STORE_PHONE || "+91 00000 00000",
          },
        },
      ],
    },
  });
  const stockLocation = stockLocationResult[0];

  await link.create({
    [Modules.STOCK_LOCATION]: {
      stock_location_id: stockLocation.id,
    },
    [Modules.FULFILLMENT]: {
      fulfillment_provider_id: "manual_manual",
    },
  });

  // Delhivery is registered at boot only when its token is set, so the row
  // exists before the seed runs; linking it to the warehouse is what allows a
  // Delhivery shipping option to be used from this location. A deployment
  // without the token must not reference a provider that is not registered.
  if (process.env.DELHIVERY_TOKEN) {
    await link.create({
      [Modules.STOCK_LOCATION]: {
        stock_location_id: stockLocation.id,
      },
      [Modules.FULFILLMENT]: {
        fulfillment_provider_id: DELHIVERY_PROVIDER_ID,
      },
    });
  }

  logger.info("Seeding fulfillment data...");
  // This is created by a migration script in core.
  const { data: shippingProfileResult } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  });
  const shippingProfile = shippingProfileResult[0];

  const fulfillmentSet = await fulfillmentModuleService.createFulfillmentSets({
    name: "Kurnool delivery",
    type: "shipping",
    service_zones: [
      {
        name: "India",
        geo_zones: [
          {
            country_code: COUNTRY_CODE,
            type: "country",
          },
        ],
      },
    ],
  });

  await link.create({
    [Modules.STOCK_LOCATION]: {
      stock_location_id: stockLocation.id,
    },
    [Modules.FULFILLMENT]: {
      fulfillment_set_id: fulfillmentSet.id,
    },
  });

  // Delhivery's shipping options exist only when the provider is registered.
  if (process.env.DELHIVERY_TOKEN) {
    await createShippingOptionsWorkflow(container).run({
      input: [
        {
          name: DELHIVERY_SURFACE.name,
          price_type: "calculated",
          provider_id: DELHIVERY_PROVIDER_ID,
          service_zone_id: fulfillmentSet.service_zones[0].id,
          shipping_profile_id: shippingProfile.id,
          data: { md: DELHIVERY_SURFACE.mode },
          type: {
            label: DELHIVERY_SURFACE.typeLabel,
            description: DELHIVERY_SURFACE.description,
            code: DELHIVERY_SURFACE.code,
          },
          rules: [
            {
              attribute: "enabled_in_store",
              value: "true",
              operator: "eq",
            },
            {
              attribute: "is_return",
              value: "false",
              operator: "eq",
            },
          ],
        },
        {
          name: DELHIVERY_EXPRESS.name,
          price_type: "calculated",
          provider_id: DELHIVERY_PROVIDER_ID,
          service_zone_id: fulfillmentSet.service_zones[0].id,
          shipping_profile_id: shippingProfile.id,
          data: { md: DELHIVERY_EXPRESS.mode },
          type: {
            label: DELHIVERY_EXPRESS.typeLabel,
            description: DELHIVERY_EXPRESS.description,
            code: DELHIVERY_EXPRESS.code,
          },
          rules: [
            {
              attribute: "enabled_in_store",
              value: "true",
              operator: "eq",
            },
            {
              attribute: "is_return",
              value: "false",
              operator: "eq",
            },
          ],
        },
      ],
    });
  }
  logger.info("Finished seeding fulfillment data.");

  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: {
      id: stockLocation.id,
      add: [defaultSalesChannel.id],
    },
  });
  logger.info("Finished seeding stock location data.");

  // The catalogue is seeded by the storefront, which uploads each photograph
  // through the File Module. Nothing product-shaped belongs in a migration.


  logger.info("Seeding inventory levels.");

  const { data: inventoryItems } = await query.graph({
    entity: "inventory_item",
    fields: ["id"],
  });

  await createInventoryLevelsWorkflow(container).run({
    input: {
      inventory_levels: inventoryItems.map((item) => ({
        location_id: stockLocation.id,
        stocked_quantity: 1000000,
        inventory_item_id: item.id,
      })),
    },
  });

  logger.info("Finished seeding inventory levels data.");
}
