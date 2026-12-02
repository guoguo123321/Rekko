import { Component } from '@theme/component';

/** Filters each Download Center grid without changing its configured item order. */
class DownloadCenter extends Component {
  #events;
  #category;

  connectedCallback() {
    super.connectedCallback();
    this.#initialize();
  }

  updatedCallback() {
    super.updatedCallback();
    this.#initialize();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#events?.abort();
  }

  #initialize() {
    this.#events?.abort();
    this.#events = new AbortController();
    const buttons = [...this.querySelectorAll('[data-download-category]')];
    const selected = buttons.find(button => button.dataset.downloadCategory === this.#category) || buttons[0];
    const navigation = this.querySelector('[data-download-categories]');
    if (navigation instanceof HTMLElement) navigation.hidden = buttons.length === 0;
    this.#select(selected?.dataset.downloadCategory);
    this.addEventListener('shopify:block:select', event => {
      if (!(event.target instanceof Element)) return;
      const item = event.target.closest('[data-download-item]');
      if (item && this.contains(item)) this.#select(item.dataset.category);
    }, { signal: this.#events.signal });
  }

  /** @param {Event} event - Native button activation, including Enter and Space. */
  selectCategory(event) {
    const target = event.composedPath?.()[0] ?? event.target;
    const button = target instanceof Element ? target.closest('[data-download-category]') : null;
    if (!(button instanceof HTMLButtonElement) || !this.contains(button)) return;
    this.#select(button.dataset.downloadCategory);
  }

  #select(category) {
    this.#category = category;
    let visibleCount = 0;
    for (const button of this.querySelectorAll('[data-download-category]')) {
      button.setAttribute('aria-pressed', String(button.dataset.downloadCategory === category));
    }
    for (const item of this.querySelectorAll('[data-download-item]')) {
      // With no configured categories all cards remain available.
      item.hidden = category !== undefined && item.dataset.category !== category;
      if (!item.hidden) visibleCount++;
    }
    const empty = this.querySelector('[data-download-empty]');
    if (empty instanceof HTMLElement) empty.hidden = visibleCount > 0;
  }
}

if (!customElements.get('download-center-component')) {
  customElements.define('download-center-component', DownloadCenter);
}
