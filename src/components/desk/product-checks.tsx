'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { changeCheckInterval, checkNow } from '@/products/actions';
import { IntervalSelect } from './interval-select';

type ProductChecksProps = {
  productId: string;
  url: string;
  shop: string;
  checkIntervalMinutes: number;
  lastCheckedAt: Date | null;
  nextCheckAt: Date;
  isReadOnly: boolean;
};

export function ProductChecks({
  productId,
  url,
  shop,
  checkIntervalMinutes,
  lastCheckedAt,
  nextCheckAt,
  isReadOnly,
}: ProductChecksProps) {
  const translate = useTranslations('panel.checks');
  const translateInterval = useTranslations('panel.intervals');
  const format = useFormatter();
  const [isPending, startTransition] = useTransition();
  const [outcome, setOutcome] = useState<'checked' | 'queued' | 'recent'>('checked');
  const showMoment = (moment: Date) =>
    format.dateTime(moment, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  function check() {
    if (isPending) return;
    startTransition(async () => {
      const result = await checkNow(productId);
      startTransition(() => setOutcome(result));
    });
  }

  return (
    <>
      <div className="section-head">
        <h3>{translate('title')}</h3>
        <button type="button" className="secondary" aria-disabled={isPending} onClick={check}>
          {translate(isPending ? 'checking' : 'now')}
        </button>
      </div>
      <p className="check-outcome" role="status">
        {outcome !== 'checked' && !isPending && translate(outcome)}
      </p>
      <dl className="settings">
        <div>
          <dt>{translate('shop')}</dt>
          <dd>
            <a href={url} target="_blank" rel="noreferrer">
              {shop}
            </a>
          </dd>
        </div>
        <div>
          <dt>
            {isReadOnly ? translate('interval') : <label htmlFor="check-interval">{translate('interval')}</label>}
          </dt>
          <dd>
            {isReadOnly ? (
              translateInterval(`${checkIntervalMinutes}`)
            ) : (
              <IntervalSelect
                key={checkIntervalMinutes}
                id="check-interval"
                defaultValue={checkIntervalMinutes}
                onChange={(event) => {
                  const minutes = Number(event.target.value);
                  startTransition(() => changeCheckInterval(productId, minutes));
                }}
              />
            )}
          </dd>
        </div>
        <div>
          <dt>{translate('last')}</dt>
          <dd>{lastCheckedAt ? showMoment(lastCheckedAt) : translate('never')}</dd>
        </div>
        <div>
          <dt>{translate('next')}</dt>
          <dd>{showMoment(nextCheckAt)}</dd>
        </div>
      </dl>
    </>
  );
}
