# Shop Compare

A phone web app that compares Aldi, Coles and Woolworths prices, builds one shopping list you and your partner both edit, and splits it by store with totals.

## What's in the folder

| File | What it does |
|---|---|
| index.html | The app itself |
| prices.json | Tracked items and their prices at each store, plus price history |
| manifest.json, icon.svg | Let you add the app to your phone home screen (and share recipes to it on Android) |
| firestore.rules | Security rules for the shared Firebase database |
| recipe-worker.js | The small Cloudflare service that imports recipes from websites (Step 5) |
| REFRESH_PROMPT.md | The instructions the scheduled price refresh follows |
| requests.json | Items you've asked to have priced (filled in automatically, don't edit) |
| .github/workflows/sync-requests.yml | Daily GitHub job that copies your requests from Firebase into requests.json (Step 6) |

## How it works

- **Shopping at (top bar)**: tap Woolworths, Coles or Aldi to turn a store off. Its prices are hidden and any list items set to that store move to the next best store you are shopping at. Tap again to turn it back on. This is shared, so it changes on both phones.
- **Compare tab**: each item shows the **Recommended** option (best price, or your pick), then Woolworths, Coles and Aldi. When two stores are the same price, Woolworths is recommended first, then Coles. Different pack sizes (e.g. 650g vs 1.4kg chicken) are compared by unit price.
- **Adding an item**: the first time you add something, the app asks if you want it as a **regular item** and if you always want to buy it from that store (your **preference**, e.g. a2 milk from Woolies). You can change both any time by tapping the item.
- **Regulars**: the "Add regulars" button on the List tab shows your regular items with tick boxes, so you add what you need in one go. The Compare tab also has a Regulars filter.
- **List tab**: grouped by store with subtotals, a grand total, tick-off as you shop, and hints when something is cheaper elsewhere or already in your kitchen. **Done shopping** puts ticked items into the Kitchen as "Have".
- **Recipes tab**: save recipes (name, serves, ingredients, method). Change the serves and the amounts scale. **Add ingredients to shopping list** adds what you need and skips anything your Kitchen says you have. Each ingredient can be linked to a shop item once (e.g. "2 cups milk" to "Full Cream Milk 2L") and the app remembers it.
- **Kitchen tab**: Pantry, Fridge and Freezer. Each item is Have, Low or Out (tap to change). One button adds everything Low or Out to the list.
- **Your own items**: anything not tracked can be added with prices you type in. Any price can also be edited.

## Step 1: Put it on GitHub Pages (about 5 minutes)

1. Create a new GitHub repository, e.g. `shop-compare` (it can be private if you have GitHub Pro, otherwise public; the household list itself is never stored in the repo).
2. Upload every file in this folder to the repository.
3. In the repository go to **Settings > Pages**, set Source to **Deploy from a branch**, branch **main**, folder **/ (root)**, and save.
4. After a minute your app is at `https://<your-username>.github.io/shop-compare/`.

At this point the app works, but only in demo mode (each phone keeps its own list).

## Step 2: Connect Firebase so both phones share one list (about 10 minutes, free)

1. Go to console.firebase.google.com and create a project (Google Analytics not needed).
2. **Build > Authentication > Get started > Sign-in method**: enable **Anonymous**.
3. **Build > Firestore Database > Create database**: choose the **australia-southeast1 (Sydney)** location and start in production mode.
4. In Firestore open the **Rules** tab, replace everything with the contents of `firestore.rules`, and click **Publish**.
5. **Project settings (gear icon) > General > Your apps**: click the web icon `</>`, give it a name, and copy the `firebaseConfig` values.
6. In `index.html`, find `const FIREBASE_CONFIG = null;` near the top of the script and replace `null` with your config, for example:

   ```js
   const FIREBASE_CONFIG = {
     apiKey: "AIza...",
     authDomain: "your-project.firebaseapp.com",
     projectId: "your-project",
     appId: "1:123:web:abc"
   };
   ```
7. Upload the updated `index.html` to GitHub.
8. **Authentication > Settings > Authorised domains**: add `<your-username>.github.io`.

The Firebase web config is not a secret (it is meant to be in the page). What protects your list is the household code below plus the rules.

## Step 3: Set up both phones

1. Open the app link on your phone.
2. Go to **Settings**, enter your name and a household code (at least 6 characters, e.g. `tyler-jacqui-4821`), and tap Save.
3. On your partner's phone, open the same link and enter **the same household code** with their own name.
4. Add it to the home screen:
   - iPhone: Safari > Share > **Add to Home Screen**
   - Android: Chrome > menu > **Add to Home screen** / **Install app**

Changes on one phone show on the other within a second or two.

## Step 4: Price refresh

Prices live in `prices.json`, which holds about 170 everyday items. A daily scheduled task (set up by Claude) prices a batch of about 35 items each day across Woolworths, Coles and Aldi, oldest first, so every item is rechecked roughly every five days. Items showing "Prices coming" are waiting for their first refresh. See `REFRESH_PROMPT.md` for exactly what it does.

**Something not listed?** Search for it in Compare and tap **Request prices**. It goes on your list straight away, and once a refresh has priced it, the app swaps in the real item automatically. Works the same on both phones; no GitHub account needed.

## Step 5: Recipe import from websites (optional, about 10 minutes, free)

Pasting recipe text works without this. This step lets you paste a recipe web address instead.

1. Create a free account at dash.cloudflare.com (no credit card needed).
2. Go to **Workers & Pages > Create > Create Worker**, name it e.g. `shop-compare-recipes`, and click **Deploy**.
3. Click **Edit code**, delete the sample code, paste in everything from `recipe-worker.js`, and click **Deploy**.
4. Go to the worker's **Settings > Variables and Secrets** and add:
   - `APP_KEY` (type Secret): a long random password, e.g. from Bitwarden's generator
   - `ALLOWED_ORIGIN` (type Text): `https://<your-username>.github.io`
5. Copy the worker address shown on its page (e.g. `https://shop-compare-recipes.yourname.workers.dev`).
6. In `index.html`, fill in `RECIPE_IMPORT_URL` with that address and `RECIPE_IMPORT_KEY` with the same APP_KEY, then upload `index.html` to GitHub again.

**Sharing a recipe into the app**
- Android: once the app is on your home screen, use the browser's Share button on a recipe page and choose Shop Compare.
- iPhone: copy the recipe link, open the app, Recipes > Add a recipe > From a link, and paste it. (iPhones don't let home screen web apps appear in the Share menu.)

**Limits to know**
- It reads the hidden recipe data most big recipe sites include for Google. A few small blogs don't have it, and some sites block automated requests. For those, use Paste text.
- The free plan allows 100,000 requests a day. If that were ever reached it simply stops until the next day; nothing is charged on the free plan.
- The APP_KEY is visible to anyone who looks at the app's page code, so it stops casual misuse rather than a determined person. The worker only returns recipe data, not whole web pages.

## Step 6: Request sync (about 5 minutes)

This lets requests from either phone reach the price refresh.

1. In the repository go to **Settings > Secrets and variables > Actions > New repository secret** and add three secrets:
   - `FIREBASE_API_KEY`: the `apiKey` value from your Firebase config
   - `FIREBASE_PROJECT_ID`: `shop-compare-5584f`
   - `HOUSEHOLD_CODE`: the household code you entered on your phones (exactly the same)
2. Go to the **Actions** tab. If asked, click to enable workflows.
3. Click **Sync requested items > Run workflow** to test it. A green tick means it worked.
4. If it fails at "Save changes" with a permission error: **Settings > Actions > General > Workflow permissions**, choose **Read and write permissions**, and save. (In an organisation this may need changing in the organisation's settings first.)

After that it runs by itself every morning.

## Things to know

- Coles and Woolworths have no public price feed and block apps from reading their sites, so prices are not live to the minute. They are as at the last refresh, shown at the top of the app.
- Coles and Woolworths prices are their online prices, which are generally the same across Brisbane stores but can differ in store.
- Your list, regulars, preferences, recipes, kitchen and typed-in prices are stored in your Firebase project, not on GitHub.
- Firebase stores the whole household in one record with a 1MB limit. That fits a few hundred recipes; if you ever get close, recipes can be moved to their own records.
