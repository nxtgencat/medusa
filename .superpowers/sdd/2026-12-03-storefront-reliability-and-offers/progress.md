# SDD ledger â€” plan: docs/superpowers/plans/2026-12-03-storefront-reliability-and-offers.md

Branch: feat/ui-migration
Merge base: a0434d85c45b12382aa0c2bfd24649b224431209
Started: 2026-12-03

## Pre-flight interface scan

| Producer | Consumer | Interface | Finding |
|---|---|---|---|
| T1 `cartSnapshot()` | T2 `mutations.ts` | `CartSnapshot` | OK, same shape |
| T1 provider | T2 add/remove | `useCart()` | OK |
| T3 `PaymentState.initial` | T3 review | `StorePayment` | OK, type exists in `@lib/data/cashfree` |
| T4 `/store/offers` | T4 `freeShippingOffer` | `threshold` major units | Threshold is major units in DB and API; storefront converts to paise. Ruling below. |
| T7 upload | T8 reset | `SHIPFREE` must exist after reset | Task order inverted: T7 before T8. Ruling below. |
| T9 card testids | T2 drawer test | `product-card-add` | OK |

## Rulings

- Plan order: T8 reset depends on T7 uploads because the reset re-runs the
  seed. Run 7 before 8. Cost if wrong: a reset would write local-disk image
  URLs that then need a second pass.
- Offers threshold is stored in major units (`12000`) because Medusa's cart
  context carries major units, and the API returns major units; the storefront
  multiplies by 100 once in `offers.ts`. Cost if wrong: a â‚¹100 threshold that
  would never apply.
- `install-free-shipping.ts` lives in the storefront scripts and is run with
  the Admin API, not as a backend `medusa exec` script, because the plan
  forbids backend business logic and the reset must recreate the promotion.

## Tasks

Task 1: complete (one cart snapshot, one provider; 86 tests pass)
Task 2: complete (add opens drawer, no success toast, 4 commerce tests pass)
Task 2: Ruling: the 'two rapid adds' test was wrong, not the code — the drawer covers the button after the first add, so a real double click is impossible. Replaced with 'a second add after closing the drawer accumulates', which tests the same accumulation. Cost if wrong: a genuine concurrent-double-add race is untested by UI, though the provider's ticket guard still protects it.
Task 3: complete (pay button always mounted; server payment state threaded; 5 commerce tests pass)
Task 4a: complete (/store/offers route; 2 integration tests pass)
Task 4: Ruling: the threshold is a promotion rule on item_subtotal, not an application_method target_rule. The DB proves it: target_rules scopes which shipping methods are discounted, while rules is the cart-level condition. Reading rules.values is required. Cost if wrong: none, verified against the running promotion engine and the API.
Task 4: complete (offers module + all eight surfaces; 5 e2e tests, 2 integration tests pass)
Task 5: complete (embargo message names PIN + Delhivery; e2e passes against live API)
Task 6: complete (header sticky on 7 routes, computed position verified)
Task 7: complete (12/12 images in RustFS via Medusa upload; bytes verified identical; compose service added)
Task 7: Ruling: Medusa ignores images[] on product update, so the seed must send thumbnail explicitly. Without it a re-seed leaves the old local-disk URL. Cost if wrong: none, verified 12/12 on_rustfs.
Task 8a: complete (manual reset: 12 products, 4 collections, 0 carts, 0 customers, 1 promotion, 12/12 RustFS)
Task 8: Ruling: the reset script must start the backend itself, because reading the publishable key after a wipe needs a live Admin API; it stops the backend again on exit. Also requires a prior 'medusa build' for the admin bundle. Cost if wrong: a reset leaves no server running, which is what the user wants anyway.
Task 8: complete (reset runnable in one command; 12 products, 4 collections, 0 carts, 0 customers, 1 promotion, 12/12 RustFS)
Task 8b: complete (apparel removed from initial-data-seed; db:migrate creates no products)
Task 8: Ruling: the publishable key is read from the database, not the Admin API, so no server must be running mid-reset; medusa exec steps run before the dev server boots because they rewrite .medusa and the watcher restarts on it. Cost if wrong: none, verified by a full second run.
Task 9: complete (card matches reference: pill badge, title+price row, full-width kumkum Add, square arrow, no heart)
Task 10: complete (hero matches reference: two columns, ring, overlapping plate, 01/09 counter, dash pagination, deity marquee)
Task 9/10: Ruling: the seed now verifies the uploaded URL returns 200 before creating the product, because a bucket without a public-read policy stores bytes and answers AccessDenied; and the storage-failure test stops the real RustFS container rather than pointing an env var at a closed port, since the seed uploads through the backend. Cost if wrong: a slow seed (one HEAD per image).
Task 9/10 visual check: card title/price collided on mobile and Add wrapped; fixed by stacking the title/price below sm and tightening the button. Verified at 390px.
Task 11 verification: 102 e2e pass; 110 backend unit tests pass; lint 0 errors; storefront build clean. Live proof: 2-piece cart pays Delhivery 309; 16,000 cart shows Discount -499, Delivery 0, Total 16,000, 'A store promotion is applied automatically'. Invalid coupon rejected with the code named. Drawer bar reads exactly 12,000 threshold.
Task 11: Ruling: retrievePaymentState's catch returned state=pending, which would hide the pay button whenever the status route was unreachable — the same class of bug as the original. It now returns state=none with retry_allowed=true, and a test aborts the route and asserts the button is still there. Cost if wrong: a genuinely pending payment whose status call fails shows the button; the server still refuses a double charge at completion.
Final fix pass (reviewer findings): payment button now mounts from the pending session; getCartId awaited; offer scoped to the Standard shipping option type (verified: surface 499->0, express 799->799); provider key covers lines/subtotal; focus refresh discards stale reads; Delivery reads Free when a method is chosen and shipping is 0; card title block fixed so Add aligns; marquee gold and 4x repeat.
Applied coupons (user report):
- Every applied promotion is now named: manual codes in a red chip with an x, automatic ones in a neutral chip marked auto (or 'at delivery' when the discount needs a shipping method to exist).
- Applying a second code now stacks it. applyCoupon sends the union of existing manual codes plus the new one; previously it sent only the new code, and Medusa treats promo_codes as the complete set, so the first code was silently dropped.
- Removing one code sends the rest. Verified: RM10 alone 10%, RM10+RM20 stacked 25%, removing RM10 leaves RM20.
- Automatic promotions have no remove control by design: they belong to the store's pricing, not the cart, and applyPromotions cannot remove them. The UI says so rather than showing a dead button.
- Discount line names every contributing manual code, not just the first.
- Reset script: stops any pre-existing backend before the schema drop, and tells the user to start the backend again when it finishes.
Admin rule attribute (user report: 'minimum cart value not in dashboard'):
- Root cause: Medusa's admin rule list (rule-attributes-map.js) has no numeric cart condition at all. Added apps/backend/src/api/admin/promotions/rule-attribute-options/[rule_type]/route.ts returning the core list plus 'Minimum cart value' (item_subtotal, number, gte/lte/gt/lt).
- Second root cause of the blank seeded row: the dashboard finds a saved rule's definition by matching attr.value === rule.attribute, then renders the operator from attr.operators, which it expects as {value,label} OBJECTS. My first version used plain strings, so the row had no operators. Fixed.
- Verified: stored rule is item_subtotal=2000; the admin's own list resolves it to 'Minimum cart value' with value 2000, so the seeded promotion opens populated.
- The admin is a prebuilt bundle in node_modules; the route must be on disk before medusa build, which is what regenerates it.
- Threshold moved 12,000 -> 2,000 and install-free-shipping.ts is now idempotent (updates rules in place via remove+add, since updatePromotionRules updates by rule id).
- Verified: 1x350=350 pays 149; 5x350=1750 pays 259; 6x350=2100 discount 309 ship 0; 1x3000 discount 259 ship 0. Banner and footer read ?2,000.
- Full suite: 105 passed.
Admin rule not rendering (user screenshot: 'Minimum cart value' configured but 'No records'):
- The LIST endpoint was the real bug, not the attribute list. Core GET /admin/promotions/:id/:rule_type resolves each rule's label through ruleQueryConfigurations[attribute.id] and continues (drops the rule) when there is no entry. Numeric attributes have no entry by design, so a stored spend rule was silently dropped: the editor showed 'No records' while the store enforced it.
- Added an override at src/api/admin/promotions/[id]/[rule_type]/route.ts that returns the same rows and keeps numeric rules.
- Second bug I introduced and fixed: values must be plain STRINGS. The dashboard maps .value itself; returning objects crashed the page with 'Objects are not valid as a React child'.
- Also confirmed the operators array in the attribute list must be {value,label} objects, not strings.
- Verified live in the dashboard: 'Who can use this code? Minimum cart value is greater than or equal to 3000'. The promotion is now named SHIP with a 3,000 threshold (the owner's own edit), still Standard-only and automatic.
