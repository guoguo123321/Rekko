import { Component } from '@theme/component';
import { accessoryQuantity } from './bought-together-data.js';

class BoughtTogetherComponent extends Component {
  connectedCallback() {
    super.connectedCallback();
    this.querySelectorAll('[data-accessory]').forEach((row) => this.updateRow(row));
    this.updateStatus();
  }

  /** @param {Element} row */
  controls(row) {
    const select = row.querySelector('[data-variant]');
    const input = row.querySelector('[data-quantity]');
    if (!(select instanceof HTMLSelectElement) || !(input instanceof HTMLInputElement)) return;
    const option = select.selectedOptions[0];
    return { select, input, minimum: Number(option?.dataset.min) || 1, step: Number(option?.dataset.step) || 1, maximum: option?.disabled ? 0 : Number(option?.dataset.max ?? 0) };
  }

  /** @param {Element} row */
  updateRow(row) {
    const controls = this.controls(row);
    if (!controls) return;
    const { select, input, minimum, step, maximum } = controls;
    input.value = String(accessoryQuantity(input.value, minimum, step, maximum));
    input.max = String(maximum);
    input.disabled = maximum < minimum;
    const minus = row.querySelector('[data-adjust="-1"]');
    const plus = row.querySelector('[data-adjust="1"]');
    if (minus instanceof HTMLButtonElement) minus.disabled = Number(input.value) === 0;
    if (plus instanceof HTMLButtonElement) plus.disabled = maximum < minimum || (Number(input.value) > 0 && Number(input.value) + step > maximum);
    const price = row.querySelector('[data-price-display]');
    if (price) price.innerHTML = select.selectedOptions[0]?.dataset.price ?? '';
  }

  /** @param {Event} event */
  adjust(event) {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest('[data-adjust]');
    const row = button?.closest('[data-accessory]');
    if (!(button instanceof HTMLButtonElement) || !row) return;
    const controls = this.controls(row);
    if (!controls) return;
    const { input, minimum, step } = controls;
    const quantity = Number(input.value);
    input.value = String(button.dataset.adjust === '1' ? (quantity === 0 ? minimum : quantity + step) : (quantity <= minimum ? 0 : quantity - step));
    this.updateRow(row);
    this.updateStatus();
  }

  /** @param {Event} event */
  changeQuantity(event) {
    if (!(event.target instanceof Element)) return;
    const row = event.target.closest('[data-accessory]');
    if (row) this.updateRow(row);
    this.updateStatus();
  }

  /** @param {Event} event */
  changeVariant(event) { this.changeQuantity(event); }

  getSelectedItems() {
    const items = [];
    for (const row of this.querySelectorAll('[data-accessory]')) {
      const controls = this.controls(row);
      if (!controls) continue;
      const { input, select, minimum, step, maximum } = controls;
      const quantity = accessoryQuantity(input.value, minimum, step, maximum);
      if (quantity > 0) items.push({ variantId: select.value, quantity });
    }
    return items;
  }

  updateStatus() {
    this.dispatchEvent(new CustomEvent('bought-together:change', { bubbles: true }));
  }

  getSubtotal() {
    let total = 0;
    for (const row of this.querySelectorAll('[data-accessory]')) {
      const controls = this.controls(row);
      if (!controls) continue;
      const { select, input, minimum, step, maximum } = controls;
      total += (Number(select.selectedOptions[0]?.dataset.priceCents) || 0) * accessoryQuantity(input.value, minimum, step, maximum);
    }
    return total;
  }
}

if (!customElements.get('bought-together-component')) customElements.define('bought-together-component', BoughtTogetherComponent);
