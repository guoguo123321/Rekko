import { ThemeEvents } from '@theme/events';
import { StandardEvents } from '@shopify/events';
import { getVariantCardSelection } from './variant-card-data.js';

class PurchaseTotal extends HTMLElement {
  #controller;
  #selection = 0;

  connectedCallback() {
    this.#controller?.abort();
    this.#controller = new AbortController();
    const scope = this.closest('.product-details') || this.closest('product-component');
    if (!scope) return;
    const options = { signal: this.#controller.signal };
    scope.addEventListener('bought-together:change', this.update, options);
    scope.addEventListener('variant-cards:change', this.update, options);
    scope.addEventListener(ThemeEvents.quantitySelectorUpdate, this.update, options);
    scope.addEventListener('change', this.update, options);
    scope.addEventListener(StandardEvents.productSelect, this.#selectProduct, options);
    this.update();
  }

  disconnectedCallback() {
    this.#controller?.abort();
    this.#selection++;
  }

  #selectProduct = async (event) => {
    if (event.target instanceof Element && event.target.closest('product-card')) return;
    const selection = ++this.#selection;
    try {
      const { detail } = await event.promise;
      if (!this.isConnected || selection !== this.#selection) return;
      const replacement = Array.from(detail?.html?.querySelectorAll('purchase-total') || [])
        .find((total) => total.dataset.blockId === this.dataset.blockId);
      if (!replacement) return;
      this.dataset.price = replacement.dataset.price;
      this.dataset.productId = replacement.dataset.productId;
      // Product form listeners apply the new quantity constraints in the same event.
      queueMicrotask(this.update);
    } catch (error) {
      if (error?.name !== 'AbortError') console.warn('[purchase-total] Unable to update price:', error);
    }
  };

  update = () => {
    const form = this.closest('product-form-component');
    const quantityInput = form?.querySelector('input[name="quantity"]');
    const quantity = Math.max(0, Number(quantityInput?.value) || Number(form?.dataset.quantityDefault) || 1);
    let total = (Number(this.dataset.price) || 0) * quantity;
    const scope = this.closest('.product-details') || this.closest('product-component');
    const selection = getVariantCardSelection(scope, this.dataset.productId);
    if (selection) total = selection.subtotal;
    for (const component of scope?.querySelectorAll('bought-together-component') || []) {
      if (component.dataset.productId === this.dataset.productId && typeof component.getSubtotal === 'function') {
        total += component.getSubtotal();
      }
    }
    const output = this.querySelector('[data-total]');
    if (output) {
      output.textContent = new Intl.NumberFormat(this.dataset.locale || document.documentElement.lang || 'en', {
        style: 'currency', currency: this.dataset.currency || 'USD',
      }).format(total / 100);
    }
  };
}

if (!customElements.get('purchase-total')) customElements.define('purchase-total', PurchaseTotal);
