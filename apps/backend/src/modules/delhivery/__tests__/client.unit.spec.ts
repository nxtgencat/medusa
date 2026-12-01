import {
  DelhiveryClient,
  DelhiveryUnavailableError,
} from "../client"

/**
 * Every case here reproduces a real response captured from the live Delhivery
 * API; several of them are traps that a status-code check alone would miss.
 */
const client = () =>
  new DelhiveryClient({
    token: "test-token",
    baseUrl: "https://delhivery.test",
  })

const mockFetch = (body: string, status = 200) => {
  const fetchMock = jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    text: async () => body,
  })
  global.fetch = fetchMock as unknown as typeof fetch
  return fetchMock
}

describe("DelhiveryClient.checkServiceability", () => {
  it("treats a PIN with a delivery centre as serviceable", async () => {
    mockFetch(
      JSON.stringify({
        delivery_codes: [
          {
            postal_code: {
              remarks: "",
              pin: 110053,
              cod: "Y",
              pre_paid: "Y",
              state_code: "DL",
              district: "East Delhi",
            },
          },
        ],
      })
    )

    await expect(client().checkServiceability("110053")).resolves.toEqual({
      serviceable: true,
      embargo: false,
      cod: true,
      stateCode: "DL",
      district: "East Delhi",
    })
  })

  it("treats an empty list as not serviceable", async () => {
    mockFetch(JSON.stringify({ delivery_codes: [] }))

    await expect(client().checkServiceability("999999")).resolves.toEqual({
      serviceable: false,
      embargo: false,
      cod: false,
    })
  })

  it("treats an Embargo remark as not serviceable right now", async () => {
    mockFetch(
      JSON.stringify({
        delivery_codes: [
          { postal_code: { remarks: "Embargo", cod: "N", pre_paid: "Y" } },
        ],
      })
    )

    const result = await client().checkServiceability("110053")

    expect(result.serviceable).toBe(false)
    expect(result.embargo).toBe(true)
  })
})

describe("DelhiveryClient.calculateRate", () => {
  it("returns the total amount including GST", async () => {
    mockFetch(
      JSON.stringify([
        {
          status: "Delivered",
          zone: "D2",
          total_amount: 68.94,
          charged_weight: 300,
          divisor: 5000,
        },
      ])
    )

    await expect(
      client().calculateRate({
        mode: "S",
        originPin: "518001",
        destinationPin: "110053",
        chargeableGrams: 300,
        paymentMode: "Pre-paid",
      })
    ).resolves.toEqual({
      totalAmount: 68.94,
      chargedWeightGrams: 300,
      zone: "D2",
    })
  })

  it("sends the shipment weight and dimensions Delhivery expects", async () => {
    const fetchMock = mockFetch(
      JSON.stringify([{ total_amount: 68.94, charged_weight: 300 }])
    )

    await client().calculateRate({
      mode: "E",
      originPin: "518001",
      destinationPin: "110053",
      chargeableGrams: 300,
      paymentMode: "Pre-paid",
      length: 20,
      width: 15,
      height: 5,
    })

    const url = String(fetchMock.mock.calls[0][0])

    expect(url).toContain("md=E")
    expect(url).toContain("cgm=300")
    expect(url).toContain("pt=Pre-paid")
    expect(url).toContain("l=20")
    expect(url).toContain("b=15")
    expect(url).toContain("h=5")
    expect(url).toContain("ss=Delivered")
  })

  it("retries Delhivery's throttling, which arrives as HTTP 200 with XML", async () => {
    const throttled =
      '<?xml version="1.0" encoding="utf-8"?><root><detail>Request was throttled. Expected available in 5 seconds.</detail></root>'
    const successful = JSON.stringify([
      { total_amount: 45.68, charged_weight: 300 },
    ])

    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => throttled,
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => successful,
      })

    global.fetch = fetchMock as unknown as typeof fetch

    await expect(
      client().calculateRate({
        mode: "S",
        originPin: "518001",
        destinationPin: "560001",
        chargeableGrams: 300,
        paymentMode: "Pre-paid",
      })
    ).resolves.toMatchObject({ totalAmount: 45.68 })

    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("gives up after bounded retries and reports unavailability", async () => {
    const throttled =
      '<?xml version="1.0" encoding="utf-8"?><root><detail>Request was throttled.</detail></root>'

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => throttled,
    })

    global.fetch = fetchMock as unknown as typeof fetch

    await expect(
      client().calculateRate({
        mode: "S",
        originPin: "518001",
        destinationPin: "560001",
        chargeableGrams: 300,
        paymentMode: "Pre-paid",
      })
    ).rejects.toBeInstanceOf(DelhiveryUnavailableError)

    // initial attempt plus two retries
    expect(fetchMock).toHaveBeenCalledTimes(3)
  }, 15000)

  it("reports a 401 as unavailable, not as an unserviceable PIN", async () => {
    mockFetch("Login or API Key Required", 401)

    await expect(
      client().calculateRate({
        mode: "S",
        originPin: "518001",
        destinationPin: "110053",
        chargeableGrams: 300,
        paymentMode: "Pre-paid",
      })
    ).rejects.toBeInstanceOf(DelhiveryUnavailableError)
  })

  it("does not retry a rejected PIN request", async () => {
    const fetchMock = mockFetch(
      JSON.stringify({ error: "Unable to process request" }),
      400
    )

    await expect(
      client().calculateRate({
        mode: "S",
        originPin: "518001",
        destinationPin: "999999",
        chargeableGrams: 300,
        paymentMode: "Pre-paid",
      })
    ).rejects.toThrow(/400/)

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("rejects an error object delivered with a success status", async () => {
    mockFetch(JSON.stringify({ error: "md is mandatory field" }))

    await expect(
      client().calculateRate({
        mode: "X",
        originPin: "518001",
        destinationPin: "110053",
        chargeableGrams: 300,
        paymentMode: "Pre-paid",
      })
    ).rejects.toThrow(/md is mandatory/)
  })

  it("rejects a slab with no usable amount instead of quoting zero", async () => {
    mockFetch(JSON.stringify([{ status: "Delivered", charged_weight: 300 }]))

    await expect(
      client().calculateRate({
        mode: "S",
        originPin: "518001",
        destinationPin: "110053",
        chargeableGrams: 300,
        paymentMode: "Pre-paid",
      })
    ).rejects.toBeInstanceOf(DelhiveryUnavailableError)
  })

  it("reports an unreadable 200 body instead of treating it as success", async () => {
    mockFetch("<html><body>gateway error</body></html>")

    await expect(
      client().calculateRate({
        mode: "S",
        originPin: "518001",
        destinationPin: "110053",
        chargeableGrams: 300,
        paymentMode: "Pre-paid",
      })
    ).rejects.toBeInstanceOf(DelhiveryUnavailableError)
  })

  it("reports a 5xx as unavailable so the caller can fall back", async () => {
    mockFetch("bad gateway", 502)

    await expect(
      client().calculateRate({
        mode: "S",
        originPin: "518001",
        destinationPin: "110053",
        chargeableGrams: 300,
        paymentMode: "Pre-paid",
      })
    ).rejects.toBeInstanceOf(DelhiveryUnavailableError)
  })

  it("reports a network failure as unavailable", async () => {
    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error("ECONNREFUSED")) as unknown as typeof fetch

    await expect(
      client().calculateRate({
        mode: "S",
        originPin: "518001",
        destinationPin: "110053",
        chargeableGrams: 300,
        paymentMode: "Pre-paid",
      })
    ).rejects.toBeInstanceOf(DelhiveryUnavailableError)
  }, 15000)
})

describe("DelhiveryClient.expectedTat", () => {
  it("returns the day count and the promised date", async () => {
    mockFetch(
      JSON.stringify({
        success: true,
        msg: "",
        data: { tat: 6, expected_delivery_date: "2026-12-07" },
      })
    )

    await expect(
      client().expectedTat({
        originPin: "518001",
        destinationPin: "110053",
        mode: "S",
        pickupDate: "2026-12-01 10:00",
      })
    ).resolves.toEqual({ days: 6, expectedDeliveryDate: "2026-12-07" })
  })

  it("returns days alone when no pickup date was sent", async () => {
    mockFetch(JSON.stringify({ success: true, data: { tat: 3 } }))

    await expect(
      client().expectedTat({
        originPin: "518001",
        destinationPin: "560001",
        mode: "E",
      })
    ).resolves.toEqual({ days: 3, expectedDeliveryDate: undefined })
  })

  it("sends the mode and the B2C product type", async () => {
    const fetchMock = mockFetch(
      JSON.stringify({ success: true, data: { tat: 4 } })
    )

    await client().expectedTat({
      originPin: "518001",
      destinationPin: "560001",
      mode: "S",
    })

    const url = String(fetchMock.mock.calls[0][0])

    expect(url).toContain("mot=S")
    expect(url).toContain("pdt=B2C")
    expect(url).toContain("origin_pin=518001")
    expect(url).toContain("destination_pin=560001")
  })

  it("returns null for a lane with no TAT instead of throwing", async () => {
    // Verified live: an unserviceable PIN answers success:false, not an error.
    mockFetch(
      JSON.stringify({
        success: false,
        msg: " Destination pin not serviceable.",
        data: "",
      })
    )

    await expect(
      client().expectedTat({
        originPin: "518001",
        destinationPin: "999999",
        mode: "S",
      })
    ).resolves.toBeNull()
  })

  it("returns null when the day count is missing or zero", async () => {
    mockFetch(JSON.stringify({ success: true, data: { tat: 0 } }))

    await expect(
      client().expectedTat({
        originPin: "518001",
        destinationPin: "110053",
        mode: "S",
      })
    ).resolves.toBeNull()
  })
})
