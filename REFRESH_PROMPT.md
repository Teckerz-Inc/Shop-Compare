# Shop Compare daily price refresh (instructions for the scheduled task)

You are refreshing supermarket prices for Tyler's Shop Compare app. The app reads `prices.json` from the root of the GitHub repository `Teckerz-Inc/Shop-Compare`. Area: Brisbane, Logan to CBD.

## Each run

1. Clone the repository. Read `prices.json` and `requests.json`.

2. **Requests first.** For each entry in `requests.json` whose `id` does not appear as `requestId` on any item in `prices.json`:
   - Add a new item: `id` (lowercase-hyphenated from the name, unique), `name` (a clear product name with typical size, e.g. "Tomato Sauce 500ml"; keep a brand if the request names one), `category` (one of the existing categories, or "Other"), `requestId` (the request's id), one option per store (`woolworths`, `coles`, `aldi`) each with a unique option `id` such as `coles-<item id>`, and an empty `history`.
   - Price it in this run (step 3), even if that makes the batch bigger.

3. **Batch.** Take the requested items plus the items whose options have the oldest `checked` dates (never-checked first), up to `refresh.batchSize` items in total. For every option of each of those items:
   - Look up the current price of that product at that store. Good sources: Grocerize (grocerize.com.au) for Coles and Woolworths, aldi.com.au product and category pages for Aldi, or the supermarket's own product page when a search result links to it.
   - If the option is a store brand ("Coles ...", "Woolworths ...", "(Aldi brand)"), find that store's own-brand product of the same type and closest size and set `product` to its exact name.
   - Record `price` (current shelf price, number), `was` (regular price if on special, else null), `unit` (unit price text like `$3.65 / L`, `$1.20 / 100g` or `$11.00 / kg`; use the store's own unit), `special` (true if on special or multi-buy), `note` (e.g. `2 for $16.00`, or empty), `checked` (today, YYYY-MM-DD).
   - If you can't confirm a price from a source showing this week's price, don't change the price. Set `checked` to today anyway (so the item rotates to the back of the queue) and set `note` to `Not confirmed this refresh`. If the item had no price, keep `price` null. Never guess a price.
   - If a store doesn't sell anything comparable, set `price` null and `note` to `Not sold at <Store>`.

4. **History.** When a price changes or is found for the first time, append `{ "d": "YYYY-MM-DD", "p": price }` to `history[optionId]`. Keep at most 52 entries per option.

5. Set top-level `updated` and `refresh.lastRun` to today. Check the JSON parses and the structure is unchanged.

6. Commit `prices.json` with the message `Price refresh YYYY-MM-DD` and push to main. Don't edit `requests.json` (a GitHub Action manages it) or any other file.

7. Finish with a short summary: items checked, prices confirmed, prices changed, new specials, requests added, and anything that couldn't be confirmed.
