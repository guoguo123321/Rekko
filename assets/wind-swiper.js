import { Component } from '@theme/component';

/** Click-to-expand image cards, with native details as the no-script fallback. */
class WindSwiper extends Component {
  #events;
  #captionTimer;
  #active;
  #scrollFrame;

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
    clearTimeout(this.#captionTimer);
    cancelAnimationFrame(this.#scrollFrame);
  }

  #initialize() {
    this.#events?.abort();
    clearTimeout(this.#captionTimer);
    cancelAnimationFrame(this.#scrollFrame);
    this.#active = undefined;
    this.dataset.enhanced = 'true';
    this.#events = new AbortController();
    const cards = [...this.querySelectorAll('.wind-swiper__slide')];
    const active = cards.find((card) => card.open) || cards[0];
    if (active) this.#activate(active);
    const signal = this.#events.signal;
    this.addEventListener('click', (event) => {
      if (!(event.target instanceof Element)) return;
      const summary = event.target.closest('.wind-swiper__trigger');
      if (!summary) return;
      event.preventDefault();
      this.#activate(summary.parentElement, true);
    }, { signal });
    this.addEventListener('shopify:block:select', (event) => {
      if (!(event.target instanceof Element)) return;
      this.#activate(event.target.closest('.wind-swiper__slide'), true);
    }, { signal });
    this.addEventListener('transitionend', (event) => {
      if (matchMedia('(max-width: 749px)').matches) return;
      if (event.propertyName === 'flex-basis' && event.target instanceof HTMLDetailsElement && event.target.open) {
        this.#reveal(event.target);
      }
    }, { signal });
  }

  #activate(active, reveal = false) {
    if (!(active instanceof HTMLDetailsElement)) return;
    if (active === this.#active && active.open) return;
    clearTimeout(this.#captionTimer);
    cancelAnimationFrame(this.#scrollFrame);
    this.#active = active;
    for (const card of this.querySelectorAll('.wind-swiper__slide')) {
      if (!(card instanceof HTMLDetailsElement)) continue;
      card.dataset.captionReady = 'false';
      card.open = card === active;
    }
    // Reset visibility on every selection, including cards opened earlier.
    // The delay matches the card's 450ms width transition in customMe.css.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) active.dataset.captionReady = 'true';
    else this.#captionTimer = setTimeout(() => {
      if (this.#active === active && active.open) active.dataset.captionReady = 'true';
    }, 450);
    if (reveal) this.#reveal(active, true);
  }

  #reveal(active, animate = false) {
    // Scroll only this rail, without moving the product page vertically.
    const rail = this.querySelector('.wind-swiper__track');
    if (!(rail instanceof HTMLElement)) return;
    const cardBox = active.getBoundingClientRect();
    const railBox = rail.getBoundingClientRect();
    if (matchMedia('(max-width: 749px)').matches) {
      if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.#centerDuringExpansion(active, rail);
      } else {
        rail.scrollLeft += (cardBox.left + cardBox.right - railBox.left - railBox.right) / 2;
      }
      return;
    }
    if (cardBox.left < railBox.left) rail.scrollLeft += cardBox.left - railBox.left;
    else if (cardBox.right > railBox.right) rail.scrollLeft += cardBox.right - railBox.right;
  }

  #centerDuringExpansion(active, rail) {
    const started = performance.now();
    const initial = active.getBoundingClientRect();
    const viewport = rail.getBoundingClientRect();
    const initialOffset = (initial.left + initial.right - viewport.left - viewport.right) / 2;
    const step = (now) => {
      if (this.#active !== active || !active.open) return;
      const progress = Math.min(1, (now - started) / 450);
      const eased = progress * progress * (3 - 2 * progress);
      const card = active.getBoundingClientRect();
      const bounds = rail.getBoundingClientRect();
      const offset = (card.left + card.right - bounds.left - bounds.right) / 2;
      // Follow the changing width while easing from the current position to center.
      // This avoids an instant scroll at click time and a second jump at transitionend.
      rail.scrollLeft += offset - initialOffset * (1 - eased);
      this.#scrollFrame = progress < 1 ? requestAnimationFrame(step) : undefined;
    };
    this.#scrollFrame = requestAnimationFrame(step);
  }
}

if (!customElements.get('wind-swiper-component')) customElements.define('wind-swiper-component', WindSwiper);
