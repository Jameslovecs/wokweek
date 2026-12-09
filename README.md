# Wokweek

**Dinner, off your mind.** A free, English-language Chinese-inspired dinner planner for busy people.

**Website:** https://wokweek.jamesbonds520.chatgpt.site  
**Source:** https://github.com/Jameslovecs/wokweek

![Original Wokweek food illustration](web/assets/weeknight-table.jpg)

## Use it today

1. Open the website and choose **Build my week**.
2. Set your household size (1–6 people), dinners (3–7), diet, time, ingredient budget, heat preference, and ingredient exclusions.
3. Open any recipe for scaled ingredients and checkable cooking steps. Lock dinners you want to keep; shuffle the rest or choose a specific swap.
4. Open the combined grocery list, check your pantry, and download or copy the list.
5. Follow the prep guide, download the full recipe plan, print it, or import the `.ics` file into your calendar.
6. Share a snapshot link. Recipients can view it without an account; it does not overwrite their own plan automatically.

No signup, credit card, API key, external runtime library, or paid service is required. Preferences and checklists are saved in the browser. This release is a **planning product, not an operating meal-delivery service**.

## What ships

- 24 authored recipes with measured ingredients and cooking instructions.
- Deterministic, seeded planning with protein variety and optional protein/cost/time ranking.
- Everything, vegetarian, plant-based, and pescatarian filters.
- Written-ingredient exclusions for wheat, soy, sesame, peanuts, eggs, fish, and shellfish.
- Locks, explicit swaps, saved recipes, and ingredient/name search.
- Ingredient-based nutrition estimates and illustrative grocery portion costs.
- Aggregated shopping quantities in metric or approximate US weights.
- Persistent grocery and prep checklists; recipe steps tracked for the session.
- Text, print, share-link, and all-day iCalendar exports.
- Responsive layouts, native accessible dialogs, labels, keyboard focus styles, and reduced-motion support.
- No tracking or app backend; local assets and no third-party font requests.

## Run locally

Requires **Node.js 22 or newer**. There are no npm dependencies to install.

```sh
git clone https://github.com/Jameslovecs/wokweek.git
cd wokweek
npm run dev
```

Open http://127.0.0.1:4173. To use another port: `PORT=4174 npm run dev`.

```sh
npm run check   # JavaScript syntax
npm test        # 22 tests, including 6,144 constraint combinations
npm run build  # Copy the static site into dist/
```

The dev server is for local development only, binds to loopback, rejects traversal, and disables caching. Use a real static host for production. JavaScript modules require HTTP; do not open index.html using file://.

## Architecture

```text
web/
  index.html        Semantic shell, hero, navigation, dialog
  styles.css        Responsive design; no CSS dependencies
  data.js           Recipe catalog, ingredients, reference estimates
  engine.js         Pure planning, scaling, validation and export functions
  app.js            UI, event handling and local-storage persistence
  assets/           Original artwork and SVG favicon
scripts/
  serve.mjs         Loopback development server
  build.mjs         Static output builder
tests/
  engine.test.js    Catalog, constraints, safety, quantities and exports
.github/workflows/
  ci.yml            Syntax, tests and build on push/PR
  pages.yml         Optional, manually triggered free GitHub Pages deployment
.openai/hosting.json  Sites deployment identity and static directory
```

The planner filters first and ranks only eligible recipes. It never trades an exclusion for variety. Matching locked meals retain their positions; incompatible locks are replaced when preferences change. Small eligible pools can repeat with a visible notice. No-match preferences are explained instead of silently relaxed.

## Content and estimate maintenance

All recipe quantities in `web/data.js` describe **one adult serving**. Rice/noodles are dry, meat/fish are raw, and legumes are cooked or drained as labeled. Reference data uses 100 g/ml, except eggs, which use one egg. Add ingredients to `INGREDIENTS`, then reference their keys in the recipe's ingredient array. Update allergen metadata and test the matching behavior when editing ingredients.

Nutrition and ingredient prices are manually authored approximate planning inputs. They are not lab-verified, dietitian-approved, or a live USDA/store integration. Every displayed estimate is derived from the same quantities that power the grocery list. Cost estimates represent consumed portions, not whole packages, tax, or delivery. See the in-app **Our estimates** explanation.

Useful authoritative references:

- [USDA FoodData Central](https://fdc.nal.usda.gov/) — authoritative food data; not connected as a runtime API.
- [USDA leftover storage](https://ask.fsis.usda.gov/article/How-do-I-handle-leftovers-safely/).
- [USDA leftover reheating](https://ask.fsis.usda.gov/article/How-do-I-reheat-leftovers-safely).

Ingredient filtering is not an allergen-free certification. Labels and cross-contact still matter. The wheat exclusion is not a celiac-disease certification. This is a dinner planner, not personalized medical nutrition advice.

## Privacy and secrets

- Browser storage key: `wokweek.v1` (preferences, plan, favorites, units, checklist state).
- No account, database, analytics, tracking scripts, or user-data endpoint.
- Share links contain recipe IDs, servings, and dates in the URL fragment. They omit dietary preferences and checklists. URL fragments are not part of ordinary HTTP requests.
- The hosting provider may keep normal request logs. External links are opened with `noopener noreferrer`.
- **About & privacy → Clear my saved data** removes only this app's browser storage.
- No API credentials are needed. Never commit `.env`, private keys, deployment credentials, or authentication tokens. `.gitignore` excludes these common files.

## Deployment

### Existing Sites host

The published static site is configured by `.openai/hosting.json`. Build `dist/`, synchronize the source with the authenticated Sites workflow, then publish that matching source/build version. Sites credentials belong in the credential mechanism, never in this repository. The site audience is public.

### Free GitHub Pages alternative

1. In this public repository, open **Settings → Pages**, and select **GitHub Actions** as the source.
2. Run **Actions → Deploy to GitHub Pages → Run workflow**.
3. The workflow tests, builds, and deploys `dist/` using GitHub's short-lived `GITHUB_TOKEN`; no personal token or secret is required.
4. The expected project URL is `https://jameslovecs.github.io/wokweek/`. Check the workflow for the actual deployment result.

The application uses relative asset URLs, so it also works under a project subpath. GitHub Pages hosting for a public repository uses its free offering; do not enable paid services or buy a domain without approval.

### Any static host

Run `npm run build`, then publish `dist/` over HTTPS. There are no environment variables, server-side APIs, redirects, or rewrite rules to configure.

## Validation

The automated suite covers:

- 24 recipe records and ingredient references.
- 6,144 combinations of dietary category, seven exclusion flags, time, and heat (with a restrictive budget).
- Locked meals, repeat disclosure, empty results, hostile share payloads, and invalid dates.
- Grocery aggregation, servings, nutrition/cost consistency, unit conversion.
- Date rollover, calendar event boundaries and UTF-8 line folding.
- Complete recipe and grocery text exports.

Browser QA is documented in [QA.md](QA.md). The CI workflow repeats syntax, unit tests, and production build on every push and pull request.

## Current limits and future work

- Meal delivery, kitchen fulfillment, payments, and checkout are **not implemented**.
- No cross-device account sync, retailer ordering, live prices, or generated recipes.
- Nutrition data and recipes need professional review before clinical or therapeutic claims.
- Cooking times vary by batch size, equipment and skill. Recipes have not been kitchen-tested as a commercial menu.
- A refresh retains the plan and shopping/prep checks; cooking-step checks last only for the current page session.
- Shared links are snapshots, not collaborative documents. They remain readable even if local browser data is cleared.
- Cost estimates and the recipe catalog are intentionally editable, rather than pretending to be real-time data.

## Artwork

`web/assets/weeknight-table.jpg` was created with the built-in image-generation tool, then copied into this repository. It is an editorial illustration, not a photograph of a delivered meal.

Prompt: “A sophisticated textured cut-paper / risograph overhead illustration of ginger-scallion chicken, white rice and bok choy in a dark green ceramic bowl; a terracotta bowl of tomato and scrambled egg; sliced cucumber on a small plate; wooden chopsticks and scallions on a pale sage tabletop. Organic shapes, forest green and tomato red, soft shadows, independent food magazine art direction. Landscape 3:2. No lettering, logos, or watermark.”

## License

MIT. See [LICENSE](LICENSE).
