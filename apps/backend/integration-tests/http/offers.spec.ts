import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules, ModuleRegistrationName } from "@medusajs/framework/utils"

jest.setTimeout(120 * 1000)

/**
 * The offers route is the storefront's only source for the free-shipping
 * sentence. It must report the threshold Medusa actually applies, in paise, so
 * the banner and the charge cannot drift apart.
 *
 * Store routes require a publishable key, which the test creates the way a
 * fresh install does.
 */
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let headers: Record<string, string>

    beforeAll(async () => {
      const container = getContainer()
      const salesChannelService = container.resolve(Modules.SALES_CHANNEL)
      const keyService = container.resolve(Modules.API_KEY)
      const remoteLink = container.resolve("remoteLink")

      const channels = await salesChannelService.listSalesChannels({}, { take: 1 })

      // The module needs a `created_by` user, which an integration run has no
      // one to be; the token is the only field the route reads.
      const key = await keyService.createApiKeys({
        title: "Offers test",
        type: "publishable",
        created_by: "integration-test",
      } as never)

      // The key is only valid once it is linked to a sales channel; that link
      // is a module link, not a method on the key service.
      await remoteLink.create({
        [Modules.API_KEY]: { publishable_key_id: key.id },
        [Modules.SALES_CHANNEL]: { sales_channel_id: channels[0].id },
      })

      headers = { "x-publishable-api-key": key.token }
    })

    describe("GET /store/offers", () => {
      it("reports an active shipping promotion and its spend threshold", async () => {
        const container = getContainer()
        const promotionService = container.resolve(Modules.PROMOTION)

        await promotionService.createPromotions({
          code: "SHIPFREE",
          type: "standard",
          status: "active",
          is_automatic: true,
          application_method: {
            type: "percentage",
            target_type: "shipping_methods",
            allocation: "across",
            value: 100,
          },
          rules: [{ attribute: "item_subtotal", operator: "gte", values: ["12000"] }],
        } as never)

        const response = await api.get("/store/offers", { headers })

        expect(response.status).toEqual(200)
        expect(response.data.offers).toHaveLength(1)
        expect(response.data.offers[0]).toMatchObject({
          kind: "free_shipping",
          code: "SHIPFREE",
          automatic: true,
          // Major units in the module, paise on the wire: 12000 * 100.
          threshold: 1_200_000,
        })
      })

      it("returns no offer when the promotion is inactive", async () => {
        const container = getContainer()
        const promotionService = container.resolve(Modules.PROMOTION)

        const created = await promotionService.createPromotions({
          code: "DRAFTSHIP",
          type: "standard",
          status: "draft",
          is_automatic: true,
          application_method: {
            type: "percentage",
            target_type: "shipping_methods",
            allocation: "across",
            value: 100,
          },
          rules: [{ attribute: "item_subtotal", operator: "gte", values: ["12000"] }],
        } as never)

        const response = await api.get("/store/offers", { headers })

        expect(response.status).toEqual(200)
        expect(response.data.offers).toEqual([])
        expect(created.id).toBeTruthy()
      })
    })
  },
})
