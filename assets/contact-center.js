import { Component } from '@theme/component';

/** Filter contact items independently within each Contact Center instance. */
class ContactCenter extends Component {
  #events;
  #category;
  #configuredDefault;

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
    const buttons = [...this.querySelectorAll('[data-contact-category]')];
    const defaultItem = [...this.querySelectorAll('[data-contact-item]')].find(item =>
      item.dataset.defaultSelected === 'true' && buttons.some(button => button.dataset.contactCategory === item.dataset.category)
    );
    const defaultCategory = defaultItem?.dataset.category;
    const defaultButton = buttons.find(button => button.dataset.contactCategory === defaultCategory) || buttons[0];
    // Apply changed editor defaults while preserving visitor selection on unrelated updates.
    const selected = this.#category === undefined || this.#configuredDefault !== defaultCategory
      ? defaultButton
      : buttons.find(button => button.dataset.contactCategory === this.#category) || defaultButton;
    this.#configuredDefault = defaultCategory;
    this.toggleAttribute('data-ready', buttons.length > 0);
    this.#select(selected?.dataset.contactCategory);
    this.addEventListener('shopify:block:select', event => {
      if (!(event.target instanceof Element)) return;
      const item = event.target.closest('[data-contact-item]');
      if (item && this.contains(item)) this.#select(item.dataset.category);
    }, { signal: this.#events.signal });
  }

  /** @param {Event} event - A native button click, including Enter and Space. */
  selectCategory(event) {
    const button = event.target instanceof Element ? event.target.closest('[data-contact-category]') : null;
    if (!(button instanceof HTMLButtonElement) || !this.contains(button)) return;
    this.#select(button.dataset.contactCategory);
  }

  #select(category) {
    this.#category = category;
    let visibleCount = 0;
    for (const button of this.querySelectorAll('[data-contact-category]')) {
      button.setAttribute('aria-pressed', String(button.dataset.contactCategory === category));
    }
    for (const item of this.querySelectorAll('[data-contact-item]')) {
      // No configured categories: retain all server-rendered information.
      item.hidden = category !== undefined && item.dataset.category !== category;
      if (!item.hidden) visibleCount++;
    }
    const empty = this.querySelector('[data-contact-empty]');
    if (empty instanceof HTMLElement) empty.hidden = visibleCount > 0;
  }
}

if (!customElements.get('contact-center-component')) {
  customElements.define('contact-center-component', ContactCenter);
}
