'use client';

import { useTranslations } from 'next-intl';
import { useRef, useTransition } from 'react';
import { useRouter } from '@/i18n/navigation';
import { removeProduct } from '@/products/actions';

export function RemoveProduct({ productId }: { productId: string }) {
  const translate = useTranslations('panel.remove');
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [isPending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      await removeProduct(productId);
      router.replace('/');
    });
  }

  return (
    <>
      <button type="button" className="secondary remove" onClick={() => dialog.current?.showModal()}>
        {translate('open')}
      </button>
      <dialog ref={dialog} aria-labelledby="remove-product-title" aria-describedby="remove-product-text">
        <h1 id="remove-product-title">{translate('title')}</h1>
        <p id="remove-product-text">{translate('text')}</p>
        <div className="form-actions">
          <button type="button" className="secondary" autoFocus onClick={() => dialog.current?.close()}>
            {translate('cancel')}
          </button>
          <button type="button" className="primary" disabled={isPending} onClick={remove}>
            {translate('confirm')}
          </button>
        </div>
      </dialog>
    </>
  );
}
