export type ShopState = { basePriceMinor: number; priceMinor: number; inStock: boolean };

const stockChangeChance = 0.25;

export function changeProduct(state: ShopState, random: () => number = Math.random): ShopState {
  if (!state.inStock) return { ...state, inStock: true };
  if (random() < stockChangeChance) return { ...state, inStock: false };

  const lowest = state.basePriceMinor * 0.6;
  const highest = state.basePriceMinor * 1.2;
  const change = 0.05 + random() * 0.15;
  const goesDown = state.priceMinor * (1 + change) > highest || random() < 0.6;
  const changed = state.priceMinor * (goesDown ? 1 - change : 1 + change);
  const priceMinor = changed < lowest ? state.basePriceMinor : Math.round(changed / 100) * 100;
  return { ...state, priceMinor };
}
