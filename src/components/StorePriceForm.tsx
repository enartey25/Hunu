import React, { useState } from 'react';
import { GeoLocation, ServiceCategory, VendorService } from '../engine/types';
import { SUPPORTED_CURRENCIES, SupportedCurrency } from '../engine/currency';
import { productQuoteToVendor } from '../engine/quote';
import { Scale } from 'lucide-react';

/** The product and the price on the tag: all it takes to compare a store's price. */
export const StorePriceForm: React.FC<{
  home: GeoLocation;
  currency: SupportedCurrency;
  category?: ServiceCategory;
  onCompare: (quote: VendorService) => void;
  /** Opens the full form, with the seller's place, phone and message. */
  onMoreDetail: () => void;
}> = ({ home, currency, category, onCompare, onMoreDetail }) => {
  const [product, setProduct] = useState('');
  const [price, setPrice] = useState('');
  // Follows the display currency until the buyer picks one.
  const [chosen, setChosen] = useState<SupportedCurrency | undefined>();
  const [store, setStore] = useState('');
  const [error, setError] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const quote = productQuoteToVendor({ product, amount: parseFloat(price), currency: chosen ?? currency, sellerName: store, category, location: home });
    if (!quote) {
      setError('Enter the product and a price above zero.');
      return;
    }
    onCompare(quote);
  };

  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-x-2 gap-y-2.5">
      <label className="col-span-full">
        <span className="label">Product, with its model</span>
        <input type="text" required placeholder="e.g. Samsung Galaxy A16 128GB" value={product} onChange={(e) => setProduct(e.target.value)} className="field" />
      </label>
      <label>
        <span className="label">Price at the store</span>
        <input
          type="number"
          required
          min="0.01"
          step="any"
          inputMode="decimal"
          placeholder="2100"
          value={price}
          onChange={(e) => {
            setPrice(e.target.value);
            setError('');
          }}
          className="field"
        />
      </label>
      <label>
        <span className="label">Currency</span>
        <select value={chosen ?? currency} onChange={(e) => setChosen(e.target.value as SupportedCurrency)} className="field">
          {(Object.keys(SUPPORTED_CURRENCIES) as SupportedCurrency[]).map((code) => (
            <option key={code} value={code}>
              {code} · {SUPPORTED_CURRENCIES[code].name}
            </option>
          ))}
        </select>
      </label>
      <label className="col-span-full">
        <span className="label">Store (optional)</span>
        <input type="text" placeholder="e.g. Melcom, or the shop at Circle" value={store} onChange={(e) => setStore(e.target.value)} className="field" />
      </label>
      {error && (
        <p className="col-span-full text-[13px]" role="alert">
          {error}
        </p>
      )}
      <div className="col-span-full flex flex-wrap items-center gap-1.5">
        <button type="submit" className="btn btn-ink">
          <Scale />
          Compare prices
        </button>
        <button type="button" onClick={onMoreDetail} className="btn">
          Add more detail
        </button>
      </div>
    </form>
  );
};
