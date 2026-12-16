import { parsePrice, priceOfferLines } from '../format';

export function PriceOffers({ price }: { price: number | null }) {
  if (price == null) return null;
  return (
    <div className="price-offers">
      {priceOfferLines(price).map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

export function PriceOffersFromInput({ value }: { value: string }) {
  const parsed = parsePrice(value);
  if (!parsed.ok || parsed.value == null) return null;
  return <PriceOffers price={parsed.value} />;
}
