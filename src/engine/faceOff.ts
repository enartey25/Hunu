/**
 * Side by side: the price a buyer found in a store against the best offers Hunu found,
 * at home and abroad.
 *
 * Only like is compared with like. An offer needs a stated price and a close match to the
 * product; accessories, similar items found by a shorter search, catalogue rows and prices
 * far too low to be the same thing are left out. When a seller does not state delivery,
 * the difference is before delivery and says so.
 */
import { ScoredVendorResult } from './types';
import { itemCostUSD } from './deliveryText';
import { accessoryEvidence, accessoryQuery } from './accessories';
import { contentTokens, isModelToken, normalizeText, tokenize } from './text';

/** Offers put beside the store's price. */
const MAX_OFFERS = 3;
/** Closer than this, two prices are called the same. */
const SAME_SHARE = 0.03;
/** Below this share of the typical price, a listing is probably a different item. */
const TOO_CHEAP_SHARE = 0.3;
const MIN_MATCH = 60;
/** From this saving up, a price is good enough to doubt: a copy, a used item or a mistake. */
const DOUBTFUL_SAVING = 0.5;

export interface FaceOffOffer {
  result: ScoredVendorResult;
  /** 'home' trades in the buyer's country or is nearby; 'abroad' would have to be imported. */
  where: 'home' | 'abroad';
  /** What the buyer pays, in USD: with delivery when it is known, otherwise the item alone. */
  totalUSD: number;
  /** False when `totalUSD` leaves out a delivery charge nobody states. */
  deliveryKnown: boolean;
  /** The store's price minus this total. Negative when this offer costs more. */
  savingUSD: number;
  /** `savingUSD` as a share of the store's price, in whole percent. */
  savingPercent: number;
  verdict: 'cheaper' | 'same' | 'dearer';
  /** Why a cheaper offer is not recommended outright: the seller's trust record, or a price too low to take on faith. */
  doubt?: 'seller' | 'price';
}

export interface FaceOff {
  mine: ScoredVendorResult;
  mineUSD: number;
  offers: FaceOffOffer[];
  /** Every offer that could be compared, including those not shown. */
  compared: number;
  /** The offer to switch to, when there is one worth switching for. Never a doubtful one. */
  best?: FaceOffOffer;
  /** With the outcome 'check': the cheaper offer to look into before trusting it. */
  toCheck?: FaceOffOffer;
  /** 'similar': the product was named too loosely for the offers to be the same thing. */
  outcome: 'switch' | 'abroad' | 'check' | 'similar' | 'stay' | 'nothing';
}

const isHome = (r: ScoredVendorResult) =>
  r.vendor.storeRegion ? r.vendor.storeRegion === 'home' : r.vendor.dataSource !== 'web' || r.vendor.location.country !== 'International';

const lowTrust = (r: ScoredVendorResult) => r.trust?.level === 'risky' || r.trust?.level === 'caution';

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function comparable(r: ScoredVendorResult): boolean {
  const v = r.vendor;
  if (v.dataSource === undefined || v.dataSource === 'catalogue' || v.dataSource === 'page') return false;
  if (v.priceKnown === false || !(v.pricing.baseMonthlyCost > 0) || v.pricing.contractTerm !== 'per_item') return false;
  if (r.accessory || v.availability === 'out_of_stock' || v.matchBasis?.startsWith('Similar item')) return false;
  return (r.breakdown.relevanceScore ?? 0) >= MIN_MATCH;
}

/** Words that make a different model of the one before them: "iPhone 15" is not "iPhone 15 Pro". */
const VARIANTS = new Set(['pro', 'max', 'plus', 'ultra', 'mini', 'lite', 'fe']);
const CAPACITY = /^(\d+)(gb|tb)$/;

/** A phone tied to one US network: it will not take a Ghanaian SIM, so its low price is for something else. */
const CARRIER_LOCKED = /\blocked to\b|\b(?:carrier|network|sim)[- ]locked\b|\btracfone\b|\bstraight talk\b|\bactivation (?:promotion|required)\b/i;

/** Words of a title with units joined to their number: "128 GB" is "128gb", "S24+" is "s24 plus". */
const titleWords = (title: string) =>
  normalizeText(title)
    .replace(/(\d) (gb|tb)\b/g, '$1$2')
    .replace(/([a-z]?\d+)\+(?= |$)/g, '$1 plus')
    .split(/[ /-]/)
    .filter(Boolean);

/** Whether the buyer named one model ("Galaxy A16", "Air Force 1") and not a kind of product ("desk lamp"). */
export function namesModel(product: string): boolean {
  return titleWords(product).some((w) => /\d/.test(w) && !CAPACITY.test(w));
}

/**
 * Whether a title has the words the buyer used. A model number like "A16" identifies the
 * product by itself. Without one the words are all there is to go on, so each must be
 * there; a long name with a plain number ("Nike Air Force 1 sneakers") may miss one.
 */
function hasTheWords(product: string, title: string): boolean {
  const wanted = contentTokens(titleWords(product).filter((w) => !CAPACITY.test(w)).join(' '));
  if (wanted.some(isModelToken)) return true;
  const there = new Set(tokenize(title));
  const missing = wanted.filter((w) => !there.has(w)).length;
  return missing <= (namesModel(product) && wanted.length >= 3 ? 1 : 0);
}

/**
 * Whether a title can be the very product the buyer named. The ranking lets a doubtful
 * row through and marks it; a side by side may not, since the buyer reads the prices as
 * prices for one thing. Every model number must be there, no variant the buyer did not
 * name, no other storage size, and nothing that says it is an add-on.
 */
export function sameProduct(product: string, title: string): boolean {
  if (accessoryEvidence(title, accessoryQuery(contentTokens(product))) !== 'none') return false;
  if (!hasTheWords(product, title)) return false;
  if (CARRIER_LOCKED.test(title) && !CARRIER_LOCKED.test(product)) return false;
  const wanted = titleWords(product);
  const words = titleWords(title);
  const storage = (list: string[]) => list.filter((w) => CAPACITY.test(w) && (w.endsWith('tb') || parseInt(w, 10) >= 32));
  const sizes = storage(words);
  for (const w of wanted) {
    // A shortened title may leave the size out; only a different one rules the offer out.
    if (CAPACITY.test(w)) {
      if (storage([w]).length > 0 && sizes.length > 0 && !sizes.includes(w)) return false;
    } else if (/\d/.test(w) && !words.includes(w)) return false;
  }
  return !words.some((w, i) => VARIANTS.has(w) && /\d/.test(words[i - 1] || '') && !CAPACITY.test(words[i - 1]) && !wanted.includes(w));
}

/** A price the buyer entered earlier for the same store: their own note, not another offer. */
function sameStoreQuote(a: ScoredVendorResult, b: ScoredVendorResult): boolean {
  const store = (r: ScoredVendorResult) => normalizeText(r.vendor.seller?.name || '');
  return a.vendor.dataSource === 'quote' && b.vendor.dataSource === 'quote' && store(a) === store(b);
}

/** Undefined until the store's price has been ranked with the other offers. */
export function buildFaceOff(results: ScoredVendorResult[], mineId: string): FaceOff | undefined {
  const mine = results.find((r) => r.vendor.id === mineId);
  if (!mine || !(mine.vendor.pricing.baseMonthlyCost > 0)) return undefined;
  const mineUSD = itemCostUSD(mine);

  const product = mine.vendor.quotedProduct || mine.vendor.name;
  const pool = results.filter((r) => r !== mine && !sameStoreQuote(r, mine) && comparable(r) && sameProduct(product, productOf({ result: r })));
  // The buyer's own price takes part, so one odd listing cannot set what is typical.
  const typical = median([mineUSD, ...pool.map(itemCostUSD)]);
  const offers = pool
    .filter((r) => itemCostUSD(r) >= typical * TOO_CHEAP_SHARE)
    .map((result): FaceOffOffer => {
      const est = result.shippingEstimate;
      const deliveryKnown = !!est && est.kind !== 'unknown';
      const totalUSD = itemCostUSD(result) + (deliveryKnown ? est.estimatedCostUSD : 0);
      const savingUSD = Math.round((mineUSD - totalUSD) * 100) / 100;
      const share = savingUSD / mineUSD;
      return {
        result,
        where: isHome(result) ? 'home' : 'abroad',
        totalUSD,
        deliveryKnown,
        savingUSD,
        savingPercent: Math.round(share * 100),
        verdict: share > SAME_SHARE ? 'cheaper' : share < -SAME_SHARE ? 'dearer' : 'same',
        doubt: share <= SAME_SHARE ? undefined : lowTrust(result) ? 'seller' : share >= DOUBTFUL_SAVING ? 'price' : undefined
      };
    })
    .sort((a, b) => a.totalUSD - b.totalUSD);

  // The cheapest offer to rely on, at home and abroad, always gets a place; the rest go by price.
  const cheapest = (where: FaceOffOffer['where']) =>
    offers.find((o) => o.where === where && !o.doubt && !lowTrust(o.result)) ?? offers.find((o) => o.where === where);
  const home = cheapest('home');
  const abroad = cheapest('abroad');
  const shown = [home, abroad].filter((o): o is FaceOffOffer => !!o);
  const shops = new Set(shown.map(shopOf));
  for (const fresh of [true, false]) {
    for (const o of offers) {
      if (shown.length >= MAX_OFFERS) break;
      if (shown.includes(o) || (fresh && shops.has(shopOf(o)))) continue;
      shown.push(o);
      shops.add(shopOf(o));
    }
  }
  shown.sort((a, b) => Number(a.where === 'abroad') - Number(b.where === 'abroad') || a.totalUSD - b.totalUSD);

  // An offer abroad whose delivery is unknown may cost more once it lands, so a cheaper
  // one at home is always the one to switch to.
  // A doubtful offer is shown with its reason, but is never the one recommended.
  const pick = (list: FaceOffOffer[]) => list.find((o) => o.where === 'home') ?? list[0];
  const cheaper = shown.filter((o) => o.verdict === 'cheaper');
  const exact = namesModel(product);
  const best = exact ? pick(cheaper.filter((o) => !o.doubt)) : undefined;
  const toCheck = exact && !best ? pick(cheaper) : undefined;
  const outcome =
    offers.length === 0 ? 'nothing' : !exact ? 'similar' : best ? (best.where === 'home' ? 'switch' : 'abroad') : toCheck ? 'check' : 'stay';
  return { mine, mineUSD, offers: shown, compared: offers.length, best, toCheck, outcome };
}

/** The shop an offer is from, without the product: "Jumia Ghana". */
export function shopOf(o: { result: ScoredVendorResult }): string {
  const v = o.result.vendor;
  if (v.dataSource === 'web') return v.name.match(/\(([^()]*)\)\s*$/)?.[1] || v.location.stateOrRegion;
  return v.seller?.name || v.name;
}

/** The product as the offer lists it, without the shop: what to check it is the same item. */
export function productOf(o: { result: ScoredVendorResult }): string {
  const v = o.result.vendor;
  return v.dataSource === 'web' ? v.name.replace(/\s*\([^()]*\)\s*$/, '') : v.quotedProduct || v.name;
}
