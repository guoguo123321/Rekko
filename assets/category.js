import { Component } from '@theme/component';
import './swiper.js';
import { ScrollReveal } from './joyo-scroll-reveal.js';

/** Collection tabs share one pair of arrows; only the visible panel owns a Swiper. */
class Category extends Component {
  #swiper;
  #events;
  #activeId;
  #reveal = new ScrollReveal();

  connectedCallback() {
    super.connectedCallback();
    this.#initialize();
  }

  updatedCallback() {
    super.updatedCallback();
    this.#destroy();
    this.#initialize();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#destroy();
  }

  #initialize() {
    this.#events = new AbortController();
    const { signal } = this.#events;
    const tabs = [...this.querySelectorAll('[data-category-tab]')];
    const tabList = this.querySelector('[data-category-tabs]');
    tabList?.setAttribute('role', 'tablist');
    for (const tab of tabs) {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', tab.hash.slice(1));
    }
    this.#activate(tabs.find((tab) => tab.id === this.#activeId) || tabs[0]);
    this.#reveal.connect(this, [
      this.querySelectorAll('.category__header'),
      this.querySelectorAll('.category__navigation'),
      this.querySelectorAll('.category__panel:not([hidden]) .category__card'),
    ]);
    tabList?.addEventListener('click', (event) => {
      const tab = event.target instanceof Element ? event.target.closest('[data-category-tab]') : null;
      if (!(tab instanceof HTMLAnchorElement)) return;
      event.preventDefault();
      this.#activate(tab);
    }, { signal });
    tabList?.addEventListener('keydown', (event) => {
      if (!(event instanceof KeyboardEvent) || !tabs.includes(event.target)) return;
      const index = tabs.indexOf(event.target);
      const rtl = getComputedStyle(this).direction === 'rtl';
      let next;
      if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else if (event.key === 'ArrowRight') next = (index + (rtl ? -1 : 1) + tabs.length) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (index + (rtl ? 1 : -1) + tabs.length) % tabs.length;
      if (next === undefined) return;
      event.preventDefault();
      this.#activate(tabs[next]);
      tabs[next].focus();
    }, { signal });
    this.addEventListener('focusin', (event) => {
      if (event.target instanceof Element && event.target.closest('[data-category-viewport]')) this.#swiper?.keyboard.enable();
      else this.#swiper?.keyboard.disable();
    }, { signal });
    this.addEventListener('focusout', (event) => {
      if (!(event.relatedTarget instanceof Node) || !this.contains(event.relatedTarget)) this.#swiper?.keyboard.disable();
    }, { signal });
    // A card's blocks repeat in every collection. Reveal the selected occurrence in the editor.
    this.addEventListener('shopify:block:select', (event) => {
      if (!(event.target instanceof Element)) return;
      const panel = event.target.closest('[data-category-panel]');
      const tab = tabs.find((item) => item.hash.slice(1) === panel?.id);
      if (tab && tab.id !== this.#activeId) this.#activate(tab);
      const slide = event.target.closest('.category__slide');
      const index = this.#swiper ? [...this.#swiper.slides].indexOf(slide) : -1;
      if (this.#swiper?.params.loop && slide) this.#swiper.slideToLoop(Number(slide.dataset.swiperSlideIndex), 0);
      else if (index >= 0) this.#swiper.slideTo(index, 0);
    }, { signal });
  }

  #activate(tab) {
    this.#swiper?.destroy(true, true);
    this.#swiper = undefined;
    const panels = [...this.querySelectorAll('[data-category-panel]')];
    for (const item of this.querySelectorAll('[data-category-tab]')) {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
    }
    for (const panel of panels) {
      panel.setAttribute('role', 'tabpanel');
      panel.hidden = panel.id !== tab?.hash.slice(1);
    }
    this.#activeId = tab?.id;
    const panel = panels.find((item) => !item.hidden);
    const viewport = panel?.querySelector('[data-category-viewport]');
    const previousButton = this.querySelector('[data-carousel-previous]');
    const nextButton = this.querySelector('[data-carousel-next]');
    for (const button of [previousButton, nextButton]) {
      if (!(button instanceof HTMLButtonElement)) continue;
      // Swiper 8 skips navigation disabled-state updates in loop mode.
      button.disabled = !(viewport instanceof HTMLElement && viewport.querySelector('.swiper-slide'));
      button.classList.remove('swiper-button-lock');
      if (viewport) button.setAttribute('aria-controls', viewport.id);
      else button.removeAttribute('aria-controls');
    }
    if (!(viewport instanceof HTMLElement) || !viewport.querySelector('.swiper-slide')) return;
    const collections = viewport.closest('.category__collections');
    const styles = getComputedStyle(viewport);
    const loop = collections?.dataset.loop === 'true' && viewport.querySelectorAll('.swiper-slide').length > 1;
    const count = (device) => Number(styles.getPropertyValue(`--category-col-${device}`)) || 1;
    const gap = () => parseFloat(getComputedStyle(viewport).columnGap) || 0;
    const pagination = panel?.querySelector('[data-joyo-pagination]');
    this.#swiper = new window.Swiper(viewport, {
      pagination: { el: pagination, clickable: true, bulletElement: 'button' },
      slidesPerView: count('mb'),
      breakpoints: { 750: { slidesPerView: count('tb') }, 1200: { slidesPerView: count('dk') } },
      spaceBetween: gap(),
      watchOverflow: true,
      loop,
      loopedSlides: Math.ceil(Math.max(count('mb'), count('tb'), count('dk'))),
      centeredSlides: collections?.dataset.centered === 'true',
      centeredSlidesBounds: !loop,
      speed: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400,
      navigation: { prevEl: previousButton, nextEl: nextButton },
      a11y: {
        paginationBulletMessage: pagination?.dataset.bulletLabel?.replace('SLIDE_NUMBER', '{{index}}').replace('SLIDE_COUNT', String(viewport.querySelectorAll('.swiper-slide').length)),
        prevSlideMessage: previousButton?.getAttribute('aria-label'),
        nextSlideMessage: nextButton?.getAttribute('aria-label'),
      },
      keyboard: { enabled: false, onlyInViewport: true, pageUpDown: false },
      on: {
        beforeResize(swiper) {
          swiper.params.spaceBetween = gap();
          swiper.originalParams.spaceBetween = gap();
        },
      },
    });
    this.#reveal.observe([viewport.querySelectorAll('.category__card')]);
  }

  #destroy() {
    this.#events?.abort();
    this.#reveal.destroy();
    this.#swiper?.destroy(true, true);
    this.#swiper = undefined;
  }
}

if (!customElements.get('category-component')) customElements.define('category-component', Category);
