'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import type { DeskProduct } from '@/products/queries';
import { Price } from './price';
import { ProductStatus } from './product-status';
import { Sparkline } from './sparkline';

const filters = {
  all: () => true,
  cheaper: (product: DeskProduct) => (product.summary.change ?? 0) < 0,
  soldOut: (product: DeskProduct) => product.status === 'out_of_stock',
  failed: (product: DeskProduct) => product.status === 'failed',
};

type Filter = keyof typeof filters;

const filterNames = Object.keys(filters) as Filter[];

export function ProductList({ products, now }: { products: DeskProduct[]; now: number }) {
  const translate = useTranslations('desk');
  const format = useFormatter();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  if (products.length === 0) return <p className="empty">{translate('noProducts')}</p>;

  const searched = query.trim().toLowerCase();
  const visibleProducts = products.filter(
    (product) => filters[filter](product) && `${product.name} ${product.shop}`.toLowerCase().includes(searched),
  );

  return (
    <>
      <input
        type="search"
        value={query}
        placeholder={translate('search')}
        aria-label={translate('search')}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="choices" role="group" aria-label={translate('products')}>
        {filterNames.map((name) => (
          <button key={name} type="button" aria-pressed={name === filter} onClick={() => setFilter(name)}>
            {translate(`filters.${name}`)}
          </button>
        ))}
      </div>
      <nav aria-label={translate('products')}>
        <ul className="product-list">
          {visibleProducts.map((product) => {
            const href = `/products/${product.id}`;
            return (
              <li key={product.id}>
                <Link href={href} aria-current={pathname === href ? 'page' : undefined}>
                  <strong>{product.name}</strong>
                  <b>
                    <Price amountMinor={product.priceMinor} currency={product.currency} type={product.priceType} />
                  </b>
                  <Sparkline prices={product.prices} now={now} />
                  {product.status === 'in_stock' && product.summary.change !== null ? (
                    <small>
                      {format.number(product.summary.change, {
                        style: 'percent',
                        maximumFractionDigits: 1,
                        signDisplay: 'exceptZero',
                      })}
                    </small>
                  ) : (
                    <ProductStatus status={product.status} />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <p className="empty" role="status">
        {visibleProducts.length === 0 && translate('noMatches')}
      </p>
    </>
  );
}
