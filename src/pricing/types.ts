export type Money = { amountMinor: number; currency: string };

export type PriceType = 'exact' | 'from' | 'coupon';

export type Availability = 'in_stock' | 'out_of_stock' | 'unknown';

export type ProductReading = {
  name: string;
  price: (Money & { type: PriceType }) | null;
  availability: Availability;
};

export type ReadingFailure =
  | 'unsupported_shop'
  | 'blocked'
  | 'rate_limited'
  | 'not_found'
  | 'shop_error'
  | 'timeout'
  | 'network_error'
  | 'structure_changed';

export type ReadingResult =
  | { status: 'ok'; product: ProductReading }
  | { status: ReadingFailure };
