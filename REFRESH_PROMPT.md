# Shop Compare price refresh (instructions for the scheduled task)

You are refreshing supermarket prices for Tyler's Shop Compare app. The app reads `prices.json` from the root of his GitHub repository (name to be filled in when the task is created).

## Steps

1. Clone the repository and read `prices.json`.
2. For every item in `items`, and every option in its `options`:
   - Search the web for the current price of that exact product (`product` field) at that store (`store` field: `coles`, `woolworths` or `aldi`). Area: Brisbane, Logan to CBD.
   - Good sources: Grocerize (grocerize.com.au) for Coles and Woolworths, aldi.com.au for Aldi, the supermarket's own product page when a search result links to it.
   - Record: `price` (current shelf price, number), `was` (regular price if on special, else null), `unit` (unit price text like `$3.65 / L`), `special` (true if on special or multi-buy), `note` (e.g. `2 for $16.00`), `checked` (today, YYYY-MM-DD).
   - If you cannot confirm a price from a source dated this week, leave the existing price, keep `checked` unchanged and set `note` to `Not confirmed this refresh`. Never guess a price.
   - If an Aldi option's product does not exist at Aldi, pick Aldi's closest equivalent (same size and type), update `product`, and say so in `note`.
3. When a price changes or is newly found, append `{ "d": "YYYY-MM-DD", "p": price }` to `history[optionId]`. Keep at most 52 entries per option.
4. Set top-level `updated` to today. Keep the JSON valid (check it parses) and keep the same structure.
5. If Tyler has asked for new items to be tracked, add them as new entries with an `id` (lowercase-hyphenated), `name`, `category`, one option per store with a unique option `id`, and an empty `history`.
6. Commit with the message `Price refresh YYYY-MM-DD` and push to the main branch.
7. Finish with a short summary: how many prices were confirmed, which changed, which items are on special, and any that could not be confirmed.
