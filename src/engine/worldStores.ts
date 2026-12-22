/**
 * More stores, in Ghana, Europe and Asia, each read from its own search results.
 *
 * Every one was checked on 2026-12-22 from a Ghanaian connection and answered a plain
 * request that names Hunu, with no key, login or challenge. The parsers are pure, so they
 * are tested offline. A layout change makes a parser return nothing, never a wrong price.
 */
import type { StoreListing, StoreSource } from './storeSources';
import { Json, hostOf, makePrice, markdown, parseJson, sliceJsonArray } from './listingHelpers';
import { htmlToText } from './text';

const enc = encodeURIComponent;

/** Fills in what every listing of one store shares, and drops rows with no title or link. */
function collect(rows: (Omit<StoreListing, 'domain' | 'store' | 'rank' | 'snippet'> & { snippet?: string })[], origin: string, store: string): StoreListing[] {
  return rows
    .filter((r) => r.title && r.url)
    .map((r, rank) => ({ ...r, snippet: r.snippet || '', domain: hostOf(origin), store, rank }));
}

const stars = (rating: unknown, count: unknown): Pick<StoreListing, 'rating' | 'reviewsCount'> => {
  const r = Number(rating);
  const n = Number(count);
  return r > 0 && r <= 5 && n > 0 ? { rating: Math.round(r * 10) / 10, reviewsCount: n } : {};
};

/** A price written "£1,699.00". A range ("£20 - £35") is its lowest price. */
const poundPrice = (text: string) => makePrice(text.match(/£\s?([\d,]+(?:\.\d{1,2})?)/)?.[1], 'GBP');

// --- Ghana --------------------------------------------------------------------------------

/** WooCommerce's public Store API. Amounts are whole numbers of the currency's minor unit. */
export function parseWooStoreApi(text: string, origin: string, store: string): StoreListing[] {
  const products = parseJson(text);
  if (!Array.isArray(products)) return [];
  return collect(
    products.map((p: Json) => {
      const unit = 10 ** Number(p.prices?.currency_minor_unit ?? 2);
      const code = String(p.prices?.currency_code || '');
      const price = makePrice(Number(p.prices?.price) / unit, code);
      return {
        title: htmlToText(String(p.name || '')),
        url: String(p.permalink || ''),
        price,
        ...markdown(price, makePrice(Number(p.prices?.regular_price) / unit, code)),
        ...stars(p.average_rating, p.review_count),
        availability: p.is_in_stock === true ? ('in_stock' as const) : p.is_in_stock === false ? ('out_of_stock' as const) : undefined,
        snippet: htmlToText(String(p.short_description || '')).slice(0, 220)
      };
    }),
    origin,
    store
  );
}

/** Electroland Ghana: WooCommerce result cards. A sale card gives the old price, then the new one. */
export function parseElectroland(html: string): StoreListing[] {
  const cards = html.split(/<(?:li|div|section)[^>]*class="[^"]*\btype-product\b/).slice(1);
  return collect(
    cards.map((card) => {
      const link = card.match(/<h2 class="egl-title">\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
      const priceBlock = card.match(/<span class="egl-price">([\s\S]*?)<div class="egl-cta"/)?.[1] || '';
      const amounts = [...htmlToText(priceBlock).matchAll(/₵\s*([\d,]+(?:\.\d+)?)/g)].map((m) => makePrice(m[1], 'GHS'));
      const price = /<ins/.test(priceBlock) ? amounts[1] ?? amounts[0] : amounts[0];
      const state = card.slice(0, 400);
      return {
        title: htmlToText(link?.[2] || ''),
        url: link?.[1] || '',
        price,
        ...markdown(price, /<del/.test(priceBlock) ? amounts[0] : undefined),
        availability: /\boutofstock\b/.test(state) ? ('out_of_stock' as const) : /\binstock\b/.test(state) ? ('in_stock' as const) : undefined
      };
    }),
    'https://electrolandgh.com',
    'Electroland Ghana'
  );
}

// --- Europe ------------------------------------------------------------------------------

/** IKEA's search service. */
export function parseIkea(text: string): StoreListing[] {
  const items: Json[] = parseJson(text)?.searchResultPage?.products?.main?.items || [];
  return collect(
    items
      .map((i) => i?.product)
      .filter(Boolean)
      .map((p: Json) => ({
        title: [`IKEA ${p.name}`, p.typeName, p.itemMeasureReferenceText].filter(Boolean).join(' '),
        url: String(p.pipUrl || ''),
        price: makePrice(p.salesPrice?.numeral, String(p.salesPrice?.currencyCode || '')),
        ...stars(p.ratingValue, p.ratingCount),
        brand: 'IKEA'
      })),
    'https://www.ikea.com',
    'IKEA UK'
  );
}

/** ASOS's product search. */
export function parseAsos(text: string): StoreListing[] {
  const products: Json[] = parseJson(text)?.products || [];
  return collect(
    products.map((p) => {
      const code = String(p.price?.currency || '');
      const price = makePrice(p.price?.current?.value, code);
      return {
        title: String(p.name || ''),
        url: p.url ? `https://www.asos.com/${String(p.url).replace(/#.*$/, '')}` : '',
        price,
        ...markdown(price, makePrice(p.price?.previous?.value, code)),
        brand: typeof p.brandName === 'string' ? p.brandName : undefined
      };
    }),
    'https://www.asos.com',
    'ASOS'
  );
}

/** Zalando UK: one <article> per product. */
export function parseZalando(html: string): StoreListing[] {
  return collect(
    html
      .split('<article')
      .slice(1)
      .map((card) => {
        const block = card.split('</article>')[0];
        const names = [...(block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] || '').matchAll(/<span[^>]*>([^<]*)<\/span>/g)].map((m) => htmlToText(m[1]));
        const section = htmlToText(block.match(/<section[^>]*>([\s\S]*?)<\/section>/)?.[1] || '');
        return {
          title: names.join(' '),
          url: (block.match(/href="(https:\/\/www\.zalando\.co\.uk\/[^"]+\.html)/)?.[1] || ''),
          price: poundPrice(section),
          brand: names[0]
        };
      }),
    'https://www.zalando.co.uk',
    'Zalando UK'
  );
}

/** John Lewis: result cards. Sponsored cards are dropped. */
export function parseJohnLewis(html: string): StoreListing[] {
  return collect(
    html
      .split('data-testid="product-card-layout"')
      .slice(1)
      .filter((card) => !card.includes('data-testid="sponsored-product-tag"'))
      .map((card) => {
        const spans = [...(card.match(/<h2[^>]*data-testid="product-title"[^>]*>([\s\S]*?)<\/h2>/)?.[1] || '').replace(/<!--[\s\S]*?-->/g, '').matchAll(/<span[^>]*>([^<]*)<\/span>/g)].map((m) => htmlToText(m[1]));
        return {
          title: spans.join(' '),
          url: (card.match(/href="(https:\/\/www\.johnlewis\.com\/[^"#?]+)/)?.[1] || ''),
          price: poundPrice(htmlToText(card.match(/data-testid="product-card-price-now"[^>]*>([^<]*)/)?.[1] || '')),
          brand: spans.length > 1 ? spans[0] : undefined
        };
      }),
    'https://www.johnlewis.com',
    'John Lewis'
  );
}

/** Scan Computers UK: each result carries its name and price as attributes. */
export function parseScan(html: string): StoreListing[] {
  return collect(
    html
      .split('<li class="product"')
      .slice(1)
      .map((card) => {
        const tag = card.slice(0, card.indexOf('>'));
        const path = card.match(/href="(\/products\/[^"#?]+)"/)?.[1];
        return {
          title: htmlToText(tag.match(/data-description="([^"]*)"/)?.[1] || ''),
          url: path ? `https://www.scan.co.uk${path}` : '',
          price: makePrice(tag.match(/data-price="([\d.]+)"/)?.[1], 'GBP'),
          ...stars(card.match(/Rated ([\d.]+) out of 5/)?.[1], card.match(/Rated [\d.]+ out of 5 by (\d+)/)?.[1]),
          brand: htmlToText(tag.match(/data-manufacturer="([^"]*)"/)?.[1] || '') || undefined
        };
      }),
    'https://www.scan.co.uk',
    'Scan UK'
  );
}

/** Thomann (Germany): the page carries its article list as JSON. */
export function parseThomann(html: string): StoreListing[] {
  const articles: Json[] = parseJson(sliceJsonArray(html.slice(Math.max(0, html.search(/"articles":\[\{"id":\d+,"number"/))), '"articles":[')) || [];
  return collect(
    articles.map((a) => ({
      title: [a.manufacturer, a.model].filter(Boolean).join(' '),
      url: a.relativeLink ? `https://www.thomann.de/gb/${String(a.relativeLink).replace(/\?.*$/, '')}` : '',
      price: makePrice(a.price?.primary?.rawPrice, String(a.price?.primary?.currency?.key || '')),
      brand: typeof a.manufacturer === 'string' ? a.manufacturer : undefined
    })),
    'https://www.thomann.de',
    'Thomann'
  );
}

/** LDLC (France): result cards, priced "119€95". */
export function parseLdlc(html: string): StoreListing[] {
  return collect(
    html
      .split('class="pdt-item"')
      .slice(1)
      .map((card) => {
        const link = card.match(/<h3[^>]*>\s*<a href="(\/en\/product\/[^"#]+)"[^>]*>([\s\S]*?)<\/a>/);
        // A reduced item shows its old price first; the new one is marked.
        const priceBlock = card.match(/<div class="new-price">([\s\S]*?)<\/div>/)?.[1] || card.match(/<div class="price">\s*<div class="price">([\s\S]*?)<\/div>/)?.[1] || '';
        const m = htmlToText(priceBlock).replace(/[\s,\u00a0\u202f]/g, '').match(/^(\d+)€(\d{2})?/);
        return {
          title: htmlToText(link?.[2] || ''),
          url: link ? `https://www.ldlc.com${link[1]}` : '',
          price: m ? makePrice(`${m[1]}.${m[2] || '00'}`, 'EUR') : undefined,
          availability: /data-stock-web="1"/.test(card) ? ('in_stock' as const) : undefined
        };
      }),
    'https://www.ldlc.com',
    'LDLC'
  );
}

// --- Asia and the Gulf ---------------------------------------------------------------------

/** Daraz (South Asia): the catalogue answers with JSON when asked. */
export function parseDaraz(text: string, origin: string, store: string, currency: string): StoreListing[] {
  const items: Json[] = parseJson(text)?.mods?.listItems || [];
  return collect(
    items.map((i) => {
      const price = makePrice(i.price, currency);
      return {
        title: String(i.name || ''),
        url: i.itemUrl ? `https:${String(i.itemUrl).replace(/^https?:/, '').replace(/\?.*$/, '')}` : '',
        price,
        ...markdown(price, makePrice(i.originalPrice, currency)),
        ...stars(i.ratingScore, i.review),
        availability: i.inStock === true ? ('in_stock' as const) : i.inStock === false ? ('out_of_stock' as const) : undefined,
        brand: typeof i.brandName === 'string' && !/^no brand$/i.test(i.brandName) ? i.brandName : undefined,
        seller: i.sellerName ? { name: String(i.sellerName) } : undefined
      };
    }),
    origin,
    store
  );
}

/** Rakuten Ichiba (Japan): the results published as schema.org data. */
export function parseRakuten(html: string): StoreListing[] {
  const list = [...html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((m) => parseJson(m[1])).find((j) => Array.isArray(j?.itemListElement));
  return collect(
    ((list?.itemListElement as Json[]) || [])
      .map((e) => e?.item)
      .filter(Boolean)
      .map((p: Json) => ({
        title: String(p.name || ''),
        url: String(p.url || '').replace(/\?.*$/, ''),
        price: makePrice(p.offers?.price, String(p.offers?.priceCurrency || '')),
        ...stars(p.aggregateRating?.ratingValue, p.aggregateRating?.reviewCount)
      })),
    'https://www.rakuten.co.jp',
    'Rakuten Japan'
  );
}

/** DHgate (China): the page's own data. Paid positions are dropped; a price range is its lowest price. */
export function parseDhgate(html: string): StoreListing[] {
  const data = parseJson(html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1]);
  const products: Json[] = data?.props?.pageProps?.data?.totalProducts || [];
  return collect(
    products
      .filter((p) => String(p.isAd) !== '1')
      .map((p) => {
        const minimum = parseInt(String(p.minOrderNum), 10);
        return {
          title: htmlToText(String(p.productname || '')),
          url: String(p.productDetailUrl || '').replace(/[?#].*$/, ''),
          price: makePrice(String(p.price || '').match(/US\s?\$\s?([\d,.]*\d)/)?.[1], 'USD'),
          snippet: minimum > 1 ? `Sold in lots: smallest order ${minimum}` : ''
        };
      }),
    'https://www.dhgate.com',
    'DHgate'
  );
}

/** noon (UAE): the product objects in the page's script. A null sale price means the full price applies. */
export function parseNoon(html: string): StoreListing[] {
  const rows: Parameters<typeof collect>[0] = [];
  const seen = new Set<string>();
  // Each product starts with its offer code; nothing is read across into the next one.
  for (const block of html.split(/\{offer_code:"/).slice(1)) {
    const text = (key: string) => {
      const m = block.match(new RegExp(`(?:^|,)${key}:("(?:[^"\\\\]|\\\\.)*")`));
      return m ? (parseJson(m[1]) as string | undefined) : undefined;
    };
    const sku = text('sku_config') || text('sku');
    const name = text('name');
    const slug = text('url');
    const prices = block.match(/,price:([\d.]+),sale_price:([\d.]+|null)/);
    if (!sku || !name || !slug || !prices || seen.has(sku)) continue;
    seen.add(sku);
    const brand = text('brand');
    const full = makePrice(prices[1], 'AED');
    const price = prices[2] === 'null' ? full : makePrice(prices[2], 'AED');
    rows.push({
      title: brand && !name.toLowerCase().startsWith(brand.toLowerCase()) ? `${brand} ${name}` : name,
      url: `https://www.noon.com/uae-en/${slug}/${sku}/p/`,
      price,
      ...markdown(price, full),
      brand
    });
  }
  return collect(rows, 'https://www.noon.com', 'noon UAE');
}

// --- The stores ----------------------------------------------------------------------------

function daraz(id: string, name: string, origin: string, basedIn: string, currency: string): StoreSource {
  return {
    id,
    name,
    region: 'asia',
    basedIn,
    slow: true,
    searchPage: (q) => `${origin}/catalog/?q=${enc(q)}`,
    endpoint: (q) => `${origin}/catalog/?ajax=true&q=${enc(q)}`,
    parse: (text) => parseDaraz(text, origin, name, currency)
  };
}

/** A store whose results page is also what is read. */
function page(source: Omit<StoreSource, 'endpoint'>): StoreSource {
  return { slow: true, ...source, endpoint: source.searchPage };
}

export const WORLD_STORES: StoreSource[] = [
  // Ghana
  page({
    id: 'electroland',
    name: 'Electroland Ghana',
    country: 'Ghana',
    topics: ['electronics'],
    searchPage: (q) => `https://electrolandgh.com/?s=${enc(q)}&post_type=product`,
    parse: parseElectroland
  }),
  {
    id: 'nallem',
    name: 'Nallem Clothing',
    country: 'Ghana',
    topics: ['fashion'],
    searchPage: (q) => `https://nallemstore.com/?s=${enc(q)}&post_type=product`,
    endpoint: (q) => `https://nallemstore.com/wp-json/wc/store/v1/products?search=${enc(q)}&per_page=8`,
    parse: (text) => parseWooStoreApi(text, 'https://nallemstore.com', 'Nallem Clothing')
  },
  // Europe
  page({ id: 'johnlewis', name: 'John Lewis', region: 'europe', basedIn: 'United Kingdom', topics: ['electronics', 'fashion', 'home'], searchPage: (q) => `https://www.johnlewis.com/search?search-term=${enc(q)}`, parse: parseJohnLewis }),
  page({ id: 'scan', name: 'Scan UK', region: 'europe', basedIn: 'United Kingdom', topics: ['electronics'], searchPage: (q) => `https://www.scan.co.uk/search?q=${enc(q)}`, parse: parseScan }),
  page({ id: 'ldlc', name: 'LDLC', region: 'europe', basedIn: 'France', topics: ['electronics'], searchPage: (q) => `https://www.ldlc.com/en/search/${enc(q)}/`, parse: parseLdlc }),
  page({ id: 'thomann', name: 'Thomann', region: 'europe', basedIn: 'Germany', topics: ['music'], searchPage: (q) => `https://www.thomann.de/gb/search_dir.html?sw=${enc(q)}`, parse: parseThomann }),
  {
    id: 'ikea',
    name: 'IKEA UK',
    region: 'europe',
    basedIn: 'United Kingdom',
    topics: ['home'],
    searchPage: (q) => `https://www.ikea.com/gb/en/search/?q=${enc(q)}`,
    endpoint: (q) => `https://sik.search.blue.cdtapps.com/gb/en/search-result-page?q=${enc(q)}&size=8&types=PRODUCT`,
    parse: parseIkea
  },
  {
    id: 'asos',
    name: 'ASOS',
    region: 'europe',
    basedIn: 'United Kingdom',
    topics: ['fashion'],
    searchPage: (q) => `https://www.asos.com/search/?q=${enc(q)}`,
    endpoint: (q) => `https://www.asos.com/api/product/search/v2/?q=${enc(q)}&store=COM&lang=en-GB&currency=GBP&sizeSchema=UK&offset=0&limit=8&country=GB`,
    parse: parseAsos
  },
  page({ id: 'zalando', name: 'Zalando UK', region: 'europe', basedIn: 'United Kingdom', topics: ['fashion', 'sport'], searchPage: (q) => `https://www.zalando.co.uk/catalog/?q=${enc(q)}`, parse: parseZalando }),
  // Asia and the Gulf
  page({ id: 'dhgate', name: 'DHgate', region: 'asia', basedIn: 'China', searchPage: (q) => `https://www.dhgate.com/wholesale/search.do?searchkey=${enc(q)}`, parse: parseDhgate }),
  page({ id: 'rakuten', name: 'Rakuten Japan', region: 'asia', basedIn: 'Japan', searchPage: (q) => `https://search.rakuten.co.jp/search/mall/${enc(q)}/`, parse: parseRakuten }),
  page({ id: 'noon', name: 'noon UAE', region: 'asia', basedIn: 'United Arab Emirates', searchPage: (q) => `https://www.noon.com/uae-en/search/?q=${enc(q)}`, parse: parseNoon }),
  daraz('daraz-pk', 'Daraz Pakistan', 'https://www.daraz.pk', 'Pakistan', 'PKR'),
  daraz('daraz-bd', 'Daraz Bangladesh', 'https://www.daraz.com.bd', 'Bangladesh', 'BDT')
];
