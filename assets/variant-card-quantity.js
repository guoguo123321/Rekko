import { StandardEvents } from '@shopify/events';
import { getVariantCardSelection, variantCardQuantity } from './variant-card-data.js';

// Each concrete variant owns its quantity; the form submits all nonzero rows together.
class VariantCardQuantity extends HTMLElement {
  #controller;

  connectedCallback() {
    this.#controller?.abort();
    this.#controller = new AbortController();
    const options = { signal: this.#controller.signal };
    this.addEventListener('click', this.#adjust, options);
    this.addEventListener('change', this.#setQuantity, options);
    this.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && event.target.matches('[data-card-quantity]')) {
        event.preventDefault();
        this.#setQuantity(event);
      }
    }, options);
    this.closest('.product-details')?.addEventListener(StandardEvents.cartLinesUpdate, this.#afterCartUpdate, options);
    queueMicrotask(this.sync);
  }

  disconnectedCallback() {
    this.#controller?.abort();
  }

  #afterCartUpdate = async (event) => {
    try {
      const result = await event.promise;
      if (!this.isConnected) return;
      const items = result?.detail?.items;
      if (!Array.isArray(items)) return;
      const inCart = items.filter((item) => String(item.variant_id) === this.dataset.variantId)
        .reduce((sum, item) => sum + Number(item.quantity), 0);
      this.dataset.maximum = String(Math.max(0, Number(this.dataset.limit) - inCart));
      this.sync();
    } catch {
      // Keep the last known inventory constraints when a cart request fails.
    }
  };

  #adjust = (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-action]') : null;
    if (!button || button.disabled) return;
    event.preventDefault();
    const input = this.querySelector('[data-card-quantity]');
    const current = variantCardQuantity(this, input.value);
    const minimum = Number(this.dataset.minimum) || 1;
    const step = Number(this.dataset.step) || 1;
    input.value = String(button.dataset.action === 'minus'
      ? current <= minimum ? 0 : current - step
      : current === 0 ? minimum : current + step);
    this.sync();
  };

  #setQuantity = (event) => {
    // Do not treat edits as native variant picker selection changes.
    event.stopPropagation();
    if (event.target.matches('[data-card-quantity]')) this.sync();
  };

  sync = () => {
    if (!this.isConnected) return;
    const input = this.querySelector('[data-card-quantity]');
    if (!input) return;
    const minimum = Number(this.dataset.minimum) || 1;
    const maximum = Number(this.dataset.maximum) || 0;
    const step = Number(this.dataset.step) || 1;
    const value = variantCardQuantity(this, input.value);
    input.value = String(value);
    input.max = String(maximum);
    input.disabled = this.dataset.available === 'false' || maximum < minimum;
    this.querySelector('[data-action="minus"]').disabled = input.disabled || value === 0;
    this.querySelector('[data-action="plus"]').disabled = input.disabled || (value > 0 && value + step > maximum);

    const scope = this.closest('.product-details');
    const selection = getVariantCardSelection(scope, this.dataset.productId);
    if (selection) {
      for (const form of scope.querySelectorAll('product-form-component')) {
        if (form.dataset.productId !== this.dataset.productId) continue;
        for (const button of form.querySelectorAll('button[name="add"], .buy-buttons-block__buy-now')) {
          button.disabled = selection.items.length === 0;
          if (button.name === 'add' && this.dataset.addLabel) {
            const text = Array.from(button.childNodes).find((node) => node.nodeType === 3 && node.textContent.trim());
            if (text) text.textContent = this.dataset.addLabel;
          }
        }
      }
    }
    this.dispatchEvent(new CustomEvent('variant-cards:change', { bubbles: true }));
  };
}

if (!customElements.get('variant-card-quantity')) customElements.define('variant-card-quantity', VariantCardQuantity);
