import { Component } from '@theme/component';
import './swiper.js';
import { ScrollReveal } from './joyo-scroll-reveal.js';

/** Blog carousel with isolated controls and theme editor lifecycle cleanup. */
class JoyoBlog extends Component {
  #swiper;
  #events;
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
    const viewport = this.querySelector('.joyo-blog__viewport');
    this.addEventListener('focusin', (event) => {
      if (event.target instanceof Element && event.target.closest('.joyo-blog__viewport')) this.#swiper?.keyboard.enable();
      else this.#swiper?.keyboard.disable();
    }, { signal });
    this.addEventListener('focusout', (event) => {
      if (!(event.relatedTarget instanceof Node) || !this.contains(event.relatedTarget)) this.#swiper?.keyboard.disable();
    }, { signal });
    this.addEventListener('shopify:block:select', (event) => {
      if (!(event.target instanceof Element)) return;
      const slide = event.target.closest('.joyo-blog__slide');
      const index = this.#swiper ? [...this.#swiper.slides].indexOf(slide) : -1;
      if (this.#swiper?.params.loop && slide) this.#swiper.slideToLoop(Number(slide.dataset.swiperSlideIndex), 0);
      else if (index >= 0) this.#swiper.slideTo(index, 0);
    }, { signal });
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
    if (!(viewport instanceof HTMLElement) || !viewport.querySelector('.swiper-slide')) {
      this.#reveal.connect(this, [this.querySelectorAll('.joyo-blog__header')]);
      return;
    }
    const posts = viewport.closest('.joyo-blog__posts');
    const styles = getComputedStyle(viewport);
    const loop = posts?.dataset.loop === 'true' && viewport.querySelectorAll('.swiper-slide').length > 1;
    const count = (device) => Number(styles.getPropertyValue(`--joyo-blog-col-${device}`)) || 1;
    const gap = () => parseFloat(getComputedStyle(viewport).columnGap) || 0;
    const pagination = posts?.querySelector('[data-joyo-pagination]');
    this.#swiper = new window.Swiper(viewport, {
      pagination: { el: pagination, clickable: true, bulletElement: 'button' },
      slidesPerView: count('mb'),
      breakpoints: { 750: { slidesPerView: count('tb') }, 1200: { slidesPerView: count('dk') } },
      spaceBetween: gap(),
      watchOverflow: true,
      loop,
      loopedSlides: Math.ceil(Math.max(count('mb'), count('tb'), count('dk'))),
      centeredSlides: posts?.dataset.centered === 'true',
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
    this.#reveal.connect(this, [this.querySelectorAll('.joyo-blog__header'), this.querySelectorAll('.joyo-blog__card')]);
  }

  #destroy() {
    this.#events?.abort();
    this.#reveal.destroy();
    this.#swiper?.destroy(true, true);
    this.#swiper = undefined;
  }
}

if (!customElements.get('joyo-blog-component')) customElements.define('joyo-blog-component', JoyoBlog);
