<p>
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/Hero%20Dark.svg"><img src="assets/readme/Hero%20Light.svg" width="100%" align="top" alt="Hunu. Your wallet called. It said Hunu. Checks the price in front of you against 23 stores, near and far."></picture><a href="#install"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/Install%20Dark.svg"><img src="assets/readme/Install%20Light.svg" width="25%" align="top" alt="Install"></picture></a><a href="#how-it-ranks"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/Ranking%20Dark.svg"><img src="assets/readme/Ranking%20Light.svg" width="25%" align="top" alt="How it ranks"></picture></a><a href="#stores"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/Stores%20Dark.svg"><img src="assets/readme/Stores%20Light.svg" width="25%" align="top" alt="Stores"></picture></a><a href="#develop"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/Develop%20Dark.svg"><img src="assets/readme/Develop%20Light.svg" width="25%" align="top" alt="Develop"></picture></a>
</p>

Hunu finds the best deal on the product in front of you. Type its name and the price on the tag, and Hunu asks stores in Ghana and abroad, then puts their prices beside yours. It runs as a Chrome extension and as a website.

<details>
<summary><b>Click the price tag</b><br><picture><img src="assets/readme/Price%20Tag.svg" width="100%" alt="Ugly price. A glass price tag hanging on a yellow phone says GH₵2,600. Click it to Hunu it."></picture></summary>
<br>

<picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/Reveal%20Dark.svg"><img src="assets/readme/Reveal%20Light.svg" width="100%" alt="The grass is greener on the other tab. This shop GH₵2,600. Tonaton about GH₵1,927 delivered, check the seller first. Amazon UAE GH₵1,967 plus delivery, GH₵633 less before delivery. noon UAE GH₵2,033 plus delivery."></picture>

Prices for a Samsung Galaxy A16 128GB, read by Hunu on 22 December 2026. The tag price is an example.

</details>

The same search in the extension:

<img src="assets/readme/Comparison.png" width="100%" alt="Hunu's comparison: the price from the shop you are in beside three online offers, with delivery, what you pay, the difference and a trust score for each.">

It tells you when to be careful. A low-trust seller, or a price at half yours or less, is marked **Check first** and never called the best deal. If a store does not state delivery, Hunu says so.

## Install

1. Get the code and build it (needs [Node.js](https://nodejs.org)):
   ```bash
   git clone https://github.com/enartey25/Hunu.git
   cd Hunu
   npm install
   npm run build
   ```
2. Open `chrome://extensions` (`edge://extensions` or `brave://extensions` work too) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `dist` folder.

## How it ranks

Every offer gets a Value Score, not just a price. You can change the weights in your profile, and each result explains its place.

| | What counts |
|---|---|
| **Price** | What you pay with delivery, against similar offers |
| **Distance** | How far the seller is from you |
| **Fit** | Whether it suits a student or a business |
| **Quality** | Ratings, pulled toward the middle until enough reviews back them |

<details>
<summary><b>The formula</b></summary>
<br>

$$\text{Value} = \frac{w_p P + w_l L + w_f F + w_q Q}{w_p + w_l + w_f + w_q} \times (0.4 + 0.6 \cdot \text{relevance})$$

- **Price ($P$)**: landed cost against the median of the comparable offers found for the same search (needs at least 3). Catalogue sellers fall back to a category benchmark. Continuous, not banded.
- **Distance ($L$)**: Haversine distance when the seller's location is known. A web shop with no known warehouse claims no distance; it is scored as domestic or foreign from its country domain.
- **Fit ($F$)**: student perks or business fit, from the profile.
- **Quality ($Q$)**: the published rating, pulled toward 4.0 until enough reviews back it, plus review volume and certifications.

</details>

<details>
<summary><b>What Hunu never invents</b></summary>
<br>

- A listing with no readable price is **price unknown**: neutral price score, a 10% rank penalty, never "free", last under "cheapest".
- A seller with no published rating is **unrated**: neutral quality, no stars shown.
- A discount read off the open web is shown as **unverified** and never changes a computed price.
- A price far below every other offer is flagged as probably a different item rather than rewarded.
- Every result carries `reasons`: the plain-language account of its rank, shown in the card's details.

</details>

## Stores

<picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/Asked%20At%20Once%20Dark.svg"><img src="assets/readme/Asked%20At%20Once%20Light.svg" width="100%" alt="23 stores, asked at once. A grid of 24 glass tiles; the amber one is the shop you are in."></picture>

A phone search from Ghana asks 23 stores at once. Specialist shops are only asked about what they sell.

| Where | Stores |
|---|---|
| **Ghana** | Jiji, Tonaton, Jumia, CompuGhana, Telefonika, Starlite, Electroland, Decathlon, Supply Master, Nallem Clothing |
| **Europe** | Amazon UK and France, John Lewis, Scan, LDLC, Thomann, IKEA, ASOS, Zalando, Pimoroni, The Pi Hut |
| **Asia and the Gulf** | AliExpress, Amazon India, UAE and Singapore, noon, DHgate, Rakuten, Daraz |
| **Americas** | Amazon, Arduino Store, Adafruit, IAAI car auctions |

Buyers in Nigeria and Kenya get their own Jumia. Some stores turn automated requests away at times, Jiji and Jumia Ghana among them. Hunu does not try to get past that: it links to the store's own results instead.

<details>
<summary><b>How a search runs</b></summary>
<br>

1. **Understand the query** (`queryParser.ts`). Whole-word matching, so "chromebook" is not an HR search. Extracts the product (`arduino uno r3`), a budget (`under $30`, `below 500 cedis`), a quantity, a place (`near Legon`) and the intent: product, service, deal, supplier, local, alternative.
2. **Fetch live sources in parallel** (`liveSearch.ts`), each failing independently:
   - **Store listings** (`storeSources.ts`, `liveWebScraper.ts`): each store is asked through its own search and answers with its own listings, so the price and the link come from the store, not from a search snippet. Up to three listings per store are kept, and only those whose title matches the product.

     | Store | Asked when | How | Prices in |
     |---|---|---|---|
     | [Jiji Ghana](https://jiji.com.gh), [Tonaton](https://tonaton.com) | buyer is in Ghana | JSON listing API (adverts the two share are listed once) | GHS |
     | [Jumia Ghana](https://www.jumia.com.gh) (also [Nigeria](https://www.jumia.com.ng), [Kenya](https://www.jumia.co.ke)) | buyer is in that country | product JSON in the catalogue page | GHS / NGN / KES |
     | [CompuGhana](https://compughana.com), [Telefonika](https://telefonika.com), [Starlite](https://starlite.com.gh) | buyer is in Ghana | Shopify predictive search | GHS |
     | [AliExpress](https://www.aliexpress.com) | always | item JSON in the search page | buyer's currency |
     | [Amazon](https://www.amazon.com) | always | search result cards | buyer's currency |
     | [Decathlon Ghana](https://www.decathlon.com.gh), [Supply Master](https://supplymaster.store), [Electroland Ghana](https://electrolandgh.com), [Nallem Clothing](https://nallemstore.com) | buyer is in Ghana, and the search is about what they sell | Shopify, WooCommerce | GHS |
     | Europe: Amazon UK and France, John Lewis, Scan, LDLC, Thomann, IKEA UK, ASOS, Zalando UK | always (Amazon) or by topic (`storeTopics.ts`) | results page or search service (`worldStores.ts`) | GBP / EUR |
     | Asia and the Gulf: Amazon India, UAE and Singapore, noon, DHgate, Rakuten Japan, Daraz Pakistan and Bangladesh | always | results page or search service (`worldStores.ts`) | INR / AED / SGD / USD / JPY / PKR / BDT |
     | [Arduino Store](https://store-usa.arduino.cc), [Pimoroni](https://shop.pimoroni.com), [The Pi Hut](https://thepihut.com), [Adafruit](https://www.adafruit.com) | electronics and lab parts | Shopify predictive search; Adafruit microdata | USD / GBP |

     The results header links to each store's own results page for the query. eBay, DigiKey, Mouser, Newegg, LCSC, Melcom and Walmart refuse automated requests and are not sources. The others found to refuse, and when each was checked, are listed at the top of `storeSources.ts`. Adding another Shopify store is one line in `STORE_SOURCES`.
   - **Similar items**: when a long search (typically a product page's title) finds fewer than four matching listings, the stores are asked again with a shorter form of it, first its leading words and then its plain product words. What that finds is shown as a similar item, and the results header says which shorter search was used.
   - **Open web** (`liveWebScraper.ts`): used only when the stores cannot answer (a service, or fewer than four store listings). Up to two Bing searches fused by reciprocal rank; encyclopedias, forums and tutorials are dropped, and the best pages are read for the offer they publish (schema.org JSON-LD, then Open Graph).
   - **Local stores** (`liveLocalSearcher.ts`): OpenStreetMap, asked for the kinds of store that stock the product within 25 km of the buyer.
   - **Deals** (`liveWebDealFinder.ts`): hand-checked programmes, plus discounts stated on a seller's own page.
3. **Score relevance** (`relevance.ts`): field-weighted match per query word (name counts most), with prefix, typo and related-concept matching. Model numbers weigh extra; accessories ("case for Arduino Uno") are demoted.
4. **Rank** (`searchEngine.ts`, `scoring.ts`).

</details>

<details>
<summary><b>Flights, car hire and cars</b></summary>
<br>

- **Flights** ("Accra to London 12 Dec"): prices Aviasales travellers saw recently, from Hunu's API (`server/src/travel.ts`). Set `TRAVELPAYOUTS_TOKEN` and `TRAVELPAYOUTS_MARKER` in `.env.local` and redeploy; without them, trip searches show the published Ghana bus and domestic fares only.
- **Car hire** ("car hire Kumasi 12-15 Dec", "rent a car London friday 4 days"): read by `parseRental` (`tripParser.ts`), searched by `rentalSearch.ts`. In Ghana, Jiji and Tonaton rental adverts appear at the advertiser's own price (multiplied by the days when the ad says per day). Everywhere, DiscoverCars (only for the cities whose pages were checked to open) and a dated Kayak search are linked, with no price, because neither publishes one Hunu may read. To earn on DiscoverCars, add a `discovercars.com` rule to `HUNU_AFFILIATES`. Flight searches abroad add one car hire link under the fares.
- **Cars to buy** ("toyota corolla 2015 automatic", "rav4 under 150k"): read by `carQuery.ts`. Only Jiji (its cars category, so parts drop out), Tonaton (parts dropped by title) and IAAI are asked. IAAI is a US salvage auction: a lot is priced only when it has a Buy Now amount; otherwise it shows its ACV, marked as IAAI's estimate and not a price, with the recorded damage, title document and branch. Cars.com (Cloudflare, HTTP 403), Copart (Incapsula), Autotrader (Akamai captcha) and CarGurus (HTTP 406) refuse automated requests and are not sources. Results are filtered on year, budget and gearbox, and show year, mileage and gearbox. A car is compared with the median asking price of similar adverts (same model, year within two) when at least four are priced.

</details>

<details>
<summary><b>Exchange rates and discounts</b></summary>
<br>

Prices are converted with the day's rates from [open.er-api.com](https://open.er-api.com/v6/latest/USD) (free, no key, updated daily). They are fetched at most twice a day and kept in extension storage, so the popup, side panel and page script agree. If the rates cannot be fetched, the last stored ones are used, then the reference rates in `currency.ts`.

When a store states a previous price (Jumia's old price, Shopify's "compare at" price, Amazon's struck-through list price), the listing carries it and the card shows it struck through with the percentage off. The ranking always uses the price charged now.

</details>

<details>
<summary><b>Comparing a store’s price</b></summary>
<br>

The buyer enters a product and the price on the tag (`StorePriceForm.tsx`; the store's name is optional). Hunu searches for it and puts that price side by side with the cheapest offers at home and abroad (`faceOff.ts`, `PriceFaceOff.tsx`). Only offers for the same model, storage size and variant take part. When a store does not state delivery, the difference is shown before delivery and says so. An offer from a low-trust seller, or at half the buyer's price or less, is marked "Check first" and never called the best deal. A name with no model number ("desk lamp") gets similar items and no recommendation.

Stores that refuse a request (Jiji's Cloudflare check, for one) are listed under the results with a link to their own results page. Hunu does not try to get past such checks.

</details>

<details>
<summary><b>Ranking the page you are on</b></summary>
<br>

The always-on content script runs only on search engines and review sites, so on a shop page the reader is injected on demand (`page-extract.ts`, needs the `scripting` permission). If the page cannot be scripted, or the reader finds the product but no price, the extension fetches the page itself and reads the price from its HTML (`readPageDeal.ts`).

"Rank this deal" reads the open page's offer (`pageDealExtractor.ts`): the current price from structured data, Open Graph tags or the visible price, and the previous price from whatever is drawn struck through. The offer is ranked with the store listings for the same product, and a verdict (`pageDeal.ts`) shows its score as a percentage, its place, a one-line judgement and up to three offers that score higher.

</details>

<details>
<summary><b>Your location</b></summary>
<br>

Hunu resolves your **actual physical location** using real-time IP network intelligence and browser GPS:
- Automatically detects your physical city, region, country, and institution (e.g. `Accra, Ghana • University of Ghana`).
- Calculates true geodesic distance to providers using the Haversine formula.
- Physical services (campus dining, local warehousing, lab dispatch) require close proximity, while global cloud and international freight prioritize data compliance and international shipping routes.

</details>

## Develop

| Command | What it does |
|---|---|
| `npm run dev` | Popup and side panel in a browser tab, at `localhost:5173` |
| `npm run dev:web` | The website, at `localhost:5175` |
| `npm run build` | The extension, into `dist` |
| `npm run build:web` | The website, into `dist-web` |
| `npm test` | Offline tests for parsing, relevance and ranking |
| `npm run test:live -- "arduino uno r3"` | A real search, with timings for each source |
| `node scripts/readme.js` | Rebuilds the pictures on this page |

The search engine is in `src/engine` and runs inside the extension. A website cannot ask the stores itself, so it uses the API in [`server`](server/README.md), which also holds shared prices and flight fares.

<details>
<summary><b>Extension surfaces</b></summary>
<br>

1. **Popup Window (`popup.html`)**:
   - High-density 440px quick-access window.
   - Instant search with natural language category detection.
   - Compact vendor ranking cards with Value Scores, TCO metrics, and one-click ROI simulation.
2. **Chrome Native Side Panel (`sidepanel.html`)**:
   - Docks alongside any webpage in Chrome or Edge.
   - Detects active browsing context (e.g., if you are browsing a vendor pricing page, Hunu benchmarks it automatically).
   - Side-by-side comparison matrix for up to 3 providers across all commercial and legal criteria.
3. **In-Page Smart Assist (`content.js`)**:
   - Injects a non-intrusive enterprise overlay via an isolated Shadow DOM on Google, Bing, G2, Capterra, and Clutch.
   - Triggers when B2B procurement queries are detected (e.g., *"warehouse storage Chicago"*, *"corporate payroll"*, *"SOC-2 compliance consultant"*).
4. **Background Service Worker (`background.js`)**:
   - Synchronizes company profile across tabs via `chrome.storage.sync`.
   - Adds right-click context menu: *"Analyze B2B Service Value with Hunu"*.

</details>

<details>
<summary><b>Built-in student and business catalogue</b></summary>
<br>

1. **Student Deals & Labs**:
   - **Lab Components & Hardware**: DigiKey Academic (15% discount), Mouser Electronics, JLCPCB ($2 custom PCBs + SMT assembly for capstone projects), Adafruit & SparkFun.
   - **Student Flights & Travel**: StudentUniverse (up to 30% off commercial flights), Qatar Airways Student Club (20% off + 10kg free baggage allowance), Skyscanner Youth.
   - **Student Software**: GitHub Student Developer Pack ($200k+ in free tools), Notion Plus 100% free, Figma Professional free, JetBrains All Products.
   - **Food & Campus Dining**: DoorDash DashPass Student ($4.99/mo + $0 delivery fees), Too Good To Go (70% off local meals and groceries nearby).
2. **B2B Services & Supply Chain**:
   - **Supply Chain & Bulk Freight**: Flexport container shipping, air cargo, and customs clearance; ShipBob 3PL warehousing.
   - **Corporate SaaS**: Rippling unified HR, Pilot CPA tax & bookkeeping, Cloudflare edge infrastructure, Cooley legal counsel.

Pre-configured across 8 core B2B categories with realistic commercial pricing, locations, and SLA terms:
- **Accounting & Tax**: Pilot CPA, Kruze Consulting, Benchmark Regional CPA
- **Legal & Compliance**: Cooley Emerging Companies, LegalNode Corporate, Midwest Commercial Legal
- **Payroll & HR**: Rippling Unified Cloud, Gusto Business, Deel Global EOR
- **Cloud & DevOps**: OpsFleet Managed Kubernetes, Cloudflare Enterprise
- **3PL & Warehousing**: ShipBob Fulfillment, Red Stag Heavy Logistics, Empire Freight Drayage
- **Cybersecurity**: Arctic Wolf Managed SOC, Vanta Continuous Compliance
- **B2B Marketing & Sales**: Cognism Lead Intelligence, Directive Performance Agency
- **Facilities & Ops**: JLL Corporate Workspace Ops, Regus Commercial Flex Suites

</details>
