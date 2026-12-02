import { Component } from '@theme/component';
import '@theme/product-form';

/**
 * Native scrolling cross-sells; cart submission and rendering belong to the theme.
 * @extends {Component<{list: HTMLUListElement, previous?: HTMLButtonElement, next?: HTMLButtonElement}>}
 */
class CartDrawerRecommendations extends Component {
  requiredRefs = ['list'];
  #resizeObserver = new ResizeObserver(() => this.#updateControls());

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener('scroll', this.#updateControls, true);
    this.#resizeObserver.observe(this.refs.list);
    this.#updateControls();
  }

  updatedCallback() {
    super.updatedCallback();
    this.#resizeObserver.disconnect();
    this.#resizeObserver.observe(this.refs.list);
    this.#updateControls();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('scroll', this.#updateControls, true);
    this.#resizeObserver.disconnect();
  }

  previous() { this.#scroll(-1); }
  next() { this.#scroll(1); }

  /** @param {number} direction */
  #scroll(direction) {
    const list = this.refs.list;
    const card = list.firstElementChild;
    if (!card) return;
    const rtl = getComputedStyle(list).direction === 'rtl';
    const distance = card.getBoundingClientRect().width + parseFloat(getComputedStyle(list).columnGap || '0');
    list.scrollBy({
      left: distance * direction * (rtl ? -1 : 1),
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  #updateControls = () => {
    const { list, previous, next } = this.refs;
    const position = Math.abs(list.scrollLeft);
    if (previous) previous.disabled = position <= 1;
    if (next) next.disabled = position >= list.scrollWidth - list.clientWidth - 1;
  };
}

if (!customElements.get('cart-drawer-recommendations')) {
  customElements.define('cart-drawer-recommendations', CartDrawerRecommendations);
}
