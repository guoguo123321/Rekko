import { Component } from '@theme/component';
import './swiper.js';

/** History years and swipe gestures share one active slide, including editor selection. */
class History extends Component {
  #swiper;
  #events;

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
    const viewport = this.querySelector('[data-history-swiper]');
    if (!(viewport instanceof HTMLElement) || !window.Swiper) return;
    const pagination = this.querySelector('[data-history-pagination]');
    const slides = [...viewport.querySelectorAll('.history__slide')];
    if (!(pagination instanceof HTMLElement) || !slides.length) return;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sync = (swiper) => {
      const index = swiper.activeIndex;
      const links = [...(swiper.pagination?.bullets ?? [])];
      links.forEach((link, i) => {
        if (i === index) link.setAttribute('aria-current', 'step');
        else link.removeAttribute('aria-current');
      });
      [...swiper.slides].forEach((slide, i) => { slide.inert = i !== index; });
      const status = this.querySelector('[data-history-status]');
      if (status) status.textContent = slides[index]?.getAttribute('aria-label') ?? '';
      const link = links[index];
      const nav = link?.parentElement;
      if (link && nav) {
        const bounds = nav.getBoundingClientRect();
        const target = link.getBoundingClientRect();
        if (target.left < bounds.left) nav.scrollBy({ left: target.left - bounds.left });
        else if (target.right > bounds.right) nav.scrollBy({ left: target.right - bounds.right });
      }
    };
    this.#swiper = new window.Swiper(viewport, {
      slidesPerView: 1,
      spaceBetween: 20,
      speed: reducedMotion ? 0 : 400,
      watchOverflow: true,
      autoHeight: true,
      pagination: {
        el: pagination,
        clickable: true,
        bulletElement: 'button',
        renderBullet(index, className) {
          const slide = slides[index];
          const button = document.createElement('button');
          button.type = 'button';
          button.className = `${className} history__year`;
          button.textContent = slide.getAttribute('aria-label') ?? '';
          button.setAttribute('aria-controls', slide.id);
          return button.outerHTML;
        },
      },
      a11y: { enabled: false },
      on: { init: sync, slideChange: sync, paginationUpdate: sync },
    });
    this.#events = new AbortController();
    const { signal } = this.#events;
    viewport.addEventListener('keydown', (event) => {
      // Child links and editable content retain their native keyboard behavior.
      if (event.target !== viewport) return;
      const rtl = getComputedStyle(this).direction === 'rtl';
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        if ((event.key === 'ArrowRight') !== rtl) this.#swiper.slideNext();
        else this.#swiper.slidePrev();
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        this.#swiper.slideTo(event.key === 'Home' ? 0 : slides.length - 1);
      }
    }, { signal });
    this.addEventListener('shopify:block:select', (event) => {
      if (!(event.target instanceof Element)) return;
      const slide = event.target.closest('.history__slide');
      const index = [...this.#swiper.slides].indexOf(slide);
      if (index >= 0) this.#swiper.slideTo(index, 0);
    }, { signal });
  }

  #destroy() {
    this.#events?.abort();
    for (const slide of this.querySelectorAll('.history__slide')) slide.inert = false;
    this.#swiper?.destroy(true, true);
    this.#swiper = undefined;
  }
}

if (!customElements.get('history-component')) customElements.define('history-component', History);
