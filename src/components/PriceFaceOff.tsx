import React from 'react';
import { FaceOff, FaceOffOffer, productOf, shopOf } from '../engine/faceOff';
import { SupportedCurrency, formatCurrencyAmount } from '../engine/currency';
import { deliveryCharge, itemCostUSD } from '../engine/deliveryText';
import { resolveVendorSearchUrl } from '../engine/urlResolver';
import { withAffiliate } from '../engine/affiliate';
import { TrustBadge } from './TrustBadge';
import { ArrowRight, Loader2, Scale } from 'lucide-react';

const place = (o: FaceOffOffer) => {
  const v = o.result.vendor;
  if (o.where === 'abroad') return v.storeCountry ? `Abroad, ${v.storeCountry}` : 'Abroad';
  return o.result.breakdown.distanceKm !== undefined ? `${o.result.breakdown.distanceKm.toLocaleString()} km away` : v.storeCountry || v.location.country;
};

/** The price a buyer found in a store, side by side with the best offers Hunu found. */
export const PriceFaceOff: React.FC<{
  faceOff: FaceOff;
  searching: boolean;
  currency: SupportedCurrency;
  onCheckAnother: () => void;
  /** The stores could not be asked, so an empty comparison says nothing about the price. */
  searchFailed?: boolean;
}> = ({ faceOff, searching, currency, onCheckAnother, searchFailed = false }) => {
  const { mine, mineUSD, offers, best, toCheck, outcome, compared } = faceOff;
  const money = (usd: number) => formatCurrencyAmount(usd, currency, mineUSD < 20 ? 2 : 0);
  /** Said before a figure that rests on an estimated delivery charge. */
  const roughly = (o: FaceOffOffer) => (o.result.shippingEstimate.kind === 'range' ? 'about ' : '');
  const store = mine.vendor.seller?.name || 'Your store';

  if (searching) {
    return (
      <section className="band border-2 border-ink p-3 flex items-center gap-2 text-[13px]" role="status">
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        <span>Looking for a better price than {money(mineUSD)}, in your country and abroad</span>
      </section>
    );
  }

  const headline =
    outcome === 'switch'
      ? `${shopOf(best!)} has it for ${roughly(best!)}${money(best!.savingUSD)} less`
      : outcome === 'abroad'
      ? best!.deliveryKnown
        ? `${shopOf(best!)} has it for ${roughly(best!)}${money(best!.savingUSD)} less, from abroad`
        : `Cheaper abroad, but that is before delivery`
      : outcome === 'check'
      ? `${shopOf(toCheck!)} lists it for ${roughly(toCheck!)}${money(toCheck!.savingUSD)} less${toCheck!.deliveryKnown ? '' : ' before delivery'}, but check it first`
      : outcome === 'similar'
      ? 'Add the model to find a better deal'
      : searchFailed
      ? 'We could not reach the stores'
      : outcome === 'stay'
      ? `${store} has the best price we found`
      : 'Nothing to put beside it yet';
  const detail =
    searchFailed && (outcome === 'nothing' || outcome === 'stay')
      ? 'Your price is saved. Try again in a few minutes to compare it.'
      : outcome === 'nothing'
      ? 'No store Hunu asked lists this product with a price. Try a shorter name, or just the brand and model.'
      : outcome === 'similar'
      ? `“${mine.vendor.quotedProduct}” fits many products, so these may not be the same one. Compare again with the brand and model number.`
      : outcome === 'check'
      ? toCheck!.doubt === 'seller'
        ? 'This seller has a low trust score. See the item and test it before you pay.'
        : 'That is less than half your price. Make sure it is new, genuine and the same model before you pay.'
      : `${mine.vendor.quotedProduct} at ${money(mineUSD)}, against ${compared} priced ${compared === 1 ? 'offer' : 'offers'}. Check the model and condition match before you decide.`;

  const difference = (o: FaceOffOffer) =>
    o.verdict === 'same' ? 'About the same' : `${money(Math.abs(o.savingUSD))} ${o.savingUSD > 0 ? 'less' : 'more'} (${Math.abs(o.savingPercent)}%)`;

  const label = 'px-1.5 py-2 font-semibold text-mute bg-ground align-top text-left';
  const cell = 'px-1.5 py-2 border-l border-rule align-top';
  const own = `${cell} bg-sign-tint`;

  return (
    <section className="band border-2 border-ink overflow-hidden" aria-label="Your store price side by side">
      <div className="p-3 flex items-start gap-3">
        <span className="pic shrink-0">
          <Scale />
        </span>
        <div className="min-w-0 flex-1" role="status">
          <h2 className="font-semibold text-[16px] leading-tight">{headline}</h2>
          <p className="t-mute text-[13px] mt-0.5">{detail}</p>
        </div>
      </div>

      {offers.length > 0 && (
        <div className="overflow-x-auto border-t border-rule">
          <table className="w-full table-fixed text-left text-xs border-collapse break-words" style={{ minWidth: 84 + 124 * (offers.length + 1) }}>
            <thead>
              <tr className="border-b border-rule">
                <th scope="col" className={`${label} w-[84px]`}>
                  Where
                </th>
                <th scope="col" className={own}>
                  <span className="font-semibold text-ink block text-[13px] leading-tight">{store}</span>
                  <span className="text-mute font-normal">The price you found</span>
                </th>
                {offers.map((o) => (
                  <th scope="col" key={o.result.vendor.id} className={cell}>
                    <span className="font-semibold text-ink block text-[13px] leading-tight">{shopOf(o)}</span>
                    <span className="text-mute font-normal">{place(o)}</span>
                    {o === best && <span className="tag-sign block w-fit mt-1">{o.deliveryKnown ? 'Best deal' : 'Ask about delivery'}</span>}
                    {o.doubt && outcome !== 'similar' && <span className="font-semibold text-ink block mt-1">Check first</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              <tr>
                <th scope="row" className={label}>Listed as</th>
                <td className={own}>{mine.vendor.quotedProduct}</td>
                {offers.map((o) => (
                  <td key={o.result.vendor.id} className={cell}>{productOf(o)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={label}>Price</th>
                <td className={`${own} fig`}>{money(mineUSD)}</td>
                {offers.map((o) => (
                  <td key={o.result.vendor.id} className={`${cell} fig`}>{money(itemCostUSD(o.result))}</td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={label}>Delivery</th>
                <td className={own}>You collect</td>
                {offers.map((o) => (
                  <td key={o.result.vendor.id} className={cell}>
                    {o.deliveryKnown ? deliveryCharge(o.result, currency) : 'Not stated'}
                    {o.result.shippingEstimate.importChargesMayApply && <span className="block text-mute">Import charges may apply</span>}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={label}>You pay</th>
                <td className={`${own} fig text-base`}>{money(mineUSD)}</td>
                {offers.map((o) => (
                  <td key={o.result.vendor.id} className={cell}>
                    <span className="fig text-base">
                      {o.result.shippingEstimate.kind === 'range' ? 'About ' : ''}
                      {money(o.totalUSD)}
                    </span>
                    {!o.deliveryKnown && <span className="block text-mute">plus delivery</span>}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={label}>Against your price</th>
                <td className={own}>&ndash;</td>
                {offers.map((o) => (
                  <td key={o.result.vendor.id} className={`${cell} font-semibold ${o.verdict === 'cheaper' ? 'text-good' : 'text-ink'}`}>
                    {difference(o)}
                    {!o.deliveryKnown && <span className="block text-mute font-normal">before delivery</span>}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={label}>Trust</th>
                <td className={own}>You saw it yourself</td>
                {offers.map((o) => (
                  <td key={o.result.vendor.id} className={cell}>
                    <TrustBadge trust={o.result.trust} />
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={label}>
                  <span className="sr-only">Open the offer</span>
                </th>
                <td className={own} />
                {offers.map((o) => (
                  <td key={o.result.vendor.id} className={cell}>
                    {(o.result.vendor.exactOrderUrl || o.result.vendor.websiteUrl) && (
                      <a
                        href={withAffiliate(resolveVendorSearchUrl(o.result.vendor, mine.vendor.quotedProduct || ''))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`btn ${o === best ? 'btn-go' : ''} px-2!`}
                        aria-label={`Open the offer at ${shopOf(o)}`}
                      >
                        Open
                        <ArrowRight />
                      </a>
                    )}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <div className="p-3 border-t border-rule">
        <button type="button" onClick={onCheckAnother} className="btn">
          Compare another price
        </button>
      </div>
    </section>
  );
};
