# Gaps

Everything the source UI showed that the migrated storefront does not, with the
reason and what would close it. Nothing here is faked in the UI.

## Omitted features

| Feature | What the source did | Why it is not here | What would enable it |
| --- | --- | --- | --- |
| Saved items / wishlist (`/account/mandir-list`, heart on cards and header) | Stored product ids in `localStorage` | Medusa has no wishlist for customers, and `localStorage` would be a second data store outside the cart cookie | A `wishlist` module in the backend plus a link to the customer, or a customer metadata field with an authenticated route |
| Occasion reminders (`/account/reminders`) | Stored reminders in `localStorage` | No Medusa reminder model | A backend module with a scheduled job for the email |
| Saved payment methods (`/account/payments`, saved UPI handles) | Stored handles in `localStorage` | Medusa does not store customer payment methods for later use; the gateway does, per provider | Provider-side saved instruments exposed through the payment module, then a route to list them |
| Wishlist heart in the product card and header | Toggled the local list | Same as wishlist; a heart that did nothing would be a dead control | Same as wishlist |
| Contact note form | Accepted a message and showed a toast saying no mail was sent | The backend has SMTP but no store-facing message endpoint, and the backend cannot change in this migration | A `POST /store/contact` route in the backend, then a form action and an email template |
| Invoice preview stub on order detail | Showed a dashed "invoice" panel | No invoice is generated for storefront customers; the backend invoices plugin serves admin invoices | Surface the invoices plugin's customer-facing document if the owner enables it |
| Order status "Finishing" | A production stage between placed and packed | Medusa records no production stage; showing it would claim a state nobody recorded | A fulfilment/metadata field the studio updates by hand |
| `/account/help` as a separate page | Duplicated the help copy | The same content is at `/help` | Nothing; one canonical page is simpler |
| Reset demo button in the footer (dev only) | Cleared the local fixture database | There is no local database to clear | Nothing; it existed to make the fixture build demoable |

## Adapted, not omitted

| Item | How it differs | Why |
| --- | --- | --- |
| Stock display | The source hard-codes `stock` per product in its fixture; the migrated store shows Medusa's real inventory. A piece can therefore read "Out of stock" when its inventory is exhausted. | Real stock is the point of the migration. The screenshots were captured after restocking so the comparison shows all twelve available. |
| Payment step | The template offered UPI / card / netbanking / COD as four radio choices with its own fields. The migrated step lists the **payment providers Medusa returns** (currently Cashfree and Cash Off Delivery) and starts a real payment session. | Medusa decides which providers exist; hard-coding four would have lied about what is enabled. |
| Delivery step | The template had two fixed methods with fixed prices (₹199 standard, ₹249 express, free over ₹12,000). The migrated step quotes the real Delhivery rate for the address. | Fixed prices would contradict what the customer is charged. Free-over-₹12,000 is still the rule the cart advertises; the courier rate is what actually applies. |
| Coupon codes | The template shipped `SRISHTI10`, `MANDIR200`, `FESTIVE15` as fixtures. The migrated cart applies whatever promotion exists in Medusa. | There are no promotions in the backend today, so none are advertised. Create them in the admin to use them. |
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

1. **Promotions.** No promotion exists, so the coupon field can only ever
   return an error today. Either create promotions in the admin or the field
   should be hidden until there are some.
2. **Contact endpoint.** A store-facing contact route would turn the template's
   note form into a working one.
3. **Wishlist.** A small backend module would restore the heart and the saved
   items page, which are the most visible omissions from the source UI.
