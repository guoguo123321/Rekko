import { Component } from '@theme/component';
import './swiper.js';
import { ScrollReveal } from '@theme/joyo-scroll-reveal';

/** Responsive image carousel, including editor reconnects and block selection. */
class ImageSwiper extends Component {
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
    const viewport = this.querySelector('[data-image-swiper]');
    if (!(viewport instanceof HTMLElement)) return;
    const styles = getComputedStyle(this);
    const count = (device) => Number(styles.getPropertyValue(`--image-swiper-col-${device}`)) || 1;
    // Resolve the root clamp token to pixels, rather than passing a CSS expression to Swiper.
    const gap = () => parseFloat(getComputedStyle(viewport).columnGap) || 0;
    const previousButton = this.querySelector('[data-carousel-previous]');
    const nextButton = this.querySelector('[data-carousel-next]');
    for (const button of [previousButton, nextButton]) {
      button?.setAttribute('aria-controls', viewport.id);
    }
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = this.dataset.loop === 'true' && viewport.querySelectorAll('.swiper-slide').length > 1;
    const pagination = this.querySelector('[data-joyo-pagination]');
    const syncVideoButton = (video) => {
      const button = video.parentElement?.querySelector('[data-image-video-play]');
      if (!(button instanceof HTMLButtonElement)) return;
      const playing = !video.paused && !video.ended;
      button.hidden = false;
      button.setAttribute('aria-pressed', String(playing));
      button.setAttribute('aria-label', (playing ? button.dataset.pauseLabel : button.dataset.playLabel) || '');
    };
    const syncVideoButtons = () => viewport.querySelectorAll('video').forEach(syncVideoButton);
    this.#swiper = new window.Swiper(viewport, {
      pagination: { el: pagination, clickable: true, bulletElement: 'button' },
      slidesPerView: count('mb'),
      breakpoints: { 750: { slidesPerView: count('tb') }, 1200: { slidesPerView: count('dk') } },
      spaceBetween: gap(),
      centeredSlides: this.dataset.centered === 'true',
      centeredSlidesBounds: !loop && this.dataset.centerFocus !== 'true',
      watchOverflow: true,
      loop,
      loopedSlides: Math.ceil(Math.max(count('mb'), count('tb'), count('dk'))),
      speed: reducedMotion ? 0 : 400,
      autoplay: this.dataset.autoplay === 'true' && !reducedMotion
        ? { delay: Number(this.dataset.speed) * 1000, disableOnInteraction: true, pauseOnMouseEnter: true }
        : false,
      navigation: {
        prevEl: previousButton,
        nextEl: nextButton,
      },
      a11y: {
        paginationBulletMessage: pagination?.dataset.bulletLabel?.replace('SLIDE_NUMBER', '{{index}}').replace('SLIDE_COUNT', String(viewport.querySelectorAll('.swiper-slide').length)),
        prevSlideMessage: previousButton?.getAttribute('aria-label'),
        nextSlideMessage: nextButton?.getAttribute('aria-label'),
      },
      keyboard: { enabled: false, onlyInViewport: true, pageUpDown: false },
      on: {
        slideChange() {
          for (const video of viewport.querySelectorAll('video')) video.pause();
        },
        // Swiper can rebuild loop slides when the responsive slide count changes.
        breakpoint: syncVideoButtons,
        beforeResize(swiper) {
          const spacing = gap();
          swiper.params.spaceBetween = spacing;
          // Swiper restores originalParams when returning below the first breakpoint.
          swiper.originalParams.spaceBetween = spacing;
        },
      },
    });
    this.#events = new AbortController();
    const signal = this.#events.signal;
    for (const name of ['play', 'pause', 'ended', 'error']) {
      viewport.addEventListener(name, (event) => {
        if (event.target instanceof HTMLVideoElement) syncVideoButton(event.target);
      }, { capture: true, signal });
    }
    syncVideoButtons();
    // Keep a manually started video on screen until the visitor changes slides.
    viewport.addEventListener('play', (event) => {
      if (!(event.target instanceof HTMLVideoElement)) return;
      this.#swiper.autoplay?.stop();
      for (const video of viewport.querySelectorAll('video')) {
        if (video !== event.target) video.pause();
      }
    }, { capture: true, signal });
    const cards = this.querySelectorAll('.image-swiper__card, .connect-swiper__card, .logo-list__card, .shipping__card');
    this.#reveal.connect(this, [
      this.querySelectorAll('.image-swiper__header, .connect-swiper__header, .logo-list__header, .shipping__header'),
      cards,
    ], {
      duration: this.matches('.video-list__section, .reviews__section') ? 600 : 800,
      afterReveal: this.matches('.video-list__section, .reviews__section')
        ? { group: cards, elements: this.querySelectorAll('[data-carousel-previous], [data-carousel-next]') }
        : undefined,
    });
    this.addEventListener('focusin', () => {
      this.#swiper.autoplay?.stop();
      this.#swiper.keyboard.enable();
    }, { signal });
    this.addEventListener('focusout', (event) => {
      if (!(event.relatedTarget instanceof Node) || !this.contains(event.relatedTarget)) this.#swiper.keyboard.disable();
    }, { signal });
    this.addEventListener('shopify:block:select', (event) => {
      if (!(event.target instanceof Element)) return;
      const slide = event.target.closest('.swiper-slide');
      if (!slide) return;
      const index = [...this.#swiper.slides].indexOf(slide);
      if (this.#swiper.params.loop) this.#swiper.slideToLoop(Number(slide.dataset.swiperSlideIndex), 0);
      else if (index >= 0) this.#swiper.slideTo(index, 0);
      this.#swiper.autoplay?.stop();
      this.#reveal.destroy();
    }, { signal });
  }

  /** @param {Event} event - Toggle a slide video from its cover button. */
  async playVideo(event) {
    const button = event.target instanceof Element ? event.target.closest('[data-image-video-play]') : null;
    if (!(button instanceof HTMLButtonElement)) return;
    const card = button.closest('.image-swiper__card');
    const video = card?.querySelector('video');
    if (!(video instanceof HTMLVideoElement)) return;
    const status = card.querySelector('[data-image-video-status]');
    if (status) status.textContent = '';
    if (!video.paused && !video.ended) {
      video.pause();
      return;
    }
    try {
      await video.play();
    } catch (error) {
      button.hidden = false;
      if (status && error?.name !== 'AbortError') status.textContent = status.dataset.error || '';
    }
  }

  #destroy() {
    this.#events?.abort();
    for (const video of this.querySelectorAll('[data-image-swiper] video')) video.pause();
    for (const button of this.querySelectorAll('[data-image-video-play]')) button.hidden = true;
    this.#reveal.destroy();
    this.#swiper?.destroy(true, true);
    this.#swiper = undefined;
  }
}

if (!customElements.get('image-swiper-component')) {
  customElements.define('image-swiper-component', ImageSwiper);
}
