import { GeoLocation, TripFare, VendorService } from './types';
import { Trip } from './tripParser';
import { fetchText } from './net';
import { parseJiji, StoreListing } from './storeSources';
import { baseRow } from './travelSearch';
import { isPartTitle } from './carQuery';

/**
 * Car hire for a place, as ranked rows:
 * - in Ghana, rental adverts on Jiji and Tonaton, at the price the advertiser states;
 * - booking sites that compare the rental companies at that place (DiscoverCars, Kayak).
 *
 * No rental site publishes prices Hunu may read without a partner contract, so the
 * booking sites' rows carry no price: they open the comparison for the place and dates.
 * DiscoverCars links earn Hunu a commission when HUNU_AFFILIATES has a rule for
 * discovercars.com (see affiliate.ts); nothing here changes with it.
 */

/** DiscoverCars city pages, each checked to open (others 404 and are left out). */
const DISCOVERCARS: Record<string, string> = {
  Accra: 'ghana/accra', Lagos: 'nigeria/lagos', Abuja: 'nigeria/abuja', 'Lomé': 'togo/lome', Abidjan: 'ivory-coast/abidjan',
  Dakar: 'senegal/dakar', Nairobi: 'kenya/nairobi', Johannesburg: 'south-africa/johannesburg', 'Cape Town': 'south-africa/cape-town',
  Kigali: 'rwanda/kigali', Cairo: 'egypt/cairo', Casablanca: 'morocco/casablanca', London: 'united-kingdom/london',
  Manchester: 'united-kingdom/manchester', Birmingham: 'united-kingdom/birmingham', Amsterdam: 'netherlands/amsterdam',
  Paris: 'france/paris', Brussels: 'belgium/brussels', Frankfurt: 'germany/frankfurt', Berlin: 'germany/berlin',
  Hamburg: 'germany/hamburg', Madrid: 'spain/madrid', Barcelona: 'spain/barcelona', Lisbon: 'portugal/lisbon',
  Istanbul: 'turkey/istanbul', Dublin: 'ireland/dublin', Stockholm: 'sweden/stockholm', Oslo: 'norway/oslo',
  Copenhagen: 'denmark/copenhagen', Zurich: 'switzerland/zurich', Geneva: 'switzerland/geneva', Vienna: 'austria/vienna',
  Toronto: 'canada/toronto', Montreal: 'canada/montreal', Dubai: 'united-arab-emirates/dubai', Doha: 'qatar/doha',
  Jeddah: 'saudi-arabia/jeddah', Riyadh: 'saudi-arabia/riyadh', Beirut: 'lebanon/beirut', Beijing: 'china/beijing',
  Mumbai: 'india/mumbai', 'Kuala Lumpur': 'malaysia/kuala-lumpur', Sydney: 'australia/sydney', Melbourne: 'australia/melbourne'
};

const CLASSIFIEDS = [
  { id: 'jiji', name: 'Jiji Ghana', origin: 'https://jiji.com.gh' },
  { id: 'tonaton', name: 'Tonaton', origin: 'https://tonaton.com' }
];

function fare(trip: Trip, operator: string, extra: Partial<TripFare>): TripFare {
  return { mode: 'car', from: trip.to.name, to: trip.to.name, operator, passengers: 1, priceKind: 'unknown', days: trip.days, ...extra };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Links to the booking sites that compare rental companies at the place. */
export function rentalLinkRows(trip: Trip, buyer: GeoLocation): VendorService[] {
  const place = trip.to;
  const rows: VendorService[] = [];
  const dates = trip.date && trip.returnDate ? `/${trip.date}/${trip.returnDate}` : '';
  const dc = DISCOVERCARS[place.name];
  if (dc) {
    rows.push(
      baseRow(
        `car-discovercars-${slug(place.name)}`,
        `DiscoverCars: car hire in ${place.name}`,
        fare(trip, 'DiscoverCars', { service: 'Compares local and international rental companies', note: 'Prices on the site, for your dates' }),
        undefined,
        `https://www.discovercars.com/${dc}`,
        buyer
      )
    );
  }
  const kayak = `https://www.kayak.com/cars/${encodeURIComponent(place.name)},${encodeURIComponent(place.country)}${dates}`;
  rows.push(
    baseRow(
      `car-kayak-${slug(place.name)}`,
      `Kayak: car hire in ${place.name}`,
      fare(trip, 'Kayak', { service: 'Compares rental sites', note: dates ? 'Opens with your pick-up and drop-off days' : 'Set your dates on the site' }),
      undefined,
      kayak,
      buyer
    )
  );
  return rows;
}

/** Rental adverts in Ghana, at the advertiser's own price. */
async function classifiedRows(trip: Trip, buyer: GeoLocation, signal?: AbortSignal): Promise<{ rows: VendorService[]; issue?: string }> {
  const query = `car ${trip.withDriver ? 'with driver ' : ''}${trip.to.name}`;
  const issues: string[] = [];
  const found: StoreListing[] = [];
  await Promise.all(
    CLASSIFIEDS.map(async (c) => {
      const url = `${c.origin}/api_web/v1/listing?${c.id === 'jiji' ? 'slug=rental-services&' : ''}query=${encodeURIComponent(query)}&page=1`;
      const res = await fetchText(url, { signal, timeoutMs: 7000, headers: { Accept: 'application/json' } });
      if (res.status !== 200) return void issues.push(`${c.name}: ${res.error || `HTTP ${res.status}`}`);
      try {
        found.push(...parseJiji(res.text, c.origin, c.name, 'Ghana', 'GHS'));
      } catch {
        issues.push(`${c.name}: unreadable answer`);
      }
    })
  );
  // Rental Services also holds trucks, buses and equipment: keep cars and SUVs.
  const cars = found.filter((l) => l.price && !isPartTitle(l.title) && /\b(rent|rental|rentals|hire|hiring|self ?drive|chauffeur)\b/i.test(`${l.title} ${l.snippet}`) && /\b(car|cars|suv|saloon|sedan|corolla|camry|elantra|rav ?4|benz|toyota|honda|hyundai|kia|lexus|jeep|prado|land cruiser|self drive|rental)\b/i.test(`${l.title} ${l.snippet}`));
  const seen = new Set<string>();
  const rows: VendorService[] = [];
  for (const l of cars) {
    const key = `${l.title.toLowerCase()}|${l.price?.amount}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const perDay = l.perDay || /\b(per|a|\/)\s*day\b|\bdaily\b/i.test(`${l.title} ${l.snippet}`);
    const total = perDay && trip.days ? l.price!.amount * trip.days : l.price!.amount;
    const row = baseRow(
      `car-ad-${slug(l.store)}-${rows.length}`,
      `${l.title.length > 60 ? l.title.slice(0, 58).replace(/\s+\S*$/, '') + '…' : l.title} (${l.store})`,
      fare(trip, l.store, {
        service: l.place ? `Advertiser in ${l.place}` : undefined,
        priceKind: 'from',
        perDay,
        sourceName: `Advert on ${l.store}`,
        sourceUrl: l.url,
        note: perDay ? undefined : 'The advert does not say whether this is per day: ask before you book'
      }),
      total,
      l.url,
      buyer
    );
    row.seller = l.seller;
    rows.push(row);
    if (rows.length >= 12) break;
  }
  return { rows, issue: issues.length && rows.length === 0 ? issues.join('; ') : undefined };
}

/** Every way Hunu has to hire a car at the trip's place. */
export async function searchRentals(trip: Trip, buyer: GeoLocation, signal?: AbortSignal): Promise<{ rows: VendorService[]; issue?: string }> {
  const links = rentalLinkRows(trip, buyer);
  if (!trip.to.ghana) return { rows: links };
  const ads = await classifiedRows(trip, buyer, signal);
  return { rows: [...ads.rows, ...links], issue: ads.issue };
}
