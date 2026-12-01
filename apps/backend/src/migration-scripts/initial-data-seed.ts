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
          payment_providers: ["pp_system_default", "pp_cashfree_cashfree"],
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
          name: "Hyderabad Warehouse",
          address: {
            address_1: "Plot No 42, 3rd Floor, Cyber Towers",
            address_2: "HITEC City, Madhapur",
            city: "Hyderabad",
            province: "Telangana",
            postal_code: "500081",
            country_code: "IN",
            phone: "+91 90000 00000",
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

  // Delhivery is registered at boot by the fulfillment module, so the row
  // exists before the seed runs; linking it to the warehouse is what allows a
  // Delhivery shipping option to be used from this location.
  await link.create({
    [Modules.STOCK_LOCATION]: {
      stock_location_id: stockLocation.id,
    },
    [Modules.FULFILLMENT]: {
      fulfillment_provider_id: DELHIVERY_PROVIDER_ID,
    },
  });

  logger.info("Seeding fulfillment data...");
  // This is created by a migration script in core.
  const { data: shippingProfileResult } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  });
  const shippingProfile = shippingProfileResult[0];

  const fulfillmentSet = await fulfillmentModuleService.createFulfillmentSets({
    name: "Hyderabad Warehouse delivery",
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
  logger.info("Finished seeding fulfillment data.");

  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: {
      id: stockLocation.id,
      add: [defaultSalesChannel.id],
    },
  });
  logger.info("Finished seeding stock location data.");

  logger.info("Seeding product data...");

  const { result: categoryResult } = await createProductCategoriesWorkflow(
    container
  ).run({
    input: {
      product_categories: [
        {
          name: "Shirts",
          is_active: true,
        },
        {
          name: "Sweatshirts",
          is_active: true,
        },
        {
          name: "Pants",
          is_active: true,
        },
        {
          name: "Merch",
          is_active: true,
        },
      ],
    },
  });

  const { result: productOptionsResult } = await createProductOptionsWorkflow(
    container
  ).run({
    input: {
      product_options: [
        {
          title: "Size",
          values: ["S", "M", "L", "XL"],
        },
        {
          title: "Color",
          values: ["Black", "White"],
        },
      ],
    },
  });
  const sizeOption = productOptionsResult.find((o) => o.title === "Size")!;
  const colorOption = productOptionsResult.find((o) => o.title === "Color")!;

  const inrPrice = (amount: number) => [
    { amount, currency_code: CURRENCY_CODE },
  ];
  const categoryId = (name: string) =>
    categoryResult.find((cat) => cat.name === name)!.id;

  await createProductsWorkflow(container).run({
    input: {
      products: [
        {
          title: "Medusa T-Shirt",
          category_ids: [categoryId("Shirts")],
          description:
            "Reimagine the feeling of a classic T-shirt. With our cotton T-shirts, everyday essentials no longer have to be ordinary.",
          handle: "t-shirt",
          ...shippingFor("t-shirt"),
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          images: PRODUCT_IMAGES.tshirt.map((url) => ({ url })),
          options: [{ id: sizeOption.id }, { id: colorOption.id }],
          variants: ["Black", "White"].flatMap((color) =>
            ["S", "M", "L", "XL"].map((size) => ({
              title: `${size} / ${color}`,
              sku: `SHIRT-${size}-${color.toUpperCase()}`,
              options: { Size: size, Color: color },
              prices: inrPrice(1299),
              ...shippingFor("t-shirt"),
            }))
          ),
          sales_channels: [{ id: defaultSalesChannel.id }],
        },
        {
          title: "Medusa Sweatshirt",
          category_ids: [categoryId("Sweatshirts")],
          description:
            "Reimagine the feeling of a classic sweatshirt. With our cotton sweatshirt, everyday essentials no longer have to be ordinary.",
          handle: "sweatshirt",
          ...shippingFor("sweatshirt"),
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          images: PRODUCT_IMAGES.sweatshirt.map((url) => ({ url })),
          options: [{ id: sizeOption.id }],
          variants: ["S", "M", "L", "XL"].map((size) => ({
            title: size,
            sku: `SWEATSHIRT-${size}`,
            options: { Size: size },
            prices: inrPrice(2499),
            ...shippingFor("sweatshirt"),
          })),
          sales_channels: [{ id: defaultSalesChannel.id }],
        },
        {
          title: "Medusa Sweatpants",
          category_ids: [categoryId("Pants")],
          description:
            "Reimagine the feeling of classic sweatpants. With our cotton sweatpants, everyday essentials no longer have to be ordinary.",
          handle: "sweatpants",
          ...shippingFor("sweatpants"),
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          images: PRODUCT_IMAGES.sweatpants.map((url) => ({ url })),
          options: [{ id: sizeOption.id }],
          variants: ["S", "M", "L", "XL"].map((size) => ({
            title: size,
            sku: `SWEATPANTS-${size}`,
            options: { Size: size },
            prices: inrPrice(1999),
            ...shippingFor("sweatpants"),
          })),
          sales_channels: [{ id: defaultSalesChannel.id }],
        },
        {
          title: "Medusa Shorts",
          category_ids: [categoryId("Merch")],
          description:
            "Reimagine the feeling of classic shorts. With our cotton shorts, everyday essentials no longer have to be ordinary.",
          handle: "shorts",
          ...shippingFor("merch"),
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          images: PRODUCT_IMAGES.shorts.map((url) => ({ url })),
          options: [{ id: sizeOption.id }],
          variants: ["S", "M", "L", "XL"].map((size) => ({
            title: size,
            sku: `SHORTS-${size}`,
            options: { Size: size },
            prices: inrPrice(1499),
            ...shippingFor("merch"),
          })),
          sales_channels: [{ id: defaultSalesChannel.id }],
        },
      ],
    },
  });
  logger.info("Finished seeding product data.");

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
