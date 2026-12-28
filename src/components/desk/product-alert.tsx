'use client';

import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useRef, useState, useTransition, type FormEvent } from 'react';
import { removeAlertRule, saveAlertRule } from '@/alerts/actions';
import type { Channel } from '@/alerts/channels';
import { ruleTypes, type AlertRule, type RuleType } from '@/alerts/rules';

type ProductAlertProps = {
  productId: string;
  rule: (AlertRule & { channel: Channel; isArmed: boolean }) | null;
  channels: Channel[];
  priceMinor: number | null;
  currency: string | null;
};

export function ProductAlert({ productId, rule, channels, priceMinor, currency }: ProductAlertProps) {
  const translate = useTranslations('panel.alert');
  const format = useFormatter();
  const locale = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const [type, setType] = useState<RuleType>(rule?.type ?? 'below');
  const [failure, setFailure] = useState<'invalid' | 'failed' | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const [isPending, startTransition] = useTransition();
  const hasPrice = priceMinor !== null && currency !== null;
  const needsPrice = type !== 'restock' && !hasPrice;

  const showMoney = (amountMinor: number | null, moneyCurrency: string | null) =>
    amountMinor === null || moneyCurrency === null
      ? ''
      : format.number(amountMinor / 100, { style: 'currency', currency: moneyCurrency, useGrouping: 'always' });

  function open() {
    setType(rule?.type ?? 'below');
    setFailure(null);
    setFormVersion((version) => version + 1);
    dialog.current?.showModal();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending || needsPrice) return;
    const form = new FormData(event.currentTarget);
    const value = type === 'restock' ? null : Number(form.get('value'));
    const channel = String(form.get('channel'));
    startTransition(async () => {
      try {
        const isSaved = await saveAlertRule(productId, { type, value, channel, locale });
        if (isSaved) dialog.current?.close();
        startTransition(() => setFailure(isSaved ? null : 'invalid'));
      } catch {
        startTransition(() => setFailure('failed'));
      }
    });
  }

  function remove() {
    startTransition(async () => {
      try {
        await removeAlertRule(productId);
        dialog.current?.close();
      } catch {
        startTransition(() => setFailure('failed'));
      }
    });
  }

  return (
    <div className="alert-section">
      <div className="section-head">
        <h3>{translate('title')}</h3>
        {(channels.length > 0 || rule) && (
          <button type="button" className="secondary" onClick={open}>
            {translate(rule ? 'edit' : 'add')}
          </button>
        )}
      </div>
      {rule ? (
        <>
          <dl className="settings">
            <div>
              <dt>{translate('condition')}</dt>
              <dd>
                {rule.type === 'below' && translate('below', { price: showMoney(rule.thresholdMinor, rule.currency) })}
                {rule.type === 'drop' &&
                  translate('drop', {
                    percent: rule.dropPercent ?? 0,
                    price: showMoney(rule.referencePriceMinor, rule.currency),
                  })}
                {rule.type === 'restock' && translate('restock')}
              </dd>
            </div>
            <div>
              <dt>{translate('channel')}</dt>
              <dd>{translate(`channels.${rule.channel}`)}</dd>
            </div>
          </dl>
          {!rule.isArmed && <p className="alert-note">{translate('met')}</p>}
        </>
      ) : (
        <p className="alert-note">{translate(channels.length > 0 ? 'none' : 'noChannels')}</p>
      )}
      <dialog ref={dialog} aria-labelledby="alert-title">
        <h1 id="alert-title">{translate('formTitle')}</h1>
        <form key={formVersion} onSubmit={submit}>
          <div className="field">
            <label htmlFor="alert-type">{translate('when')}</label>
            <select
              id="alert-type"
              value={type}
              autoFocus
              onChange={(event) => {
                setType(event.target.value as RuleType);
                setFailure(null);
              }}
            >
              {ruleTypes.map((ruleType) => (
                <option key={ruleType} value={ruleType}>
                  {translate(`types.${ruleType}`)}
                </option>
              ))}
            </select>
          </div>
          {type === 'below' && hasPrice && (
            <div className="field" key="below">
              <label htmlFor="alert-value">{translate('amount', { currency })}</label>
              <input
                id="alert-value"
                name="value"
                type="number"
                inputMode="decimal"
                min="0.01"
                max="10000000"
                step="0.01"
                required
                defaultValue={rule?.type === 'below' && rule.thresholdMinor !== null ? rule.thresholdMinor / 100 : ''}
              />
            </div>
          )}
          {type === 'drop' && hasPrice && (
            <div className="field" key="drop">
              <label htmlFor="alert-value">{translate('percent')}</label>
              <input
                id="alert-value"
                name="value"
                type="number"
                inputMode="numeric"
                min="1"
                max="99"
                required
                defaultValue={rule?.dropPercent ?? 10}
              />
            </div>
          )}
          {needsPrice && <p>{translate('needsPrice')}</p>}
          <div className="field">
            <label htmlFor="alert-channel">{translate('where')}</label>
            <select id="alert-channel" name="channel" defaultValue={rule?.channel}>
              {channels.map((channel) => (
                <option key={channel} value={channel}>
                  {translate(`channels.${channel}`)}
                </option>
              ))}
            </select>
          </div>
          <p className="field-failure empty" role="alert">
            {failure && translate(failure)}
          </p>
          <div className="form-actions">
            <button type="submit" className="primary" aria-disabled={isPending || needsPrice}>
              {translate('save')}
            </button>
            {rule && (
              <button type="button" className="secondary" disabled={isPending} onClick={remove}>
                {translate('remove')}
              </button>
            )}
            <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
              {translate('cancel')}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
