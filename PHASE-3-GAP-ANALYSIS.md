# Phase 3: gap analysis for this store

Verdicts are based on what was tested in Phases 1 and 2, and on what data the
database actually holds. Every "Needs extension" row states the precondition;
where the precondition is missing, the row is "Not possible cleanly".

Verdict key: **Covered** (plugin does it), **Config** (doable by configuration),
**Extend** (Phase 4 candidate), **Skip** (cannot be done cleanly / no data).

## The table

| # | Requirement | Verdict | Evidence |
|---|---|---|---|
| 1 | Sales split by channel (website vs in-store) | **Skip — blocked by data** | Only **one** sales channel exists (`Default Sales Channel`), and all 9 orders belong to it. Two channels cannot be compared when only one exists. The analytics plugin has no channel dimension at all — its routes group by region, status and date only. Building it would need a second channel to be created and used by staff orders first. |
| 2 | Sales split by payment method (COD vs prepaid) | **Extend, but no data yet** | `payment` table is empty, so there is nothing to split. The plugin has no payment-method dimension. It is buildable from `payment.provider_id` (`pp_system_default` = COD, `pp_cashfree_cashfree` = prepaid) once real orders exist. |
| 3 | COD cash still to be collected | **Extend, but no data yet** | Needs delivered-but-unpaid COD orders, which needs payment records and fulfilments. None exist. Same precondition as #2. |
| 4 | Net sales after returns, refunds and replacements | **Extend** | The plugin's Total Sales is gross order totals and, verified, **includes cancelled orders**. `refund` and `return` tables are empty today, so nothing to subtract yet, but the rule to implement is clear: gross − refunds − returns. |

**Correction to an earlier claim.** In Phase 0 I wrote that the plugin's
Total Sales "counts cancelled, refunded and unpaid orders because the only status
filter is not-draft". The filter is indeed only `$nin: ['draft']`, and the
cancelled order **is** included in the 18,186 figure, so the statement is right
about the code and the total. But an intermediate check of a narrower window gave
15,588 which looked like cancelled orders were being excluded; that window simply
did not contain every order. Recorded so nobody repeats the mistake.

| # | Requirement | Verdict | Evidence |
|---|---|---|---|
| 5 | Gross profit using cost price vs sale price | **Skip — no cost data** | There is **no cost-price column anywhere** in this database: a search of every column for `%cost%` returned zero rows. Medusa v2 does not model cost price; the storefront/backend only store selling prices. Profit cannot be computed from nothing, and inventing a cost model is explicitly out of scope. |
| 6 | Outstanding dues on in-store instalment orders | **Skip — not modelled** | There is no partial-payment concept for orders. Medusa's `payment` records are captures against a payment collection, not instalments with a schedule, and nothing tracks a promised balance. Nothing exists to report on. |
| 7 | Vendor purchases vs sales | **Skip — no vendor data** | No `vendor`, `purchase` or `supplier` table exists in the schema. There is no purchase side at all. |
| 8 | Top Regions by Sales | **Covered, but low value here** | Works, and correctly shows `India`. With one region it is a single bar that never changes, so it is noise on this store's dashboard. The owner should decide whether to hide it; hiding it means editing plugin UI, which is not worth doing. |
| 9 | GST invoice fields (GSTIN, HSN/SAC, tax split) | **Skip — templates cannot represent it** | Verified in the settings schema: the only tax field is a single free-text `store_tax_id`; bank fields are `bank_account_iban`/`bank_account_swift`. There is no HSN/SAC, place of supply, or CGST/SGST/IGST split. A compliant Indian tax invoice is not producible from these templates. |
| 10 | Credit notes for refunds | **Skip — absent** | The plugin has no credit-note entity, endpoint or status. A refund leaves only the original invoice. |

## What this means

Of the ten requirements, **one is covered** (regions, low value), **one is
extendable today** (net sales — the rule is known), **two are extendable once
real payment data exists** (payment-method split, uncollected COD), and **six
cannot be done cleanly** — five because the underlying data does not exist in
this backend at all, and one because the invoice templates are structurally
Western.

Nothing here is worth building until the store has real orders with payments and
refunds. Building a dashboard over an empty `payment` table would produce a
correct chart of zero.

## Recommended order, when it becomes worthwhile

1. Create a second sales channel for in-store orders (a data change, not code).
2. Record real orders with Cashfree and COD payments so `payment` rows exist.
3. Then build: payment-method split, uncollected COD, net sales.
4. Gross profit needs a cost-price field added to the product model first —
   that is a business decision about where cost lives, not a chart.
