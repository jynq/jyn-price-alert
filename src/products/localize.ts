import { getTranslations } from 'next-intl/server';
import { shopSlugOf } from '@/shop/products';

export async function getProductLocalizer() {
  const translate = await getTranslations('shop');
  return <Product extends { url: string; name: string; shop: string }>(product: Product): Product => {
    const slug = shopSlugOf(product.url);
    return slug ? { ...product, name: translate(`products.${slug}`), shop: translate('name') } : product;
  };
}
