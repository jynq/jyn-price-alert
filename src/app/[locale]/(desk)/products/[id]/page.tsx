import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Price } from '@/components/desk/price';
import { PriceChart } from '@/components/desk/price-chart';
import { ProductChecks } from '@/components/desk/product-checks';
import { ProductStatus } from '@/components/desk/product-status';
import { RemoveProduct } from '@/components/desk/remove-product';
import { dayMilliseconds, historyDays, listChanges, soldOutPeriods } from '@/products/history';
import { getProductDetails } from '@/products/queries';

export async function generateMetadata({ params }: PageProps<'/[locale]/products/[id]'>): Promise<Metadata> {
  const product = await getProductDetails((await params).id);
  return product ? { title: product.name } : {};
}

export default async function ProductPage({ params }: PageProps<'/[locale]/products/[id]'>) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  const [translate, format, product] = await Promise.all([
    getTranslations('panel'),
    getFormatter(),
    getProductDetails(id),
  ]);
  if (!product) notFound();

  const { history, now, prices, summary, currency } = product;
  const showMoney = (amountMinor: number, moneyCurrency: string) =>
    format.number(amountMinor / 100, { style: 'currency', currency: moneyCurrency, useGrouping: 'always' });
  const changes = listChanges(history, now - historyDays * dayMilliseconds);

  return (
    <main className="product" key={product.id}>
      <div>
        <h2>{product.name}</h2>
        <p className="product-shop">
          {product.shop}
          <ProductStatus status={product.status} />
        </p>
      </div>
      <div className="figures">
        <p className="figures-price">
          <Price amountMinor={product.priceMinor} currency={currency} type={product.priceType} />
        </p>
        <dl>
          <div>
            <dt>{translate('figures.lowest')}</dt>
            <dd>
              <Price amountMinor={summary.lowestMinor} currency={currency} />
            </dd>
          </div>
          <div>
            <dt>{translate('figures.average')}</dt>
            <dd>
              <Price amountMinor={summary.averageMinor} currency={currency} />
            </dd>
          </div>
          <div>
            <dt>{translate('figures.change')}</dt>
            <dd>
              {summary.change === null
                ? translate('price.none')
                : format.number(summary.change, {
                    style: 'percent',
                    maximumFractionDigits: 1,
                    signDisplay: 'exceptZero',
                  })}
            </dd>
          </div>
        </dl>
      </div>
      {product.failure && (
        <div className="notice">
          <strong>{translate('failure.title')}</strong>
          <p>{translate(`failure.${product.failure}`)}</p>
          {product.priceMinor !== null && currency && (
            <p>{translate('failure.lastPrice', { price: showMoney(product.priceMinor, currency) })}</p>
          )}
        </div>
      )}
      <PriceChart
        name={product.name}
        prices={prices}
        currency={currency}
        soldOut={soldOutPeriods(history, now)}
        now={now}
      />
      <div className="product-bottom">
        <section>
          <ProductChecks
            productId={product.id}
            url={product.url}
            shop={product.shop}
            checkIntervalMinutes={product.checkIntervalMinutes}
            lastCheckedAt={product.lastCheckedAt}
            nextCheckAt={product.nextCheckAt}
          />
          <RemoveProduct productId={product.id} />
        </section>
        <section>
          <h3>{translate('history.title')}</h3>
          {changes.length === 0 ? (
            <p className="empty">{translate('history.empty')}</p>
          ) : (
            <ol className="history" tabIndex={0} aria-label={translate('history.title')}>
              {changes.map((change) => (
                <li key={`${change.kind}-${change.at}`}>
                  <time dateTime={new Date(change.at).toISOString()}>
                    {format.dateTime(change.at, { day: 'numeric', month: 'short' })}
                  </time>
                  <span>
                    {change.kind === 'started' &&
                      translate('history.started', { price: showMoney(change.priceMinor, change.currency) })}
                    {(change.kind === 'dropped' || change.kind === 'rose') &&
                      translate(`history.${change.kind}`, {
                        before: showMoney(change.beforeMinor, change.currency),
                        after: showMoney(change.priceMinor, change.currency),
                      })}
                    {(change.kind === 'sold_out' || change.kind === 'restocked') && translate(`history.${change.kind}`)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </main>
  );
}
