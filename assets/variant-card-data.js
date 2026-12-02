import { accessoryQuantity } from './bought-together-data.js';

export function variantCardQuantity(card, value) {
  return accessoryQuantity(value, Number(card.dataset.minimum) || 1, Number(card.dataset.step) || 1,
    card.dataset.available === 'false' ? 0 : Number(card.dataset.maximum) || 0);
}

// null means the regular single-variant purchase flow; an empty items list means all quantities are zero.
export function getVariantCardSelection(scope, productId) {
  const cards = Array.from(scope?.querySelectorAll('variant-card-quantity[data-variant-id]') || [])
    .filter((card) => card.dataset.productId === productId);
  if (!cards.length) return null;
  const items = [];
  let subtotal = 0;
  for (const card of cards) {
    const quantity = variantCardQuantity(card, card.querySelector('[data-card-quantity]')?.value);
    if (!quantity) continue;
    items.push({ variantId: card.dataset.variantId, quantity });
    subtotal += quantity * (Number(card.dataset.price) || 0);
  }
  return { items, subtotal };
}
