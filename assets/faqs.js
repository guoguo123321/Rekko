import { Component } from '@theme/component';
import { ScrollReveal } from './joyo-scroll-reveal.js';

/** Filter FAQ disclosures independently within each FAQs instance. */
class Faqs extends Component {
  #events;
  #category;
  #reveal = new ScrollReveal();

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
    this.#reveal.destroy();
  }

  #initialize() {
    this.#events?.abort();
    this.#events = new AbortController();
    const buttons = [...this.querySelectorAll('[data-faq-category]')];
    const selected = buttons.find(button => button.dataset.faqCategory === this.#category) || buttons[0];
    const categories = this.querySelector('.faqs__categories');
    if (categories instanceof HTMLElement) categories.hidden = buttons.length === 0;
    this.#select(selected?.dataset.faqCategory);
    this.#reveal.connect(this, [this.querySelectorAll('.faqs__header, .faqs__categories, .faqs__row')], {
      duration: 600,
      rootMargin: '0px 0px 120px 0px',
    });
    this.addEventListener('shopify:block:select', event => {
      if (!(event.target instanceof Element)) return;
      const item = event.target.closest('[data-faq-item]');
      if (item && this.contains(item)) this.#select(item.dataset.category);
    }, { signal: this.#events.signal });
  }

  /** @param {Event} event - A native button click, including Enter and Space. */
  selectCategory(event) {
    const button = event.target instanceof Element ? event.target.closest('[data-faq-category]') : null;
    if (!(button instanceof HTMLButtonElement) || !this.contains(button)) return;
    this.#select(button.dataset.faqCategory);
  }

  #select(category) {
    this.#category = category;
    let visibleCount = 0;
    for (const button of this.querySelectorAll('[data-faq-category]')) {
      button.setAttribute('aria-pressed', String(button.dataset.faqCategory === category));
    }
    for (const item of this.querySelectorAll('[data-faq-item]')) {
      // No configured categories: retain all server-rendered information.
      item.hidden = category !== undefined && item.dataset.category !== category;
      if (!item.hidden) visibleCount++;
    }
    const empty = this.querySelector('[data-faq-empty]');
    if (empty instanceof HTMLElement) empty.hidden = visibleCount > 0;
  }
}

if (!customElements.get('faqs-component')) {
  customElements.define('faqs-component', Faqs);
}
