import { CarDetails } from './types';

/**
 * Searches for a car to buy: "toyota corolla 2015", "used rav4 automatic under 80k",
 * "benz c300 foreign used". A car search asks the classifieds' car category only, so
 * spare parts ("corolla brake pads") stay out; a parts search is not a car search.
 */
export interface CarQuery {
  make?: string;
  model?: string;
  yearMin?: number;
  yearMax?: number;
  /** In GHS. */
  maxPrice?: number;
  transmission?: 'Automatic' | 'Manual';
}

/** Makes sold most in Ghana, with the words people use for them. */
const MAKES: Record<string, string[]> = {
  Toyota: ['toyota'], Honda: ['honda'], Nissan: ['nissan'], Hyundai: ['hyundai'], Kia: ['kia'],
  'Mercedes-Benz': ['mercedes', 'benz', 'mercedes-benz'], BMW: ['bmw'], Audi: ['audi'], Volkswagen: ['volkswagen', 'vw'],
  Ford: ['ford'], Lexus: ['lexus'], Mazda: ['mazda'], Mitsubishi: ['mitsubishi'], Suzuki: ['suzuki'], Peugeot: ['peugeot'],
  Chevrolet: ['chevrolet', 'chevy'], Jeep: ['jeep'], 'Land Rover': ['range rover', 'land rover', 'landrover'], Subaru: ['subaru'],
  Opel: ['opel'], Renault: ['renault'], Isuzu: ['isuzu'], Infiniti: ['infiniti'], Acura: ['acura'], Volvo: ['volvo'],
  Porsche: ['porsche'], Dodge: ['dodge'], GMC: ['gmc'], Chery: ['chery'], Geely: ['geely'], Changan: ['changan'],
  Haval: ['haval'], Tesla: ['tesla'], Fiat: ['fiat'], Skoda: ['skoda'], Daihatsu: ['daihatsu'], Jaguar: ['jaguar'], Mini: ['mini cooper']
};

/** Models that name the car on their own ("corolla" is a Toyota). */
const MODELS: Record<string, string> = {
  corolla: 'Toyota', camry: 'Toyota', rav4: 'Toyota', 'rav 4': 'Toyota', yaris: 'Toyota', vitz: 'Toyota', highlander: 'Toyota',
  'land cruiser': 'Toyota', prado: 'Toyota', hilux: 'Toyota', tacoma: 'Toyota', tundra: 'Toyota', venza: 'Toyota', sienna: 'Toyota',
  'c-hr': 'Toyota', avalon: 'Toyota', prius: 'Toyota', fortuner: 'Toyota', matrix: 'Toyota',
  civic: 'Honda', accord: 'Honda', 'cr-v': 'Honda', crv: 'Honda', pilot: 'Honda', fit: 'Honda', odyssey: 'Honda',
  elantra: 'Hyundai', sonata: 'Hyundai', tucson: 'Hyundai', 'santa fe': 'Hyundai', accent: 'Hyundai',
  sportage: 'Kia', sorento: 'Kia', picanto: 'Kia', rio: 'Kia', optima: 'Kia', cerato: 'Kia', forte: 'Kia', soul: 'Kia',
  altima: 'Nissan', sentra: 'Nissan', rogue: 'Nissan', pathfinder: 'Nissan', navara: 'Nissan', 'x-trail': 'Nissan', murano: 'Nissan',
  explorer: 'Ford', escape: 'Ford', ranger: 'Ford', fusion: 'Ford', focus: 'Ford', 'f-150': 'Ford', edge: 'Ford',
  'rx 350': 'Lexus', rx350: 'Lexus', 'es 350': 'Lexus', es350: 'Lexus', 'gx 460': 'Lexus', 'lx 570': 'Lexus',
  c300: 'Mercedes-Benz', e350: 'Mercedes-Benz', ml350: 'Mercedes-Benz', gle: 'Mercedes-Benz', glk: 'Mercedes-Benz',
  'cx-5': 'Mazda', cx5: 'Mazda', golf: 'Volkswagen', jetta: 'Volkswagen', passat: 'Volkswagen', tiguan: 'Volkswagen',
  'grand cherokee': 'Jeep', wrangler: 'Jeep', compass: 'Jeep', pajero: 'Mitsubishi', outlander: 'Mitsubishi', 'l200': 'Mitsubishi',
  'swift': 'Suzuki', 'alto': 'Suzuki', 'dzire': 'Suzuki', 'grand vitara': 'Suzuki'
};

/** Words that make a search, or an advert, about parts rather than a car. */
const PART_WORDS =
  /\b(parts?|spare|brake|brakes|pads?|bumper|headlights?|head ?lamps?|tail ?lights?|tyres?|tires?|rims?|wheels?|engine|gear ?box|gearbox|filter|oil|mirror|key|keys|remote|battery|wipers?|shocks?|absorbers?|radiator|alternator|starter|seat covers?|mats?|grille|bonnet|door|fender|sensor|coil|plugs?|belt|pump|compressor|axle|hub|bearing|suspension|exhaust|muffler|catalytic|transmission fluid|kit|cover|accessor(y|ies))\b/i;

const CAR_WORDS = /\b(car|cars|vehicle|vehicles|suv|saloon|sedan|pickup|pick-up|for sale|home used|foreign used|tokunbo|used|brand new)\b/i;

function hasWord(text: string, word: string): boolean {
  return new RegExp(`(^|[^a-z0-9])${word.replace(/[-]/g, '[- ]?').replace(/ /g, '\\s+')}($|[^a-z0-9])`, 'i').test(text);
}

/** Reads a search as a car to buy, or returns undefined. */
export function parseCarQuery(query: string, today = new Date()): CarQuery | undefined {
  const q = query.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!q || PART_WORDS.test(q)) return undefined;
  if (/\b(rent|rental|hire|for rent|self drive)\b/.test(q)) return undefined;

  let make = Object.keys(MAKES).find((m) => MAKES[m].some((w) => hasWord(q, w)));
  const modelKey = Object.keys(MODELS)
    .sort((a, b) => b.length - a.length)
    .find((m) => hasWord(q, m));
  if (modelKey && !make) make = MODELS[modelKey];
  if (!make && !modelKey) return undefined;
  // "toyota" alone is a car search; "honda generator" is not.
  const known = new Set([...(make ? MAKES[make] : []), ...(modelKey ? [modelKey] : [])].flatMap((w) => w.split(' ')));
  const rest = q
    .split(' ')
    .filter((w) => !known.has(w) && !/^\d{4}$/.test(w) && !/^(19|20)\d{2}-(19|20)?\d{2}$/.test(w))
    .filter((w) => !/^(under|below|less|than|max|budget|ghs|gh|cedis|automatic|auto|manual|in|accra|kumasi|ghana|a|the|cheap|cheapest|model|year|for|sale|used|new|clean|price|prices|of|and|or|to|from|le|se|xle|sport|hybrid|v6|v8|4x4|awd|4wd)$/.test(w))
    .filter((w) => !/^\d+(\.\d+)?k?$/.test(w) && !CAR_WORDS.test(w));
  // Anything else said is probably a different product from the same brand.
  if (rest.length > 1 && !CAR_WORDS.test(q)) return undefined;

  const out: CarQuery = { make, model: modelKey ? modelKey.replace(/\b\w/g, (c) => c.toUpperCase()) : undefined };
  const thisYear = today.getFullYear() + 1;
  const range = /\b((?:19|20)\d{2})\s*(?:-|to)\s*((?:19|20)?\d{2})\b/.exec(q);
  if (range) {
    const a = +range[1];
    const b = range[2].length === 2 ? +`${range[1].slice(0, 2)}${range[2]}` : +range[2];
    out.yearMin = Math.min(a, b);
    out.yearMax = Math.max(a, b);
  } else {
    const year = /\b((?:19[89]|20[0-3])\d)\b/.exec(q);
    if (year && +year[1] <= thisYear) {
      const y = +year[1];
      const orNewer = /\b(and above|or newer|upwards|\+)\b/.test(q) || q.includes(`${y}+`);
      out.yearMin = y;
      out.yearMax = orNewer ? undefined : y;
    }
  }
  const price = /\b(?:under|below|less than|max|budget|up to)\s*(?:gh[s₵]?\s*)?(\d+(?:[.,]\d+)?)\s*(k|m)?\b/.exec(q);
  if (price) {
    const n = parseFloat(price[1].replace(',', ''));
    out.maxPrice = Math.round(price[2] === 'k' ? n * 1000 : price[2] === 'm' ? n * 1_000_000 : n);
  }
  if (/\b(automatic|auto)\b/.test(q)) out.transmission = 'Automatic';
  else if (/\bmanual\b/.test(q)) out.transmission = 'Manual';
  return out;
}

/** True for an advert that sells a part, not a car (for sources with no car category). */
export function isPartTitle(title: string): boolean {
  return PART_WORDS.test(title);
}

/** The car details an advert states: its attributes, and the year in its title ("Toyota Corolla LE 2007 Red"). */
export function carDetails(title: string, attrs: { name?: string; value?: unknown; unit?: string | null }[] | undefined): CarDetails | undefined {
  const get = (name: string) => attrs?.find((a) => a?.name?.toLowerCase() === name.toLowerCase())?.value;
  const details: CarDetails = {};
  const year = Number(get('Year of Manufacture') ?? get('Year')) || Number(/\b((?:19[89]|20[0-3])\d)\b/.exec(title)?.[1]);
  if (year > 1980) details.year = year;
  const mileage = Number(String(get('Mileage') ?? '').replace(/[^\d.]/g, ''));
  if (mileage > 0) details.mileageKm = Math.round(mileage);
  for (const [key, name] of [['transmission', 'Transmission'], ['condition', 'Condition'], ['fuel', 'Fuel']] as const) {
    const v = get(name);
    if (typeof v === 'string' && v.trim()) details[key] = v.trim();
  }
  return Object.keys(details).length ? details : undefined;
}

/** Whether a listing fits the year, price and gearbox asked for. Unstated details pass. */
export function fitsCarQuery(car: CarDetails | undefined, priceGHS: number | undefined, q: CarQuery): boolean {
  if (q.yearMin && car?.year && car.year < q.yearMin) return false;
  if (q.yearMax && car?.year && car.year > q.yearMax) return false;
  if (q.maxPrice && priceGHS && priceGHS > q.maxPrice) return false;
  if (q.transmission && car?.transmission) {
    const auto = /auto|cvt|tiptronic/i.test(car.transmission);
    if ((q.transmission === 'Automatic') !== auto) return false;
  }
  return true;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** The model words of a title, for grouping similar adverts: "toyota corolla". */
function modelKeyOf(title: string): string | undefined {
  const t = title.toLowerCase();
  const model = Object.keys(MODELS)
    .sort((a, b) => b.length - a.length)
    .find((m) => hasWord(t, m));
  return model ? MODELS[model] + ' ' + model : undefined;
}

/**
 * Sets each car's place against similar adverts' asking prices: same model, year within
 * two. Needs at least four similar priced adverts, or says nothing.
 */
export function annotateCarPrices<T extends { title: string; car?: CarDetails; priceGHS?: number }>(items: T[]): void {
  const fmt = (n: number) => `GH₵ ${Math.round(Math.abs(n)).toLocaleString('en-US')}`;
  for (const item of items) {
    if (!item.car?.year || !item.priceGHS) continue;
    const key = modelKeyOf(item.title);
    if (!key) continue;
    const similar = items.filter(
      (o) => o !== item && o.priceGHS && o.car?.year && Math.abs(o.car.year - item.car!.year!) <= 2 && modelKeyOf(o.title) === key
    );
    if (similar.length < 3) continue;
    const med = median([item, ...similar].map((o) => o.priceGHS!));
    const diff = item.priceGHS - med;
    const name = key.split(' ').slice(1).join(' ').replace(/\b\w/g, (c) => c.toUpperCase());
    const share = Math.abs(diff) / med;
    const label =
      share < 0.05
        ? `About the usual asking price for a ${item.car.year} ${name} (${fmt(med)})`
        : `${fmt(diff)} ${diff < 0 ? 'below' : 'above'} the usual asking price for a ${item.car.year} ${name} (${fmt(med)})`;
    item.car.vsMedian = { medianGHS: Math.round(med), differenceGHS: Math.round(diff), compared: similar.length + 1, label };
  }
}

/** Lines for a card's details. */
export function carFeatures(car: CarDetails): string[] {
  const out: string[] = [];
  if (car.year) out.push(`Year: ${car.year}`);
  out.push(car.mileageKm ? `Mileage: ${car.mileageKm.toLocaleString('en-US')} km` : 'Mileage not stated: ask the seller');
  if (car.transmission) out.push(`Gearbox: ${car.transmission}`);
  if (car.fuel) out.push(`Fuel: ${car.fuel}`);
  if (car.vsMedian) out.push(`${car.vsMedian.label}, from ${car.vsMedian.compared} adverts`);
  if (car.damage) out.push(`Damage recorded: ${car.damage}`);
  if (car.titleStatus) out.push(`Title document: ${car.titleStatus}`);
  if (car.auction) {
    if (car.auction.acvUSD) out.push(`ACV $${car.auction.acvUSD.toLocaleString('en-US')}: ${car.auction.house}'s estimate of its value, not a price`);
    out.push(`${car.auction.house} auction${car.auction.branch ? ` in ${car.auction.branch}` : ''}: bidding needs a registered buyer or broker`);
    out.push('Shipping to Ghana, duty and repairs are extra');
  }
  return out;
}
