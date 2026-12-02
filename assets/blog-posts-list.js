import PaginatedList from '@theme/paginated-list';
import './swiper.js';

/**
 * A custom element that renders a paginated blog posts list
 */
export default class BlogPostsList extends PaginatedList {
  #swiper;
  #events;

  connectedCallback() {
    super.connectedCallback();
    this.#connectCarousel();
  }

  updatedCallback() {
    super.updatedCallback();
    this.#disconnectCarousel();
    this.#connectCarousel();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#disconnectCarousel();
  }

  #connectCarousel() {
    this.#events = new AbortController();
    const { signal } = this.#events;
    const desktop = matchMedia('(min-width: 990px)');
    const tablet = matchMedia('(min-width: 750px)');
    const update = () => {
      this.#destroySwiper();
      const device = desktop.matches ? 'Desktop' : tablet.matches ? 'Tablet' : 'Mobile';
      if (this.dataset[`mode${device}`] !== 'custom') return;
      const viewport = this.querySelector('[data-blog-swiper]');
      if (!(viewport instanceof HTMLElement)) return;
      const count = Number(this.dataset[`columns${device}`]);
      if (!Number.isFinite(count) || count <= 0) return;
      const gap = () => parseFloat(getComputedStyle(viewport).columnGap) || 0;
      viewport.classList.add('swiper');
      viewport.tabIndex = 0;
      this.#swiper = new window.Swiper(viewport, {
        slidesPerView: count,
        spaceBetween: gap(),
        watchOverflow: true,
        speed: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400,
        keyboard: { enabled: viewport.contains(document.activeElement), onlyInViewport: true, pageUpDown: false },
        on: {
          beforeResize(swiper) {
            swiper.params.spaceBetween = gap();
            swiper.originalParams.spaceBetween = gap();
          },
        },
      });
    };
    desktop.addEventListener('change', update, { signal });
    tablet.addEventListener('change', update, { signal });
    this.addEventListener('focusin', () => this.#swiper?.keyboard.enable(), { signal });
    this.addEventListener('focusout', (event) => {
      if (!(event.relatedTarget instanceof Node) || !this.contains(event.relatedTarget)) {
        this.#swiper?.keyboard.disable();
      }
    }, { signal });
    this.addEventListener('shopify:block:select', (event) => {
      const slide = event.target instanceof Element ? event.target.closest('.swiper-slide') : null;
      if (!slide || !this.#swiper) return;
      const index = [...this.#swiper.slides].indexOf(slide);
      if (index >= 0) this.#swiper.slideTo(index, 0);
    }, { signal });
    update();
  }

  #destroySwiper() {
    this.#swiper?.destroy(true, true);
    this.#swiper = undefined;
    const viewport = this.querySelector('[data-blog-swiper]');
    viewport?.classList.remove('swiper');
    viewport?.removeAttribute('tabindex');
  }

  #disconnectCarousel() {
    this.#events?.abort();
    this.#destroySwiper();
  }
}

if (!customElements.get('blog-posts-list')) {
  customElements.define('blog-posts-list', BlogPostsList);
}
