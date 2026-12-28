'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition, type FormEvent } from 'react';
import { useRouter } from '@/i18n/navigation';
import { addProduct, previewProduct, type PreviewResult } from '@/products/actions';
import { defaultCheckInterval } from '@/products/intervals';
import { IntervalSelect } from './interval-select';
import { Price } from './price';
import { ProductStatus } from './product-status';

export function AddProduct() {
  const translate = useTranslations();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const addressField = useRef<HTMLInputElement>(null);
  const [address, setAddress] = useState('');
  const [interval, setInterval] = useState<number>(defaultCheckInterval);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [isPending, startTransition] = useTransition();

  const product = preview?.status === 'ok' ? preview.product : null;
  const failure = preview && preview.status !== 'ok' ? preview.status : null;

  function clear() {
    setAddress('');
    setInterval(defaultCheckInterval);
    setPreview(null);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (isPending) return;
    startTransition(async () => {
      try {
        if (!product) {
          const result = await previewProduct(address);
          startTransition(() => setPreview(result));
          if (result.status !== 'ok') addressField.current?.focus();
          return;
        }
        const productId = await addProduct(address, interval);
        if (!productId) {
          startTransition(() => setPreview({ status: 'unsupported_shop' }));
          return;
        }
        dialog.current?.close();
        router.push(`/products/${productId}`);
      } catch {
        startTransition(() => setPreview({ status: 'network_error' }));
      }
    });
  }

  const action = product ? 'save' : 'preview';
  const pendingAction = product ? 'saving' : 'reading';

  return (
    <>
      <button type="button" className="primary" onClick={() => dialog.current?.showModal()}>
        {translate('desk.add.open')}
      </button>
      <dialog ref={dialog} aria-labelledby="add-product-title" onClose={clear}>
        <h1 id="add-product-title">{translate('desk.add.title')}</h1>
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="product-address">{translate('desk.add.link')}</label>
            <input
              ref={addressField}
              id="product-address"
              type="url"
              required
              autoFocus
              autoComplete="off"
              placeholder="https://"
              value={address}
              readOnly={isPending}
              aria-invalid={failure !== null}
              aria-describedby={failure ? 'product-address-failure' : 'product-address-hint'}
              onChange={(event) => {
                setAddress(event.target.value);
                setPreview(null);
              }}
            />
            {failure ? (
              <p id="product-address-failure" className="field-failure">
                {translate(`panel.failure.${failure}`)}
              </p>
            ) : (
              <p id="product-address-hint">{translate('desk.add.hint')}</p>
            )}
          </div>
          <div className="preview-region" aria-live="polite">
            {product && (
              <div className="preview">
                <p>{translate('desk.add.found')}</p>
                <strong>{product.name}</strong>
                <b>
                  {product.price ? (
                    <Price
                      amountMinor={product.price.amountMinor}
                      currency={product.price.currency}
                      type={product.price.type}
                    />
                  ) : (
                    translate('desk.add.noPrice')
                  )}
                </b>
                <ProductStatus status={product.availability} />
              </div>
            )}
          </div>
          <div className="field">
            <label htmlFor="product-interval">{translate('desk.add.interval')}</label>
            <IntervalSelect
              id="product-interval"
              value={interval}
              onChange={(event) => setInterval(Number(event.target.value))}
            />
          </div>
          <div className="form-actions">
            <button type="submit" className="primary" aria-disabled={isPending}>
              {translate(`desk.add.${isPending ? pendingAction : action}`)}
            </button>
            <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
              {translate('desk.add.cancel')}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
