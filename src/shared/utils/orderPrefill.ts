// A visitor configures the ordering page before signing in, so the chosen shape has to
// survive the trip through /login. sessionStorage is same-origin and per-tab, and the
// entry is dropped once the order draft is created.

export type OrderPrefill = {
  productId: string;
  config?: Record<string, string>;
  specId?: string;
  cycle?: string;
  quantity?: number;
  customFields?: Record<string, string>;
};

const keyOf = (productId: string) => `order-prefill:${productId}`;

export function readOrderPrefill(productId: string): OrderPrefill | undefined {
  try {
    const raw = window.sessionStorage.getItem(keyOf(productId));
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as OrderPrefill;
    return parsed && parsed.productId === productId ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function saveOrderPrefill(value: OrderPrefill): void {
  try {
    window.sessionStorage.setItem(keyOf(value.productId), JSON.stringify(value));
  } catch {
    /* storage disabled: the page still works, it just will not restore after sign-in */
  }
}

export function clearOrderPrefill(productId: string): void {
  try {
    window.sessionStorage.removeItem(keyOf(productId));
  } catch {
    /* ignore */
  }
}
