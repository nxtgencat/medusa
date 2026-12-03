# Gaps

Everything the source UI showed that the migrated storefront does not, with the
reason and what would close it. Nothing here is faked in the UI.

## Omitted features

| Feature | What the source did | Why it is not here | What would enable it |
| --- | --- | --- | --- |
| Saved items / wishlist (`/account/mandir-list`, heart on cards and header) | Stored product ids in `localStorage` | Medusa has no wishlist for customers, and `localStorage` would be a second data store outside the cart cookie | A `wishlist` module in the backend plus a link to the customer, or a customer metadata field with an authenticated route |
| Occasion reminders (`/account/reminders`) | Stored reminders in `localStorage` | No Medusa reminder model | A backend module with a scheduled job for the email |
| Saved payment methods (`/account/payments`, saved UPI handles) | Stored handles in `localStorage` | Medusa does not store customer payment methods for later use; the gateway does, per provider | Provider-side saved instruments exposed through the payment module, then a route to list them |
| Wishlist heart in the product card and header | Toggled the local list | Same as wishlist; a heart that did nothing would be a dead control | Same as wishlist || Contact note form | Accepted a message and showed a toast saying no mail was sent | The backend has SMTP but no store-facing message endpoint, and the backend cannot change in this migration | A `POST /store/contact` route in the backend, then a form action and an email template |
| Invoice preview stub on order detail | Showed a dashed "invoice" panel | No invoice is generated for storefront customers; the backend invoices plugin serves admin invoices | Surface the invoices plugin's customer-facing document if the owner enables it |
| Order status "Finishing" | A production stage between placed and packed | Medusa records no production stage; showing it would claim a state nobody recorded | A fulfilment/metadata field the studio updates by hand |
| `/account/help` as a separate page | Duplicated the help copy | The same content is at `/help` | Nothing; one canonical page is simpler |
| Reset demo button in the footer (dev only) | Cleared the local fixture database | There is no local database to clear | Nothing; it existed to make the fixture build demoable |

## Adapted, not omitted

| Item | How it differs | Why |
| --- | --- | --- |
| Stock display | The source hard-codes `stock` per product in its fixture; the migrated store shows Medusa's real inventory. A piece can therefore read "Out of stock" when its inventory is exhausted. | Real stock is the point of the migration. The screenshots were captured after restocking so the comparison shows all twelve available. |
| Payment step | The template offered UPI / card / netbanking / COD as four radio choices with its own fields. The migrated step lists the **payment providers Medusa returns** (currently Cashfree and Cash Off Delivery) and starts a real payment session. | Medusa decides which providers exist; hard-coding four would have lied about what is enabled. |
| Delivery step | The template had two fixed methods with fixed prices (₹199 standard, ₹249 express, free over ₹12,000). The migrated step quotes the real Delhivery rate for the address. | Fixed prices would contradict what the customer is charged. Free delivery over ₹12,000 is now an active automatic promotion (`SHIPFREE`) that actually zeroes the shipping charge; the courier rate applies below it. |
| Coupon codes | The template shipped `SRISHTI10`, `MANDIR200`, `FESTIVE15` as fixtures. The migrated cart applies whatever promotion exists in Medusa. | Only `SHIPFREE` exists today. Create others in the admin; the checkout field accepts any active code. |
| Checkout order note | The cart accepted a free-text order note. | Medusa has no store-facing order note field on the cart; adding one needs a backend change. |
| Account nav | Overview, Orders, Addresses, Profile only. | Those are the pages Medusa can back. |
| Order list filters | "All / Active / Delivered / Cancelled" now filter on Medusa's real `fulfillment_status` and order `status`. | The template's statuses were fixture values. |
| Product reviews / ratings | Not in the source UI, and not built. | Not requested and not modelled. |

## Brand items the owner must confirm

| Item | Current state | Needed |
| --- | --- | --- |
| Logo files | The source's PNG wordmark and mark are used, unmodified | Vector (SVG) originals if they exist |
| Favicon | The source's PNG icons (`favicon-32`, `apple-touch-icon`, `icon-192`, `icon-512`) | An SVG favicon if one is ever drawn |
| Contact phone | `+91 00000 00000` (the source's own placeholder) | The real number |
| WhatsApp | `wa.me/910000000000` (placeholder) | The real WhatsApp business number |
| Email | `care@srishtiartlier.com` (the source's value) | Confirm the mailbox exists and is monitored |
| Legal entity, GSTIN, registered address | Entity name only; GSTIN and address are blank | Legal name, GSTIN, registered address for the footer, terms and invoices |
| Policy text | Drafted from the source's copy and the store's real behaviour; marked for review | The owner's legal review, especially shipping charges, COD limit and the returns window |
| Instagram | `@srishtiartlier` | Confirm the handle |
| Images | The source's twelve product photographs and brand marks | The originals at higher resolution if available; some are 800 px |

## Backend decisions this migration surfaced

1. **Promotions.** `SHIPFREE` now exists and is automatic: 100% off the
   shipping method on orders with an `item_subtotal` of ₹12,000 or more. Medusa's
   admin form offers only five cart-level rule attributes, none numeric, so the
   spend threshold cannot be edited there; it is written by
   `apps/storefront/scripts/install-free-shipping.ts`. An owner can still change
   the promotion's value, status and dates in the admin. Any other promotion is
   created the normal way and is accepted by the checkout field.
2. **Contact endpoint.** A store-facing contact route would turn the template's
   note form into a working one.
3. **Wishlist.** A small backend module would restore the heart and the saved
   items page, which are the most visible omissions from the source UI.

## How this round settled the open questions

- **The cart has one source.** `cartSnapshot()` is read once on the server; a
  client provider holds it; every mutation returns the next snapshot. The header
  badge and the drawer cannot disagree because they render the same object.
  Adding a piece opens the drawer, which is the confirmation; a toast appears
  only when something failed.
- **The offer is real.** The storefront reads `/store/offers`, which lists the
  shipping promotions Medusa would apply, and builds the sentence from the
  threshold. The announcement, the cart progress, the checkout footer, the
  shipping page, the craft page and the footer all read that one module. With no
  active promotion there is no banner and no progress bar, rather than a
  promise nothing enforces.
- **Delhivery's refusal is explained.** PIN 500081 and 500089 come back from
  Delhivery with `remarks: "Embargo"` — verified against the live API, not a
  local quirk. Neighbouring Hyderabad PINs are serviceable. The checkout names
  the courier and the PIN instead of saying "not available".
- **Images live in the catalogue.** Every product photograph is uploaded through
  Medusa's File Module into RustFS (`docker-compose.yml`, bucket `srishti-media`,
  public read). `apps/storefront/public/media` remains the seed's source
  material, not what is served.
- **The database is brand data only.** `pnpm run reset:catalogue -- --yes`
  wipes, migrates, creates the key, installs the promotion and seeds: 12
  products, 4 collections, no starter apparel, no carts, no customers.
- **The payment step always has a way to pay.** The pay button is mounted for
  every provider; a pending payment is the only state that withdraws it.
